terraform {
  required_version = ">= 1.6"
  required_providers {
    aws    = { source = "hashicorp/aws", version = "~> 6.28" }
    http   = { source = "hashicorp/http", version = "~> 3.4" }
    random = { source = "hashicorp/random", version = "~> 3.6" }
  }
}

# The AWS organization only permits ap-southeast-2 (Sydney).
provider "aws" {
  region              = "ap-southeast-2"
  allowed_account_ids = ["453393997723"]
  default_tags { tags = { Project = "pocketlog" } }
}

locals {
  name = "pocketlog"
  zip  = "${path.module}/../.next/aws/app.zip"
  # /var/runtime/ca-cert.pem (see NODE_EXTRA_CA_CERTS) holds Amazon's RDS CAs.
  database_url = "postgresql://${aws_db_instance.db.username}:${random_password.db.result}@${aws_db_instance.db.endpoint}/${aws_db_instance.db.db_name}?sslmode=verify-full"
}

data "aws_vpc" "default" { default = true }

data "aws_subnets" "default" {
  filter {
    name   = "vpc-id"
    values = [data.aws_vpc.default.id]
  }
}

resource "random_password" "db" {
  length  = 32
  special = false
}

resource "random_password" "auth" {
  length  = 48
  special = false
}

# ── Network: only the app can reach the database ─────────────

resource "aws_security_group" "app" {
  name        = "${local.name}-app"
  description = "Pocketlog Lambda"
  vpc_id      = data.aws_vpc.default.id
}

resource "aws_security_group" "db" {
  name        = "${local.name}-db"
  description = "Pocketlog database"
  vpc_id      = data.aws_vpc.default.id
}

resource "aws_vpc_security_group_egress_rule" "app_to_db" {
  security_group_id            = aws_security_group.app.id
  referenced_security_group_id = aws_security_group.db.id
  ip_protocol                  = "tcp"
  from_port                    = 5432
  to_port                      = 5432
}

resource "aws_vpc_security_group_ingress_rule" "db_from_app" {
  security_group_id            = aws_security_group.db.id
  referenced_security_group_id = aws_security_group.app.id
  ip_protocol                  = "tcp"
  from_port                    = 5432
  to_port                      = 5432
}

# ── Database ─────────────────────────────────────────────────

resource "aws_db_subnet_group" "db" {
  name       = local.name
  subnet_ids = data.aws_subnets.default.ids
}

resource "aws_db_instance" "db" {
  identifier                = local.name
  engine                    = "postgres"
  engine_version            = "17"
  instance_class            = "db.t4g.micro"
  allocated_storage         = 20
  storage_type              = "gp3"
  storage_encrypted         = true
  db_name                   = local.name
  username                  = local.name
  password                  = random_password.db.result
  db_subnet_group_name      = aws_db_subnet_group.db.name
  vpc_security_group_ids    = [aws_security_group.db.id]
  publicly_accessible       = false
  multi_az                  = false
  backup_retention_period   = 1
  deletion_protection       = true
  skip_final_snapshot       = false
  final_snapshot_identifier = "${local.name}-final"
}

# ── Accounts: email + password, with emailed codes ────────────

resource "aws_cognito_user_pool" "users" {
  name                     = local.name
  username_attributes      = ["email"]
  auto_verified_attributes = ["email"]
  deletion_protection      = "ACTIVE"

  username_configuration { case_sensitive = false }

  password_policy {
    minimum_length                   = 8
    require_lowercase                = false
    require_numbers                  = false
    require_symbols                  = false
    require_uppercase                = false
    temporary_password_validity_days = 7
  }

  # Cognito's own sender allows about 50 emails a day. Connect SES before a launch.
  verification_message_template {
    default_email_option = "CONFIRM_WITH_CODE"
    email_subject        = "{####} is your Pocketlog code"
    email_message        = "Your Pocketlog code is <b>{####}</b>.<br><br>If you didn't ask for it, you can ignore this email."
  }

  account_recovery_setting {
    recovery_mechanism {
      name     = "verified_email"
      priority = 1
    }
  }

  lifecycle { prevent_destroy = true }
}

resource "aws_cognito_user_pool_client" "app" {
  name                = "${local.name}-app"
  user_pool_id        = aws_cognito_user_pool.users.id
  generate_secret     = false
  explicit_auth_flows = ["ALLOW_USER_PASSWORD_AUTH", "ALLOW_REFRESH_TOKEN_AUTH"]

  # Lets the app tell when someone never confirmed their email. Signing up
  # already shows whether an email has an account.
  prevent_user_existence_errors = "LEGACY"
}

# The app has no internet access, so it gets the pool's public keys here. If AWS
# ever changes them, sign-in stops until the next deploy.
data "http" "jwks" {
  url = "https://${aws_cognito_user_pool.users.endpoint}/.well-known/jwks.json"
}

# ── App ──────────────────────────────────────────────────────

resource "aws_iam_role" "app" {
  name = "${local.name}-lambda"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Action    = "sts:AssumeRole"
      Principal = { Service = "lambda.amazonaws.com" }
    }]
  })
}

resource "aws_iam_role_policy_attachment" "app" {
  role       = aws_iam_role.app.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaVPCAccessExecutionRole"
}

resource "aws_cloudwatch_log_group" "app" {
  for_each          = toset([local.name, "${local.name}-migrate"])
  name              = "/aws/lambda/${each.key}"
  retention_in_days = 14
}

resource "aws_lambda_function" "app" {
  function_name    = local.name
  role             = aws_iam_role.app.arn
  runtime          = "nodejs24.x"
  architectures    = ["arm64"]
  handler          = "run.sh"
  filename         = local.zip
  source_code_hash = filebase64sha256(local.zip)
  memory_size      = 1024
  timeout          = 30
  # AWS Lambda Web Adapter (published by AWS): runs the Next.js server unchanged.
  layers = ["arn:aws:lambda:ap-southeast-2:753240598075:layer:LambdaAdapterLayerArm64:25"]

  vpc_config {
    subnet_ids         = data.aws_subnets.default.ids
    security_group_ids = [aws_security_group.app.id]
  }

  environment {
    variables = {
      AWS_LAMBDA_EXEC_WRAPPER      = "/opt/bootstrap"
      AWS_LWA_INVOKE_MODE          = "response_stream"
      AWS_LWA_READINESS_CHECK_PATH = "/manifest.webmanifest"
      PORT                         = "8080"
      HOSTNAME                     = "0.0.0.0"
      NODE_ENV                     = "production"
      NODE_EXTRA_CA_CERTS          = "/var/runtime/ca-cert.pem"
      DATABASE_URL                 = local.database_url
      AUTH_SECRET                  = random_password.auth.result
      COGNITO_ISSUER               = "https://${aws_cognito_user_pool.users.endpoint}"
      COGNITO_CLIENT_ID            = aws_cognito_user_pool_client.app.id
      COGNITO_JWKS                 = data.http.jwks.response_body
    }
  }

  depends_on = [aws_iam_role_policy_attachment.app, aws_cloudwatch_log_group.app]
}

resource "aws_lambda_function" "migrate" {
  function_name    = "${local.name}-migrate"
  role             = aws_iam_role.app.arn
  runtime          = "nodejs24.x"
  architectures    = ["arm64"]
  handler          = "migrate.handler"
  filename         = local.zip
  source_code_hash = filebase64sha256(local.zip)
  memory_size      = 256
  timeout          = 60

  vpc_config {
    subnet_ids         = data.aws_subnets.default.ids
    security_group_ids = [aws_security_group.app.id]
  }

  environment {
    variables = {
      NODE_EXTRA_CA_CERTS = "/var/runtime/ca-cert.pem"
      DATABASE_URL        = local.database_url
    }
  }

  depends_on = [aws_iam_role_policy_attachment.app, aws_cloudwatch_log_group.app]
}

resource "aws_lambda_function_url" "app" {
  function_name      = aws_lambda_function.app.function_name
  authorization_type = "NONE"
  invoke_mode        = "RESPONSE_STREAM"
}

# Public function URLs need both of these permissions.
resource "aws_lambda_permission" "url" {
  statement_id           = "PublicFunctionUrl"
  action                 = "lambda:InvokeFunctionUrl"
  function_name          = aws_lambda_function.app.function_name
  principal              = "*"
  function_url_auth_type = "NONE"
}

resource "aws_lambda_permission" "url_invoke" {
  statement_id             = "PublicInvokeViaUrl"
  action                   = "lambda:InvokeFunction"
  function_name            = aws_lambda_function.app.function_name
  principal                = "*"
  invoked_via_function_url = true
}

# ── CDN ──────────────────────────────────────────────────────

data "aws_cloudfront_cache_policy" "optimized" { name = "Managed-CachingOptimized" }
data "aws_cloudfront_cache_policy" "disabled" { name = "Managed-CachingDisabled" }
data "aws_cloudfront_origin_request_policy" "viewer" { name = "Managed-AllViewerExceptHostHeader" }

# Lambda needs its own Host header, so pass the public one along separately.
# Next.js compares it with Origin on server actions; NextAuth builds URLs from it.
resource "aws_cloudfront_function" "host" {
  name    = "${local.name}-forwarded-host"
  runtime = "cloudfront-js-2.0"
  code    = <<-JS
    function handler(event) {
      var request = event.request;
      request.headers["x-forwarded-host"] = { value: request.headers.host.value };
      return request;
    }
  JS
}

resource "aws_cloudfront_distribution" "app" {
  enabled         = true
  comment         = local.name
  is_ipv6_enabled = true
  http_version    = "http2and3"
  price_class     = "PriceClass_All" # includes the Indian edge locations

  origin {
    origin_id   = "app"
    domain_name = trimsuffix(trimprefix(aws_lambda_function_url.app.function_url, "https://"), "/")
    custom_origin_config {
      http_port              = 80
      https_port             = 443
      origin_protocol_policy = "https-only"
      origin_ssl_protocols   = ["TLSv1.2"]
    }
  }

  default_cache_behavior {
    target_origin_id         = "app"
    viewer_protocol_policy   = "redirect-to-https"
    allowed_methods          = ["GET", "HEAD", "OPTIONS", "PUT", "POST", "PATCH", "DELETE"]
    cached_methods           = ["GET", "HEAD"]
    cache_policy_id          = data.aws_cloudfront_cache_policy.disabled.id
    origin_request_policy_id = data.aws_cloudfront_origin_request_policy.viewer.id
    function_association {
      event_type   = "viewer-request"
      function_arn = aws_cloudfront_function.host.arn
    }
  }

  ordered_cache_behavior {
    path_pattern           = "/_next/static/*"
    target_origin_id       = "app"
    viewer_protocol_policy = "redirect-to-https"
    allowed_methods        = ["GET", "HEAD"]
    cached_methods         = ["GET", "HEAD"]
    compress               = true
    cache_policy_id        = data.aws_cloudfront_cache_policy.optimized.id
  }

  restrictions {
    geo_restriction { restriction_type = "none" }
  }

  viewer_certificate { cloudfront_default_certificate = true }
}

output "url" { value = "https://${aws_cloudfront_distribution.app.domain_name}" }

output "cognito_env" {
  description = "Sign-in settings for local development: add these lines to .env"
  value       = <<-EOT
    COGNITO_ISSUER=https://${aws_cognito_user_pool.users.endpoint}
    COGNITO_CLIENT_ID=${aws_cognito_user_pool_client.app.id}
    COGNITO_JWKS='${data.http.jwks.response_body}'
  EOT
}

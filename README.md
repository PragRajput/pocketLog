# Pocketlog

A personal expense tracker to log, categorize, and analyze your spending, built with Next.js and PostgreSQL and hosted on AWS.

## Features

- **Expenses**: amount, description, date, category, tag, payment method and notes
- **EMIs**: monthly installments, fees and payment history
- **Scan & Pay**: scan a UPI QR, pay in your UPI app, then confirm to log it
- **Share to log**: share a bank SMS to the installed app to pre-fill an expense
- **Tags, categories and reports**, with CSV export

## Tech Stack

- [Next.js 16](https://nextjs.org) (App Router), React 19, Tailwind CSS v4, Radix UI
- PostgreSQL through `pg` (raw SQL, no ORM); NextAuth v5 sessions, with accounts and emailed codes from Amazon Cognito
- AWS: CloudFront, Lambda, RDS and Cognito, defined in `infra/main.tf`

## Local development

Needs Node.js 22+ and a local PostgreSQL 14+.

1. `npm install`
2. `createdb pocketlog`
3. Create `.env`:

   ```env
   DATABASE_URL="postgresql://localhost:5432/pocketlog"
   AUTH_SECRET="any-long-random-string"
   ```

   Sign-in uses the deployed Cognito accounts. Add its settings with `terraform -chdir=infra output -raw cognito_env >> .env`

4. `node --env-file=.env db/migrate.cjs` creates the tables and default categories
5. `npm run dev`, then open [http://localhost:8082](http://localhost:8082)

## Deployment

Needs Terraform and AWS credentials for the Pocketlog account.

```bash
npm run deploy
```

This builds the app, shows the infrastructure changes for approval, deploys, and applies `db/schema.sql`. That file must stay safe to re-run, because it runs on every deploy.

- Everything runs in Sydney (`ap-southeast-2`), the only region the AWS organization allows.
- The database is private: only the app's Lambda functions can connect to it.
- Cognito sends about 50 emails a day by itself. Connect Amazon SES before a public launch.
- `infra/terraform.tfstate` records what was created and **contains secrets**. It is not in git, so keep a backup.

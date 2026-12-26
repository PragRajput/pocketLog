import { createLocalJWKSet, jwtVerify } from "jose";

// Checks a Cognito ID token's signature, issuer, app and expiry. The pool's public
// keys come from the environment (set by Terraform) as the server is offline.
export async function verifyIdToken(token: string): Promise<{ email: string; name: string | null } | null> {
  const { COGNITO_ISSUER: issuer, COGNITO_CLIENT_ID: audience, COGNITO_JWKS: jwks } = process.env;
  if (!issuer || !audience || !jwks) throw new Error("Cognito settings are missing");
  try {
    const { payload } = await jwtVerify(token, createLocalJWKSet(JSON.parse(jwks)), {
      issuer, audience, algorithms: ["RS256"],
    });
    if (payload.token_use !== "id" || payload.email_verified !== true || typeof payload.email !== "string") return null;
    return { email: payload.email.toLowerCase(), name: typeof payload.name === "string" && payload.name ? payload.name : null };
  } catch (error) {
    console.warn("Rejected an ID token:", (error as Error).message);
    return null;
  }
}

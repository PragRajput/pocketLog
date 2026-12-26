// Email + password accounts, kept by Amazon Cognito: it emails the codes, stores
// passwords and locks out guessing. Called from the browser, because the server
// has no internet access; the server then checks the signed token (lib/id-token.ts).

export type CognitoConfig = { issuer: string; clientId: string };

const messages: Record<string, string> = {
  NotAuthorizedException: "That email and password don't match.",
  UserNotFoundException: "That email and password don't match.",
  UsernameExistsException: "There is already an account with this email. Sign in instead.",
  CodeMismatchException: "That code isn't right. Check the email and try again.",
  ExpiredCodeException: "That code has expired. Ask for a new one.",
  InvalidPasswordException: "Use a password with at least 8 characters.",
  InvalidParameterException: "Check your email and password. A password can't start or end with a space.",
  CodeDeliveryFailureException: "We couldn't send an email to that address. Check it and try again.",
  LimitExceededException: "Too many attempts. Wait a while, then try again.",
  TooManyRequestsException: "Too many attempts. Wait a while, then try again.",
  TooManyFailedAttemptsException: "Too many attempts. Wait a while, then try again.",
};

export class AuthError extends Error {
  constructor(public code: string) {
    super(messages[code] ?? "Something went wrong. Please try again.");
  }
}

export const isAuthError = (error: unknown, code: string) => error instanceof AuthError && error.code === code;

export function createCognito({ issuer, clientId }: CognitoConfig) {
  async function send(action: string, body: object) {
    let response: Response;
    let data;
    try {
      response = await fetch(`${new URL(issuer).origin}/`, {
        method: "POST",
        headers: {
          "content-type": "application/x-amz-json-1.1",
          "x-amz-target": `AWSCognitoIdentityProviderService.${action}`,
        },
        body: JSON.stringify({ ClientId: clientId, ...body }),
        signal: AbortSignal.timeout(15_000),
      });
      data = JSON.parse((await response.text()) || "{}"); // some successful replies are empty
    } catch {
      throw new Error("Can't connect. Check your internet and try again.");
    }
    if (!response.ok) {
      // Types can arrive with a prefix, such as "com.amazon...#CodeMismatchException".
      const code = String(data.__type).split("#").pop() ?? "";
      // A lock after several wrong passwords has the same type as a wrong password.
      const locked = String(data.message).startsWith("Password attempts exceeded");
      throw new AuthError(locked ? "TooManyFailedAttemptsException" : code);
    }
    return data;
  }

  return {
    signUp: (name: string, email: string, password: string) =>
      send("SignUp", {
        Username: email,
        Password: password,
        UserAttributes: [{ Name: "email", Value: email }, { Name: "name", Value: name }],
      }),
    confirmSignUp: (email: string, code: string) => send("ConfirmSignUp", { Username: email, ConfirmationCode: code }),
    resendCode: (email: string) => send("ResendConfirmationCode", { Username: email }),
    requestReset: (email: string) => send("ForgotPassword", { Username: email }),
    resetPassword: (email: string, code: string, password: string) =>
      send("ConfirmForgotPassword", { Username: email, ConfirmationCode: code, Password: password }),
    // Resolves to an ID token proving who signed in.
    signIn: async (email: string, password: string): Promise<string> => {
      const data = await send("InitiateAuth", {
        AuthFlow: "USER_PASSWORD_AUTH",
        AuthParameters: { USERNAME: email, PASSWORD: password },
      });
      return data.AuthenticationResult.IdToken;
    },
  };
}

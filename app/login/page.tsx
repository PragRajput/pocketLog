import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { AuthScreen } from "@/components/auth/auth-screen";

export default async function LoginPage() {
  if ((await auth())?.user) redirect("/");
  return (
    <AuthScreen
      initialStep="signIn"
      cognito={{ issuer: process.env.COGNITO_ISSUER ?? "", clientId: process.env.COGNITO_CLIENT_ID ?? "" }}
    />
  );
}

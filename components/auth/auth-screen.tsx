"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Logo } from "@/components/layout/logo";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { startSession } from "@/lib/auth-actions";
import { createCognito, isAuthError, type CognitoConfig } from "@/lib/cognito";

type Step = "signIn" | "signUp" | "confirm" | "forgot" | "reset";

const STEPS: Record<Step, { title: string; action: string; busy: string }> = {
  signIn: { title: "Sign in", action: "Sign in", busy: "Signing in…" },
  signUp: { title: "Create your account", action: "Create account", busy: "Creating account…" },
  confirm: { title: "Check your email", action: "Confirm", busy: "Confirming…" },
  forgot: { title: "Reset your password", action: "Email me a code", busy: "Sending…" },
  reset: { title: "Choose a new password", action: "Save and sign in", busy: "Saving…" },
};

const subscribe = () => () => {};

export function AuthScreen({ initialStep, cognito }: { initialStep: "signIn" | "signUp"; cognito: CognitoConfig }) {
  const api = useMemo(() => createCognito(cognito), [cognito]);
  // False until the page's scripts run. Submitting before that would only reload
  // the page, so the button shows a loading state instead.
  const ready = useSyncExternalStore(subscribe, () => true, () => false);

  const [step, setStep] = useState<Step>(initialStep);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const needsCode = step === "confirm" || step === "reset";
  const needsPassword = step === "signIn" || step === "signUp" || step === "reset";

  function goTo(next: Step) {
    setError(""); setNotice(""); setStep(next);
  }

  async function enter(address: string, secret: string) {
    const token = await api.signIn(address, secret);
    if (!(await startSession(token))) throw new Error("We couldn't sign you in. Please try again.");
    // A full page load, so the menus and data all start signed in.
    window.location.replace("/");
  }

  // The code is used up by now, so if this fails the next try starts from signing in.
  async function enterAfterCode(address: string, secret: string) {
    if (!secret) {
      goTo("signIn");
      setNotice("Your email is confirmed. You can now sign in or reset your password.");
      return false;
    }
    try {
      await enter(address, secret);
      return true;
    } catch (e) {
      goTo("signIn");
      throw e;
    }
  }

  // Resolves to true once the browser is leaving for the app.
  async function submit(form: FormData): Promise<boolean> {
    // Read from the form itself, which also has anything typed or autofilled early.
    const field = (name: string) => String(form.get(name) ?? "");
    const address = field("email").trim().toLowerCase() || email;
    const secret = needsPassword ? field("password") : password;
    const code = field("code").trim();
    setEmail(address); setPassword(secret);

    switch (step) {
      case "signIn":
        try {
          await enter(address, secret);
          return true;
        } catch (e) {
          // They signed up earlier but never entered the code.
          if (!isAuthError(e, "UserNotConfirmedException")) throw e;
          goTo("confirm");
          await api.resendCode(address);
          return false;
        }
      case "signUp":
        await api.signUp(field("name").trim() || address.split("@")[0], address, secret);
        goTo("confirm");
        return false;
      case "confirm":
        try {
          await api.confirmSignUp(address, code);
        } catch (e) {
          // Already confirmed, by an earlier try whose reply got lost.
          if (!isAuthError(e, "NotAuthorizedException")) throw e;
        }
        return enterAfterCode(address, secret);
      case "forgot":
        setPassword("");
        try {
          await api.requestReset(address);
          goTo("reset");
        } catch (e) {
          if (isAuthError(e, "UserNotFoundException")) throw new Error("There's no account with this email.");
          if (!isAuthError(e, "InvalidParameterException")) throw e;
          // They never confirmed their email, which has to come first.
          goTo("confirm");
          await api.resendCode(address);
        }
        return false;
      case "reset":
        await api.resetPassword(address, code, secret);
        return enterAfterCode(address, secret);
    }
  }

  async function run(task: () => Promise<boolean>) {
    if (busy) return;
    setBusy(true); setError(""); setNotice("");
    let leaving = false;
    try {
      leaving = await task();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    }
    if (!leaving) setBusy(false); // otherwise stay busy until the app appears
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    run(() => submit(form));
  }

  const resend = () => run(async () => {
    await (step === "reset" ? api.requestReset(email) : api.resendCode(email));
    setNotice("New code sent.");
    return false;
  });

  const link = "text-indigo-600 font-medium hover:underline disabled:opacity-50";

  return (
    <div data-auth-screen className="min-h-dvh flex items-center justify-center px-4 py-6 bg-slate-50">
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center mb-6">
          <Logo className="mx-auto mb-3 h-16 w-16 drop-shadow-lg" />
          <h1 className="text-2xl font-bold text-gray-900">Pocketlog</h1>
          <p className="text-sm text-gray-500 mt-1">{STEPS[step].title}</p>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <form method="post" onSubmit={onSubmit} className="space-y-4">
            {needsCode && (
              <p className="text-sm text-gray-600">
                Enter the code sent to <span className="font-medium text-gray-900 break-all">{email}</span>. Not there after a minute? Check your spam.
              </p>
            )}

            {step === "signUp" && (
              <div className="space-y-1.5">
                <Label htmlFor="name">Your name</Label>
                <Input id="name" name="name" autoComplete="name" maxLength={80} className="text-base" />
              </div>
            )}

            {needsCode ? (
              <div className="space-y-1.5">
                <Label htmlFor="code">Code</Label>
                <Input
                  key={step} id="code" name="code" inputMode="numeric" autoComplete="one-time-code"
                  required autoFocus className="text-base tracking-widest"
                />
              </div>
            ) : (
              <div className="space-y-1.5">
                <Label htmlFor="email">Email</Label>
                <Input
                  // "username" makes password managers save the email, not the name field.
                  id="email" name="email" type="email" autoComplete="username" autoCapitalize="none"
                  placeholder="you@example.com" defaultValue={email} required className="text-base"
                />
              </div>
            )}

            {needsPassword && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password">{step === "reset" ? "New password" : "Password"}</Label>
                  {step === "signIn" && (
                    <button type="button" className={`-my-2 py-2 text-xs ${link}`} disabled={busy} onClick={() => goTo("forgot")}>
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Input
                    key={step} id="password" name="password" type={showPassword ? "text" : "password"}
                    autoComplete={step === "signIn" ? "current-password" : "new-password"}
                    minLength={step === "signIn" ? undefined : 8}
                    placeholder={step === "signIn" ? "••••••••" : "At least 8 characters"}
                    required className="text-base pr-10"
                  />
                  <button
                    type="button" onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-1 top-1/2 -translate-y-1/2 rounded-lg p-2 text-gray-500 hover:text-gray-800"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
            )}

            {error && <p role="alert" className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{error}</p>}
            {notice && <p role="status" className="text-sm text-emerald-700 bg-emerald-50 px-3 py-2 rounded-lg">{notice}</p>}

            <Button type="submit" className="w-full h-11" disabled={!ready || busy}>
              {(!ready || busy) && <Loader2 size={16} className="animate-spin" />}
              {!ready ? "Loading…" : busy ? STEPS[step].busy : STEPS[step].action}
            </Button>
          </form>

          <div className="text-center text-sm text-gray-500 mt-4">
            {step === "signIn" && <>Don&apos;t have an account? <Link href="/signup" className={link}>Create one</Link></>}
            {step === "signUp" && <>Already have an account? <Link href="/login" className={link}>Sign in</Link></>}
            {(needsCode || step === "forgot") && (
              <div className="flex items-center justify-center gap-4">
                {needsCode && <button type="button" className={link} disabled={busy} onClick={resend}>Send a new code</button>}
                <button type="button" className={link} disabled={busy} onClick={() => goTo("signIn")}>Back to sign in</button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

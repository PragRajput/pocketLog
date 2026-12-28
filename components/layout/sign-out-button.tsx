"use client";

import { useState } from "react";
import { signOut } from "next-auth/react";
import { Loader2, LogOut } from "lucide-react";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

interface Props {
  className?: string;
  iconClassName?: string;
}

export function SignOutButton({ className, iconClassName }: Props) {
  const [pending, setPending] = useState(false);

  async function handleClick() {
    setPending(true);
    try {
      // Stays pending on success: the page is about to be replaced by /login.
      await signOut({ callbackUrl: "/login" });
    } catch {
      setPending(false);
      toast({ title: "Couldn't sign out", description: "Check your connection and try again.", variant: "error" });
    }
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={pending}
      aria-label={pending ? "Signing out" : "Sign out"}
      aria-busy={pending}
      title="Sign out"
      className={cn(className, pending && "text-indigo-600 hover:text-indigo-600 opacity-100")}
    >
      {pending ? <Loader2 className={cn(iconClassName, "animate-spin")} /> : <LogOut className={iconClassName} />}
    </button>
  );
}

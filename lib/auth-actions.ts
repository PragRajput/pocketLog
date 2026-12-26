"use server";

import { AuthError } from "next-auth";
import { signIn } from "@/auth";

// Swaps a verified Cognito token for this app's session cookie.
export async function startSession(idToken: string): Promise<boolean> {
  try {
    await signIn("credentials", { idToken, redirect: false });
    return true;
  } catch (error) {
    if (error instanceof AuthError) return false;
    throw error;
  }
}

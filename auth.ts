import NextAuth, { type DefaultSession } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { sql } from "@/lib/db";
import { verifyIdToken } from "@/lib/id-token";

declare module "next-auth" {
  interface Session {
    user: { id: string } & DefaultSession["user"];
  }
}

export const { handlers, signIn, signOut, auth } = NextAuth({
  providers: [
    Credentials({
      credentials: { idToken: {} },
      async authorize(credentials) {
        const profile = await verifyIdToken(String(credentials?.idToken ?? ""));
        if (!profile) return null;
        // First sign-in creates the user. Cognito has proven they own the email.
        const [user] = await sql`
          INSERT INTO "User" (id, email, name) VALUES (${crypto.randomUUID()}, ${profile.email}, ${profile.name})
          ON CONFLICT (email) DO UPDATE SET name = COALESCE("User".name, EXCLUDED.name)
          RETURNING id, email, name
        `;
        return { id: user.id, email: user.email, name: user.name ?? user.email.split("@")[0] };
      },
    }),
  ],
  session: { strategy: "jwt" },
  callbacks: {
    // Without this, NextAuth v5 middleware passes all requests through unauthenticated.
    authorized({ auth }) {
      return !!auth?.user;
    },
    jwt({ token, user }) {
      if (user?.id) token.id = user.id;
      return token;
    },
    session({ session, token }) {
      return {
        ...session,
        user: { ...session.user, id: token.id as string },
      };
    },
  },
  pages: {
    signIn: "/login",
  },
  trustHost: true,
  secret: process.env.AUTH_SECRET,
});

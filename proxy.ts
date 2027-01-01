import { auth } from "@/auth";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";

const requireSession = auth((req) => {
  if (!req.auth) {
    const loginUrl = new URL("/login", req.url);
    return NextResponse.redirect(loginUrl);
  }
});

export default async function proxy(req: NextRequest, event: NextFetchEvent) {
  const res = await (requireSession as unknown as (r: NextRequest, e: NextFetchEvent) => Promise<Response>)(req, event);
  // Every reply renews the session cookie. If a background refresh lands just
  // after logging out, that signs the user back in, so only page loads renew it.
  if (req.headers.get("sec-fetch-mode") !== "navigate") res.headers.delete("set-cookie");
  return res;
}

export const config = {
  // Exclude auth pages, Next internals, and public PWA assets (these contain no
  // private data and must load without a session for install / icons / SW).
  // api/capture is called by phones and checks its own key.
  matcher: [
    "/((?!login|signup|api/auth|api/capture$|_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|offline.html|launch.html|splash/|icon.svg|icon-192.png|icon-512.png|apple-touch-icon.png).*)",
  ],
};

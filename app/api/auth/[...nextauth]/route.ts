import { NextRequest } from "next/server";
import { handlers } from "@/auth";

// On Lambda, request URLs carry the server's bind address (0.0.0.0:8080), and
// NextAuth builds its redirects from them. Use the public host from CloudFront.
function withPublicOrigin(req: NextRequest) {
  const host = req.headers.get("x-forwarded-host");
  if (!host) return req;
  const proto = req.headers.get("x-forwarded-proto") ?? "https";
  return new NextRequest(req.nextUrl.href.replace(req.nextUrl.origin, `${proto}://${host}`), req);
}

export async function GET(req: NextRequest) {
  const res = await handlers.GET(withPublicOrigin(req));
  // Background session checks must not renew the cookie either; see proxy.ts.
  if (!req.nextUrl.pathname.endsWith("/session")) return res;
  const headers = new Headers(res.headers);
  headers.delete("set-cookie");
  return new Response(res.body, { status: res.status, headers });
}
export const POST = (req: NextRequest) => handlers.POST(withPublicOrigin(req));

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

export const GET = (req: NextRequest) => handlers.GET(withPublicOrigin(req));
export const POST = (req: NextRequest) => handlers.POST(withPublicOrigin(req));

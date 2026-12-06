import { withAuth, type NextRequestWithAuth } from "next-auth/middleware";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";

const adminAuth = withAuth({ pages: { signIn: "/login" } });

const PREVIEW_HOST = "xpertasocial-web-preview.xpertasocial.workers.dev";

export default async function proxy(request: NextRequest, event: NextFetchEvent) {
  const response = request.nextUrl.pathname.startsWith("/admin/") || request.nextUrl.pathname === "/admin"
    ? await adminAuth(request as NextRequestWithAuth, event)
    : NextResponse.next();

  const result = response instanceof Response ? response : NextResponse.next();
  if (request.nextUrl.hostname === PREVIEW_HOST) {
    result.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  }
  return result;
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };

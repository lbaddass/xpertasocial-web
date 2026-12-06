import { withAuth, type NextRequestWithAuth } from "next-auth/middleware";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";

const adminAuth = withAuth({ pages: { signIn: "/login" } });

const PREVIEW_HOST = "xpertasocial-web-preview.xpertasocial.workers.dev";

export default async function proxy(request: NextRequest, event: NextFetchEvent) {
  const isAdminPath = request.nextUrl.pathname.startsWith("/admin/") || request.nextUrl.pathname === "/admin";
  let response: Response;

  if (isAdminPath && !process.env.NEXTAUTH_SECRET) {
    response = NextResponse.redirect(new URL("/login", request.url));
  } else if (isAdminPath) {
    response = (await adminAuth(request as NextRequestWithAuth, event)) ?? NextResponse.next();
  } else {
    response = NextResponse.next();
  }

  if (request.nextUrl.hostname === PREVIEW_HOST) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  }
  return response;
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };

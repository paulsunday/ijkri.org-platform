import { NextResponse } from "next/server";

import { auth } from "@/auth";
import { classifyRoute } from "@/lib/auth/route-access";

export const proxy = auth((request) => {
  const { pathname } = request.nextUrl;
  const isAuthenticated = Boolean(request.auth?.user);

  const access = classifyRoute(pathname);

  /*
   * Signed-in users should not return to login,
   * registration, activation, or password-reset pages.
   */
  if (access === "auth") {
    if (isAuthenticated) {
      return NextResponse.redirect(new URL("/post-login", request.url));
    }

    return NextResponse.next();
  }

  /*
   * Public journal pages remain accessible without authentication,
   * and unknown addresses fall through to the 404 page.
   */
  if (access !== "protected") {
    return NextResponse.next();
  }

  /*
   * Private sections require an authenticated session.
   */
  if (!isAuthenticated) {
    const loginUrl = new URL("/login", request.url);

    loginUrl.searchParams.set(
      "callbackUrl",
      `${pathname}${request.nextUrl.search}`,
    );

    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    /*
     * Exclude API routes, Next.js internals,
     * metadata files, public asset directories,
     * files containing extensions, and Sentry's /monitoring tunnel
     * (error reports from signed-out visitors must not hit the login redirect).
     */
    "/((?!api|monitoring|_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|images|uploads|.*\\..*).*)",
  ],
};

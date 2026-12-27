/*
 * Which paths need a session. Anything that is neither public, an
 * authentication page, nor a known private section is "unknown": it is
 * let through so Next.js shows the 404 page instead of a login prompt.
 */

export const PUBLIC_ROUTES = [
  "/",
  "/about",
  "/agreements",
  "/aims-scope",
  "/archives",
  "/articles",
  "/author-guidelines",
  "/call-for-papers",
  "/careers",
  "/community",
  "/contact",
  "/current-issue",
  "/editorial-board",
  "/events",
  "/faq",
  "/insights",
  "/issues",
  "/peer-review",
  "/privacy",
  // Signed invoice pay links, for payers who can't sign in.
  "/pay",
  "/publication-ethics",
  "/resources",
  "/reviewer-centre",
  "/search",
  "/terms",
  "/unsubscribe",
  "/variables",
  "/why-ijkri",
];

/*
 * Public only at this exact path; sub-pages stay protected
 * (e.g. /toolkit is a public landing page, /toolkit/[id] is private).
 */
export const PUBLIC_EXACT_ROUTES = ["/toolkit", "/rss"];

export const AUTH_ROUTES = [
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/activate-account",
];

function matchesRoute(pathname: string, route: string): boolean {
  if (route === "/") {
    return pathname === "/";
  }

  return pathname === route || pathname.startsWith(`${route}/`);
}

/** Signed-in areas. Their sub-pages require a session too. */
export const PROTECTED_ROUTES = [
  "/account",
  "/admin",
  "/ambassador",
  "/author",
  "/copyeditor",
  "/editor",
  "/leaderboard",
  "/notifications",
  "/payment",
  "/post-login",
  "/proofreader",
  "/reviewer",
  "/subscribe",
  "/toolkit",
  "/typesetter",
  "/unauthorized",
  "/verify-certificate",
];

export type RouteAccess = "auth" | "public" | "protected" | "unknown";

export function classifyRoute(pathname: string): RouteAccess {
  if (AUTH_ROUTES.some((route) => matchesRoute(pathname, route))) {
    return "auth";
  }

  if (
    PUBLIC_EXACT_ROUTES.includes(pathname) ||
    PUBLIC_ROUTES.some((route) => matchesRoute(pathname, route))
  ) {
    return "public";
  }

  if (PROTECTED_ROUTES.some((route) => matchesRoute(pathname, route))) {
    return "protected";
  }

  return "unknown";
}

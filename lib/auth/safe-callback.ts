/*
 * A same-site path to return to after login, or null when the value is
 * missing or could send the user off-site (absolute or protocol-relative
 * URLs) or back into the auth pages.
 */
const AUTH_PATHS = ["/login", "/register"];

export function sanitizeCallbackPath(value: unknown): string | null {
    if (typeof value !== "string") {
        return null;
    }

    const path = value.trim();

    if (
        !path.startsWith("/") ||
        path.startsWith("//") ||
        path.startsWith("/\\") ||
        path.length > 1000
    ) {
        return null;
    }

    if (
        AUTH_PATHS.some(
            (auth) =>
                path === auth ||
                path.startsWith(`${auth}?`) ||
                path.startsWith(`${auth}/`),
        )
    ) {
        return null;
    }

    return path;
}

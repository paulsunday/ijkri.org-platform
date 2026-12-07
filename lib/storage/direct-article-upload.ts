/*
 * Admin "Upload & publish" sends the final PDF from the browser straight
 * to public Blob storage (server actions only accept 1 MB). These are
 * shared by the token route, the client form and the publish action.
 */

export const DIRECT_ARTICLE_PDF_PREFIX = "publications/direct/";

export const MAX_DIRECT_ARTICLE_PDF_SIZE = 50 * 1024 * 1024;

/**
 * True only for a URL in our public Blob store under the direct-upload
 * folder, so the action never saves an arbitrary link as the article PDF.
 */
export function isDirectArticlePdfUrl(value: string): boolean {
  let url: URL;

  try {
    url = new URL(value);
  } catch {
    return false;
  }

  return (
    url.protocol === "https:" &&
    url.hostname.endsWith(".public.blob.vercel-storage.com") &&
    url.pathname.startsWith(`/${DIRECT_ARTICLE_PDF_PREFIX}`) &&
    url.pathname.toLowerCase().endsWith(".pdf")
  );
}

/** Storage-safe file name for the upload path. */
export function directArticlePdfPathname(filename: string): string {
  const base = filename
    .replace(/\.pdf$/i, "")
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-.]+|[-.]+$/g, "")
    .slice(0, 80);

  return `${DIRECT_ARTICLE_PDF_PREFIX}${base || "article"}.pdf`;
}

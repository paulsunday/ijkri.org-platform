/*
 * Every article PDF is reached through /articles/<slug>/fulltext.pdf,
 * which checks payment before serving it. Pages never show the stored
 * file's own address.
 */

function blobHost(value: string): string | null {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.hostname : null;
  } catch {
    return null;
  }
}

export function isPublicBlobUrl(value: string): boolean {
  return Boolean(blobHost(value)?.endsWith(".public.blob.vercel-storage.com"));
}

export function isPrivateBlobUrl(value: string): boolean {
  return Boolean(blobHost(value)?.endsWith(".private.blob.vercel-storage.com"));
}

/** The access-checked address of an article's PDF. */
export function articlePdfPath(slug: string): string {
  return `/articles/${slug}/fulltext.pdf`;
}

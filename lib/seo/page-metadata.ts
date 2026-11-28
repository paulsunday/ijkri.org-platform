import type { Metadata } from "next";

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://www.ijkri.org"
).replace(/\/$/, "");

export const JOURNAL_NAME =
  "International Journal of Knowledge, Research and Innovation";

/**
 * Consistent metadata for a public page: its own title and description,
 * a canonical URL, and Open Graph / Twitter cards so shared links show a
 * proper preview. The root layout adds " | IJKRI" to the title.
 */
export function pageMetadata({
  title,
  description,
  path,
  noindex = false,
  type = "website",
}: {
  title: string;
  description: string;
  path: string;
  noindex?: boolean;
  type?: "website" | "article";
}): Metadata {
  const url = `${SITE_URL}${path === "/" ? "" : path}`;

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type,
      url,
      title: `${title} | IJKRI`,
      description,
      siteName: JOURNAL_NAME,
      locale: "en_GB",
      images: [
        {
          url: "/opengraph-image.png",
          width: 1200,
          height: 630,
          alt: JOURNAL_NAME,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | IJKRI`,
      description,
      images: ["/opengraph-image.png"],
    },
    ...(noindex
      ? { robots: { index: false, follow: true } }
      : {}),
  };
}

/** For login, account and other private pages Google shouldn't list. */
export function privatePageMetadata(title: string): Metadata {
  return {
    title,
    robots: { index: false, follow: false },
  };
}

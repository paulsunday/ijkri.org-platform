import { ImageResponse } from "next/og";

import { prisma } from "@/lib/prisma";

export const alt = "Article in the International Journal of Knowledge, Research and Innovation";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

function truncate(value: string, max: number) {
  return value.length <= max ? value : `${value.slice(0, max - 1).trimEnd()}…`;
}

/**
 * Share image for every published article (Google Discover, social
 * previews): article title, authors, issue and the journal name.
 */
export default async function Image({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const article = await prisma.article.findFirst({
    where: { slug, status: "PUBLISHED" },
    select: {
      title: true,
      publishedAt: true,
      journal: { select: { name: true, issnOnline: true } },
      issue: { select: { number: true, volume: { select: { number: true } } } },
      authors: { select: { fullName: true }, orderBy: { sortOrder: "asc" } },
    },
  });

  const title = truncate(article?.title ?? "IJKRI Article", 150);
  const authors = truncate(
    article?.authors.map((author) => author.fullName).join(", ") ?? "",
    110,
  );
  const issueLine = [
    article?.issue
      ? `Volume ${article.issue.volume.number}, Issue ${article.issue.number}`
      : null,
    article?.publishedAt ? String(article.publishedAt.getFullYear()) : null,
    article?.journal.issnOnline ? `e-ISSN ${article.journal.issnOnline}` : null,
  ]
    .filter(Boolean)
    .join("  ·  ");

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background: "linear-gradient(135deg, #020617 0%, #0f172a 60%, #1e3a8a 100%)",
          color: "white",
          fontFamily: "serif",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div
            style={{
              display: "flex",
              fontSize: 26,
              letterSpacing: 4,
              color: "#fbbf24",
              fontWeight: 700,
            }}
          >
            IJKRI · RESEARCH ARTICLE
          </div>

          <div
            style={{
              display: "flex",
              marginTop: 36,
              fontSize: title.length > 110 ? 46 : 54,
              lineHeight: 1.18,
              fontWeight: 700,
            }}
          >
            {title}
          </div>

          {authors ? (
            <div style={{ display: "flex", marginTop: 28, fontSize: 28, color: "#cbd5e1" }}>
              {authors}
            </div>
          ) : null}
        </div>

        <div style={{ display: "flex", flexDirection: "column", fontSize: 24, color: "#e2e8f0" }}>
          <div style={{ display: "flex", fontWeight: 700 }}>
            {article?.journal.name ??
              "International Journal of Knowledge, Research and Innovation"}
          </div>
          {issueLine ? (
            <div style={{ display: "flex", marginTop: 8, color: "#94a3b8" }}>{issueLine}</div>
          ) : null}
        </div>
      </div>
    ),
    { ...size },
  );
}

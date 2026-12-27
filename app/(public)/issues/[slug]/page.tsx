import { DefaultIssueCover } from "@/components/issues/DefaultIssueCover";
import type { Metadata } from "next";

import { JsonLd, breadcrumbJsonLd } from "@/components/seo/JsonLd";
import { SITE_URL, pageMetadata } from "@/lib/seo/page-metadata";
import Link from "next/link";
import { notFound } from "next/navigation";

import { prisma } from "@/lib/prisma";
import { articlePdfPath } from "@/lib/payments/article-pdf";
import { Container } from "@/components/layout/container";

function formatDate(value: Date | null | undefined) {
  if (!value) {
    return "Publication date unavailable";
  }

  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(value);
}

function formatPageRange(startPage: number | null, endPage: number | null) {
  if (startPage && endPage) {
    if (startPage === endPage) {
      return `Page ${startPage}`;
    }

    return `Pages ${startPage}–${endPage}`;
  }

  if (startPage) {
    return `From page ${startPage}`;
  }

  if (endPage) {
    return `Up to page ${endPage}`;
  }

  return null;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;

  const issue = await prisma.issue.findUnique({
    where: { slug },
    select: {
      number: true,
      title: true,
      description: true,
      isPublished: true,
      volume: { select: { number: true, year: true } },
    },
  });

  if (!issue || !issue.isPublished) {
    return { title: "Issue Not Found", robots: { index: false, follow: false } };
  }

  const label = `Volume ${issue.volume.number}, Issue ${issue.number} (${issue.volume.year})`;

  return pageMetadata({
    title: issue.title ? `${label}: ${issue.title}` : label,
    description: (
      issue.description?.trim() ||
      `Peer-reviewed articles published in ${label} of the International Journal of Knowledge, Research and Innovation (IJKRI).`
    ).slice(0, 160),
    path: `/issues/${slug}`,
  });
}

export default async function PublicIssuePage({
  params,
}: {
  params: Promise<{
    slug: string;
  }>;
}) {
  const { slug } = await params;

  const issue = await prisma.issue.findUnique({
    where: {
      slug,
    },

    include: {
      journal: {
        select: {
          id: true,
          name: true,
          shortName: true,
          slug: true,
          issnPrint: true,
          issnOnline: true,
          description: true,
          logo: true,
        },
      },

      volume: {
        select: {
          id: true,
          number: true,
          year: true,
          title: true,
        },
      },

      articles: {
        where: {
          status: "PUBLISHED",
        },

        include: {
          authors: {
            orderBy: {
              sortOrder: "asc",
            },
          },

          category: {
            select: {
              id: true,
              name: true,
              slug: true,
            },
          },
        },

        orderBy: [
          {
            startPage: "asc",
          },
          {
            publishedAt: "asc",
          },
        ],
      },
    },
  });

  if (!issue || !issue.isPublished) {
    notFound();
  }

  const issueUrl = `${SITE_URL}/issues/${slug}`;
  const issueLabel = `Volume ${issue.volume.number}, Issue ${issue.number}`;

  return (
    <Container as="main" className="py-8 sm:py-12">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "PublicationIssue",
          "@id": issueUrl,
          url: issueUrl,
          issueNumber: String(issue.number),
          name: issue.title || issueLabel,
          ...(issue.description ? { description: issue.description } : {}),
          ...(issue.publishedAt
            ? { datePublished: issue.publishedAt.toISOString().slice(0, 10) }
            : {}),
          ...(issue.coverImage ? { image: issue.coverImage } : {}),
          isPartOf: {
            "@type": "PublicationVolume",
            volumeNumber: String(issue.volume.number),
            isPartOf: {
              "@type": "Periodical",
              "@id": `${SITE_URL}/#journal`,
              name: issue.journal.name,
              issn: [issue.journal.issnOnline, issue.journal.issnPrint].filter(Boolean),
            },
          },
          hasPart: issue.articles.map((article) => ({
            "@type": "ScholarlyArticle",
            headline: article.title,
            url: `${SITE_URL}/articles/${article.slug}`,
          })),
        }}
      />
      <JsonLd
        data={breadcrumbJsonLd(SITE_URL, [
          { name: "Home", path: "/" },
          { name: "Archives", path: "/archives" },
          { name: issueLabel, path: `/issues/${slug}` },
        ])}
      />
      <nav className="mb-8">
        <Link
          href="/archives"
          className="text-sm font-semibold text-amber-800 hover:underline"
        >
          ← Back to Archives
        </Link>
      </nav>

      <section className="overflow-hidden rounded-2xl border bg-white shadow-sm">
        <div className="grid gap-8 p-6 md:grid-cols-[220px_minmax(0,1fr)] md:p-8">
          <div className="mx-auto w-full max-w-[220px] md:max-w-none">
            {issue.coverImage ? (
              <a
                href={issue.coverImage}
                target="_blank"
                rel="noreferrer"
                className="block"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={issue.coverImage}
                  alt={`Cover for Volume ${issue.volume.number}, Issue ${issue.number}`}
                  className="aspect-[3/4] w-full rounded-xl border object-cover shadow-sm"
                />
              </a>
            ) : (
              <DefaultIssueCover
                volumeNumber={issue.volume.number}
                issueNumber={issue.number}
                year={issue.volume.year}
                large
              />
            )}
          </div>

          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-amber-800">
              {issue.journal.name}
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <h1 className="text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
                Volume {issue.volume.number}, Issue {issue.number}
              </h1>

              {issue.isCurrent && (
                <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900">
                  Current Issue
                </span>
              )}
            </div>

            {issue.title && (
              <p className="mt-3 text-xl font-medium text-slate-700">
                {issue.title}
              </p>
            )}

            <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-600">
              <span>Published {formatDate(issue.publishedAt)}</span>

              {issue.journal.issnPrint && (
                <span>Print ISSN: {issue.journal.issnPrint}</span>
              )}

              {issue.journal.issnOnline && (
                <span>Online ISSN: {issue.journal.issnOnline}</span>
              )}
            </div>

            {issue.description && (
              <p className="mt-6 max-w-4xl leading-8 text-slate-600">
                {issue.description}
              </p>
            )}

            <div className="mt-6 flex flex-wrap gap-3">
              {issue.fullIssuePdf && (
                <a
                  href={issue.fullIssuePdf}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-lg bg-slate-950 px-5 py-3 font-semibold text-white hover:bg-slate-800"
                >
                  Download Complete Issue PDF
                </a>
              )}

              <Link
                href="/archives"
                className="rounded-lg border border-amber-600 px-5 py-3 font-semibold text-amber-800 hover:bg-amber-50"
              >
                Browse Other Issues
              </Link>
            </div>
          </div>
        </div>
      </section>

      {issue.editorial && (
        <section className="mt-8 rounded-2xl border border-amber-100 bg-amber-50 p-6 sm:p-8">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-amber-800">
            Editorial
          </p>

          <h2 className="mt-3 text-2xl font-bold text-amber-950">
            Editor&apos;s Note
          </h2>

          <div className="mt-5 whitespace-pre-wrap leading-8 text-amber-950">
            {issue.editorial}
          </div>
        </section>
      )}

      <section className="mt-10">
        {issue.articles.length === 0 ? (
          <div className="mt-6 rounded-xl border border-amber-300 bg-amber-50 p-6">
            <p className="font-semibold text-amber-900">
              No published articles are available in this issue.
            </p>
          </div>
        ) : (
          <div className="mt-6 divide-y rounded-2xl border bg-white px-6 shadow-sm sm:px-8">
            {issue.articles.map((article) => {
              const authors = article.authors
                .map((author) => author.fullName)
                .join(", ");

              const pageRange = formatPageRange(
                article.startPage,
                article.endPage,
              );

              return (
                <article key={article.id} className="py-8 first:pt-6 last:pb-6">
                  <div className="grid gap-4">
                    <div className="min-w-0">
                      {article.category && (
                        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-amber-800">
                          {article.category.name}
                        </p>
                      )}

                      <h3 className="mt-2 text-xl font-bold leading-8 text-slate-950">
                        <Link
                          href={`/articles/${article.slug}`}
                          className="hover:text-amber-800"
                        >
                          {article.title}
                        </Link>
                      </h3>

                      <p className="mt-3 text-sm leading-6 text-slate-600">
                        {authors || "Author information unavailable"}
                      </p>

                      <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-500">
                        {pageRange && <span>{pageRange}</span>}

                        {article.publishedAt && (
                          <span>
                            Published {formatDate(article.publishedAt)}
                          </span>
                        )}

                        {article.doi && (
                          <span className="break-all">DOI: {article.doi}</span>
                        )}
                      </div>

                      <div className="mt-5 flex flex-wrap gap-4 text-sm">
                        <Link
                          href={`/articles/${article.slug}`}
                          className="font-semibold text-amber-800 hover:underline"
                        >
                          View Article
                        </Link>

                        {article.pdfUrl && (
                          <a
                            href={articlePdfPath(article.slug)}
                            target="_blank"
                            rel="noreferrer"
                            className="font-semibold text-amber-800 hover:underline"
                          >
                            Download PDF
                          </a>
                        )}

                        {article.doi && (
                          <a
                            href={`https://doi.org/${article.doi}`}
                            target="_blank"
                            rel="noreferrer"
                            className="font-semibold text-amber-800 hover:underline"
                          >
                            Open DOI
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </Container>
  );
}

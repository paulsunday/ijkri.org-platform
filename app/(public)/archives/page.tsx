import { DefaultIssueCover } from "@/components/issues/DefaultIssueCover";
import { pageMetadata } from "@/lib/seo/page-metadata";
import Link from "next/link";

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


export const metadata = pageMetadata({
  title: "Archives",
  description:
    "Browse every published volume and issue of the International Journal of Knowledge, Research and Innovation (IJKRI) and read its peer-reviewed articles.",
  path: "/archives",
});

export default async function ArchivesPage() {
  const volumes = await prisma.volume.findMany({
    where: {
      isPublished: true,

      issues: {
        some: {
          isPublished: true,
        },
      },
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
        },
      },

      issues: {
        where: {
          isPublished: true,
        },

        include: {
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
                publishedAt: "desc",
              },
            ],
          },
        },

        orderBy: [
          {
            isCurrent: "desc",
          },
          {
            number: "desc",
          },
        ],
      },
    },

    orderBy: [
      {
        year: "desc",
      },
      {
        number: "desc",
      },
    ],
  });

  return (
    <Container as="main" className="py-8 sm:py-12">
      <header className="border-b pb-8">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-amber-800">
          Journal publications
        </p>

        <h1 className="mt-3 text-4xl font-bold tracking-tight text-slate-950 sm:text-5xl">
          Archives
        </h1>

        <p className="mt-4 max-w-3xl text-lg leading-8 text-slate-600">
          Browse published volumes, issues and scholarly articles from the
          journal archive.
        </p>
      </header>

      {volumes.length === 0 ? (
        <section className="mt-8 rounded-xl border border-amber-300 bg-amber-50 p-8">
          <h2 className="text-xl font-semibold text-amber-900">
            No published archives available
          </h2>

          <p className="mt-2 text-amber-800">
            Published volumes, issues and articles will appear here.
          </p>
        </section>
      ) : (
        <div className="mt-10 space-y-10">
          {volumes.map((volume) => (
            <section
              key={volume.id}
              className="overflow-hidden rounded-2xl border bg-white shadow-sm"
            >
              <header className="border-b bg-slate-50 px-6 py-6 sm:px-8">
                <p className="text-sm font-semibold uppercase tracking-wide text-amber-800">
                  {volume.journal.name}
                </p>

                <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h2 className="text-2xl font-bold text-slate-950">
                      Volume {volume.number} ({volume.year})
                    </h2>

                    {volume.title && (
                      <p className="mt-2 text-lg text-slate-700">
                        {volume.title}
                      </p>
                    )}
                  </div>
                </div>

                {volume.description && (
                  <p className="mt-4 max-w-4xl leading-7 text-slate-600">
                    {volume.description}
                  </p>
                )}

                {(volume.journal.issnPrint || volume.journal.issnOnline) && (
                  <div className="mt-4 flex flex-wrap gap-4 text-sm text-slate-500">
                    {volume.journal.issnPrint && (
                      <span>Print ISSN: {volume.journal.issnPrint}</span>
                    )}

                    {volume.journal.issnOnline && (
                      <span>Online ISSN: {volume.journal.issnOnline}</span>
                    )}
                  </div>
                )}
              </header>

              <div className="space-y-8 p-6 sm:p-8">
                {volume.issues.map((issue) => (
                  <article
                    key={issue.id}
                    className="rounded-xl border border-slate-200 p-5 sm:p-6"
                  >
                    <div className="grid gap-6 md:grid-cols-[160px_minmax(0,1fr)]">
                      <div className="mx-auto w-full max-w-[160px] md:max-w-none">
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
                              alt={`Cover for Volume ${volume.number}, Issue ${issue.number}`}
                              className="aspect-[3/4] w-full rounded-lg border object-cover shadow-sm"
                            />
                          </a>
                        ) : (
                          <DefaultIssueCover
                            volumeNumber={volume.number}
                            issueNumber={issue.number}
                            year={volume.year}
                          />
                        )}
                      </div>

                      <div>
                        <div className="flex flex-wrap items-start justify-between gap-4">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-2xl font-bold text-slate-950">
                                Volume {volume.number}, Issue {issue.number}
                              </h3>

                              {issue.isCurrent && (
                                <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900">
                                  Current Issue
                                </span>
                              )}
                            </div>

                            {issue.title && (
                              <p className="mt-2 text-lg font-medium text-slate-700">
                                {issue.title}
                              </p>
                            )}

                            <p className="mt-3 text-sm text-slate-500">
                              Published {formatDate(issue.publishedAt)}
                            </p>
                          </div>
                        </div>

                        {issue.description && (
                          <p className="mt-5 leading-7 text-slate-600">
                            {issue.description}
                          </p>
                        )}

                        <div className="mt-5 flex flex-wrap gap-3">
                          {issue.slug ? (
                            <Link
                              href={`/issues/${issue.slug}`}
                              className="rounded-lg bg-slate-950 px-5 py-3 font-semibold text-white hover:bg-slate-800"
                            >
                              View Complete Issue
                            </Link>
                          ) : (
                            <span className="rounded-lg bg-slate-200 px-5 py-3 font-semibold text-slate-500">
                              Issue page unavailable
                            </span>
                          )}

                          {issue.fullIssuePdf && (
                            <a
                              href={issue.fullIssuePdf}
                              target="_blank"
                              rel="noreferrer"
                              className="rounded-lg border border-slate-300 bg-white px-5 py-3 font-semibold text-slate-900 hover:border-slate-950"
                            >
                              Download Complete Issue
                            </a>
                          )}
                        </div>
                      </div>
                    </div>

                    {issue.articles.length > 0 && (
                      <div className="mt-8 border-t pt-6">
                        <h4 className="text-sm font-bold uppercase tracking-wide text-slate-500">
                          Articles in this issue
                        </h4>

                        <div className="mt-4 divide-y">
                          {issue.articles.map((article) => {
                            const authors = article.authors
                              .map((author) => author.fullName)
                              .join(", ");

                            const pageRange = formatPageRange(
                              article.startPage,
                              article.endPage,
                            );

                            return (
                              <div
                                key={article.id}
                                className="py-5 first:pt-0 last:pb-0"
                              >
                                {article.category && (
                                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-amber-800">
                                    {article.category.name}
                                  </p>
                                )}

                                <Link
                                  href={`/articles/${article.slug}`}
                                  className="text-lg font-semibold leading-7 text-slate-950 hover:text-amber-800"
                                >
                                  {article.title}
                                </Link>

                                <p className="mt-2 text-sm text-slate-600">
                                  {authors || "Author information unavailable"}
                                </p>

                                <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-500">
                                  {pageRange && <span>{pageRange}</span>}

                                  {article.doi && (
                                    <span className="break-all">
                                      DOI: {article.doi}
                                    </span>
                                  )}
                                </div>

                                <div className="mt-4 flex flex-wrap gap-4 text-sm">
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
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </Container>
  );
}

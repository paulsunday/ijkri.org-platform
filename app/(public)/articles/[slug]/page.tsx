import type { Metadata } from "next";
import { Fragment } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/current-user";
import { autoReconcilePaystackPayments } from "@/lib/payments/auto-reconcile";
import {
  getArticlePrice,
  hasArticleReadAccess,
  isArticlePaid,
} from "@/lib/payments/article-access";
import {
  articlePdfPath,
  isPrivateBlobUrl,
  isPublicBlobUrl,
} from "@/lib/payments/article-pdf";
import ArticlePaywall from "./ArticlePaywall";
import TopicToolkitCard from "@/components/toolkit/TopicToolkitCard";
import ArticleSidebar from "@/components/articles/article-sidebar";
import ArticleActions from "@/components/articles/article-actions";
import ShareArticle from "@/components/articles/share-article";
import CiteArticle from "@/components/articles/cite-article";
import type { ArticleCitationData } from "@/lib/citations";
import { breadcrumbJsonLd } from "@/components/seo/JsonLd";
import {
  articleKeywords,
  articleMetaDescription,
  cleanAbstractText,
} from "@/lib/seo/article-seo";
import { SITE_URL } from "@/lib/seo/page-metadata";
import { rankRelatedArticles } from "@/lib/seo/related-articles";

const siteUrl = SITE_URL.replace(/\/$/, "");

const DEFAULT_PUBLISHER = "Innovare Academic Publishing";

type PageProps = {
  params: Promise<{
    slug: string;
  }>;
  searchParams?: Promise<{
    payment?: string;
    message?: string;
  }>;
};

function formatDate(value: Date | null | undefined) {
  if (!value) {
    return "Not available";
  }

  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(value);
}

function formatDoiStatus(status: string | undefined) {
  switch (status) {
    case "REGISTERED":
      return "Registered";

    case "FAILED":
      return "Updating";

    case "PENDING":
      return "Incoming";

    default:
      return "Pending";
  }
}

type PublishedArticle = NonNullable<
  Awaited<ReturnType<typeof getPublishedArticle>>
>;

/** Absolute URL of the article's full-text PDF, if one exists. */
function getArticlePdfUrl(article: PublishedArticle): string | null {
  const productionFile = article.submission?.productionFiles.find(
    (file) =>
      file.fileType === "FINAL_PUBLICATION_FILE" ||
      file.fileType === "PDF_GALLEY" ||
      file.fileType === "PROOF_FILE",
  );

  const pdf =
    article.pdfUrl ||
    (productionFile
      ? `/api/production-files/${productionFile.id}/download`
      : null);

  if (!pdf) return null;

  // Stored PDFs are served only through the article's own, access-checked
  // address (see ./fulltext.pdf/route.ts), never by their storage URL.
  if (
    pdf.startsWith("/api/production-files/") ||
    isPublicBlobUrl(pdf) ||
    isPrivateBlobUrl(pdf)
  ) {
    return `${siteUrl}${articlePdfPath(article.slug)}`;
  }

  return pdf.startsWith("http") ? pdf : `${siteUrl}${pdf}`;
}

function getKeywordNames(article: PublishedArticle): string[] {
  return articleKeywords(
    article.keywords.map((item) => item.keyword.name),
    article.abstract,
  );
}

function getPublisherName(article: PublishedArticle): string {
  return article.journal.publisher?.name || DEFAULT_PUBLISHER;
}

function getIssns(article: PublishedArticle): string[] {
  return [article.journal.issnOnline, article.journal.issnPrint].filter(
    (value): value is string => Boolean(value?.trim()),
  );
}

/** "YYYY/MM/DD", the date format Google Scholar asks for. */
function scholarDate(value: Date | null | undefined): string | undefined {
  return value ? value.toISOString().slice(0, 10).replaceAll("-", "/") : undefined;
}

/** Drops empty values so no blank <meta> tags are rendered. */
function compactMeta(
  values: Record<string, string | string[] | number | null | undefined>,
): Record<string, string | string[]> {
  const out: Record<string, string | string[]> = {};

  for (const [key, value] of Object.entries(values)) {
    if (Array.isArray(value)) {
      const items = value.filter(Boolean);
      if (items.length > 0) out[key] = items;
    } else if (value !== null && value !== undefined && String(value).trim()) {
      out[key] = String(value);
    }
  }

  return out;
}

/**
 * Article.abstract/Article.body may contain rich HTML produced by the
 * in-journal production editor, or plain text from the legacy
 * submission-derived flow. There is no separate flag distinguishing
 * the two, so this checks for a leading "<" — TipTap always wraps its
 * output in a block element, while plain submitted text essentially
 * never begins with a literal "<". Used to decide safe rendering
 * (rich HTML vs. escaped plain text) and to strip markup for
 * SEO/description contexts either way.
 */
function isHtmlContent(value: string): boolean {
  return /^\s*</.test(value);
}

async function getPublishedArticle(slug: string) {
  return prisma.article.findFirst({
    where: {
      slug,
      status: "PUBLISHED",
    },

    include: {
      journal: {
        include: {
          publisher: true,
        },
      },

      issue: {
        include: {
          volume: true,
        },
      },

      category: true,

      /*
       * Step 6.3:
       * Always load article authors in publication order.
       */
      authors: {
        orderBy: {
          sortOrder: "asc",
        },
      },

      keywords: {
        include: {
          keyword: true,
        },
      },

      references: {
        orderBy: {
          sortOrder: "asc",
        },
      },

      doiRecord: true,

      submission: {
        include: {
          // Received and accepted dates shown on the article page.
          decisions: {
            where: { decision: "ACCEPTED" },
            orderBy: { createdAt: "asc" },
            take: 1,
            select: { createdAt: true },
          },
          productionFiles: {
            where: {
              isFinal: true,
            },

            orderBy: {
              createdAt: "desc",
            },
          },
        },
      },
    },
  });
}

const CC_BY_LICENSE_URL = "https://creativecommons.org/licenses/by/4.0/";

/**
 * Highwire author tags in Google Scholar's required order: each
 * citation_author followed by that author's institution and ORCID.
 * Institutions and ORCIDs are only given for articles that came
 * through the submission system, whose authorship the journal has
 * on record; other articles get names only.
 */
function scholarAuthorTags(article: {
  submissionId: string | null;
  authors: { id: string; fullName: string; affiliation: string | null; orcid: string | null }[];
}) {
  const withIdentity = Boolean(article.submissionId);

  return article.authors.map((author) => ({
    key: author.id,
    name: author.fullName,
    institution: withIdentity ? author.affiliation?.trim() || null : null,
    orcid: withIdentity ? normalizeOrcid(author.orcid) : null,
  }));
}

function normalizeOrcid(
  orcid: string | null | undefined,
): string | null {
  const trimmed = orcid
    ?.replace("https://orcid.org/", "")
    .trim();

  return trimmed || null;
}

/**
 * Authors are stored as free-text ArticleAuthor rows (no
 * relation to User), so a verified ORCID iD is confirmed by
 * matching the author's ORCID string against a User account
 * that has completed ORCID OAuth verification.
 */
async function getVerifiedOrcidSet(
  orcids: (string | null)[],
): Promise<Set<string>> {
  const uniqueOrcids = Array.from(
    new Set(orcids.filter((value): value is string => Boolean(value))),
  );

  if (uniqueOrcids.length === 0) {
    return new Set();
  }

  const verifiedUsers = await prisma.user.findMany({
    where: {
      orcid: {
        in: uniqueOrcids,
      },
      orcidVerifiedAt: {
        not: null,
      },
    },
    select: {
      orcid: true,
    },
  });

  return new Set(
    verifiedUsers
      .map((user) => user.orcid)
      .filter((value): value is string => Boolean(value)),
  );
}

/**
 * Links between articles help readers and let search engines find every
 * paper. Limited to articles that came through the submission workflow.
 */
async function getRelatedArticles(article: PublishedArticle) {
  if (!article.submissionId) return [];

  const candidates = await prisma.article.findMany({
    where: {
      journalId: article.journalId,
      status: "PUBLISHED",
      submissionId: { not: null },
      id: { not: article.id },
    },
    select: {
      id: true,
      title: true,
      slug: true,
      issueId: true,
      authors: { select: { fullName: true }, orderBy: { sortOrder: "asc" } },
      keywords: { select: { keyword: { select: { name: true } } } },
    },
    orderBy: { publishedAt: "desc" },
    take: 200,
  });

  return rankRelatedArticles(
    {
      id: article.id,
      title: article.title,
      issueId: article.issueId,
      keywords: getKeywordNames(article),
    },
    candidates.map((candidate) => ({
      ...candidate,
      keywords: candidate.keywords.map((item) => item.keyword.name),
    })),
  );
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;

  const article = await getPublishedArticle(slug);

  if (!article) {
    return {
      title: "Article Not Available",

      robots: {
        index: false,
        follow: false,
      },
    };
  }

  const canonicalUrl = `${siteUrl}/articles/${article.slug}`;

  const description = articleMetaDescription(article.abstract);
  const authorNames = article.authors.map((author) => author.fullName);
  const keywordNames = getKeywordNames(article);
  const publisherName = getPublisherName(article);
  // Paid PDFs sit behind the paywall, which Scholar's crawler can't pass;
  // for those, Scholar indexes the abstract page instead.
  const pdfUrl = isArticlePaid(article, article.journal)
    ? null
    : getArticlePdfUrl(article);
  const issns = getIssns(article);
  const publishedDate = scholarDate(article.publishedAt);

  return {
    title: article.title,
    description,

    keywords: keywordNames,

    authors: authorNames.map((name) => ({
      name,
    })),

    publisher: publisherName,

    alternates: {
      canonical: canonicalUrl,
    },

    // The share image comes from ./opengraph-image.tsx (one per article).
    openGraph: {
      type: "article",
      url: canonicalUrl,
      title: article.title,
      description,
      siteName: article.journal.name,
      locale: "en_GB",
      publishedTime: article.publishedAt?.toISOString(),
      modifiedTime: article.updatedAt.toISOString(),
      authors: authorNames,
      section: article.category?.name || undefined,
      tags: keywordNames,
    },

    twitter: {
      card: "summary_large_image",
      title: article.title,
      description,
    },

    robots: {
      index: true,
      follow: true,

      googleBot: {
        index: true,
        follow: true,
        "max-image-preview": "large",
        "max-snippet": -1,
        "max-video-preview": -1,
      },
    },

    /*
     * Highwire Press tags (Google Scholar's preferred format) plus
     * Dublin Core for other scholarly indexers. Empty values are left
     * out so no blank tags are rendered.
     */
    other: compactMeta({
      citation_title: article.title,
      // citation_author (with institution and ORCID) is rendered in the
      // page body so each author's tags stay together; see scholarAuthorTags.
      citation_publication_date: publishedDate,
      citation_online_date: publishedDate,
      citation_journal_title: article.journal.name,
      citation_journal_abbrev: article.journal.shortName,
      citation_issn: issns,
      citation_publisher: publisherName,
      citation_volume: article.issue?.volume.number,
      citation_issue: article.issue?.number,
      citation_firstpage: article.startPage,
      citation_lastpage: article.endPage,
      citation_doi: article.doi,
      citation_pdf_url: pdfUrl,
      citation_abstract_html_url: canonicalUrl,
      // The page shows only the abstract; the full text is in the PDF.
      citation_language: "en",
      citation_keywords: keywordNames.length > 0 ? keywordNames.join("; ") : null,
      // Lets Scholar link this article's citations to the works it cites.
      citation_reference: article.submissionId
        ? article.references.map((reference) => reference.citation.trim()).filter(Boolean)
        : null,

      "DC.title": article.title,
      "DC.creator": authorNames,
      "DC.date": article.publishedAt?.toISOString().slice(0, 10),
      "DC.publisher": publisherName,
      "DC.identifier": article.doi ? `doi:${article.doi}` : canonicalUrl,
      "DC.source": article.journal.name,
      "DC.language": "en",
      "DC.type": "Text.Serial.Journal",
      "DC.subject": keywordNames,
      "DC.description": description,
      "DC.rights": isArticlePaid(article, article.journal)
        ? null
        : "Creative Commons Attribution 4.0 International (CC BY 4.0)",
    }),
  };
}

export default async function PublicArticlePage({
  params,
  searchParams,
}: PageProps) {
  const { slug } = await params;
  const { payment: paymentStatus, message: paymentMessage } =
    (await searchParams) ?? {};

  const article = await getPublishedArticle(slug);

  if (!article) {
    notFound();
  }

  /*
   * Paid articles need a purchase or an active subscription (staff and
   * the author always see them). A super admin can make one free.
   */
  const isPaid = isArticlePaid(article, article.journal);
  const viewer = await getCurrentUser();

  const checkAccess = () =>
    hasArticleReadAccess({
      userId: viewer?.id ?? null,
      journalId: article.journalId,
      articleId: article.id,
      authorUserId: article.submission?.authorId ?? null,
      isPaid,
    });

  let canRead = await checkAccess();

  // Self-heal: a paid purchase that wasn't recorded unlocks on visit.
  if (!canRead && viewer) {
    const { completed } = await autoReconcilePaystackPayments({
      where: {
        userId: viewer.id,
        articlePurchase: { articleId: article.id },
      },
      sinceDays: 30,
      limit: 3,
    });

    if (completed.length > 0) {
      canRead = await checkAccess();
    }
  }

  const verifiedOrcids = await getVerifiedOrcidSet(
    article.authors.map((author) => normalizeOrcid(author.orcid)),
  );

  const correspondingAuthor =
    article.authors.find((author) => author.isCorresponding) ?? null;

  const canonicalUrl = `${siteUrl}/articles/${article.slug}`;

  /*
   * Normalized citation input for lib/citations — built from real
   * ArticleAuthor rows (in sort order) and article/journal fields only.
   * No fallback/fabricated year: an article with no publishedAt yields
   * "n.d." in every format rather than a misleading current-year guess.
   */
  const citationData: ArticleCitationData = {
    title: article.title,
    authors: article.authors.map((author) => ({
      fullName: author.fullName,
    })),
    journal: article.journal.name,
    volume: article.issue?.volume.number ?? null,
    issue: article.issue?.number ?? null,
    year: article.publishedAt?.getFullYear() ?? null,
    startPage: article.startPage,
    endPage: article.endPage,
    doi: article.doi,
    url: canonicalUrl,
    publisher: article.journal.publisher?.name || article.journal.name,
  };

  const publicPdfUrl = getArticlePdfUrl(article);

  const keywordNames = getKeywordNames(article);

  const relatedArticles = await getRelatedArticles(article);

  const breadcrumbs = breadcrumbJsonLd(siteUrl, [
    { name: "Home", path: "/" },
    ...(article.issue?.slug
      ? [
          {
            name: `Volume ${article.issue.volume.number}, Issue ${article.issue.number}`,
            path: `/issues/${article.issue.slug}`,
          },
        ]
      : [{ name: "Archives", path: "/archives" }]),
    { name: article.title, path: `/articles/${article.slug}` },
  ]);

  const jsonLd = {
    "@context": "https://schema.org",

    "@type": "ScholarlyArticle",

    headline: article.title,

    // Google's paywalled-content markup for paid articles.
    isAccessibleForFree: !isPaid,

    ...(isPaid
      ? {
          hasPart: {
            "@type": "WebPageElement",
            isAccessibleForFree: false,
            cssSelector: ".article-paywall",
          },
        }
      : {}),

    name: article.title,

    abstract: cleanAbstractText(article.abstract),

    description: articleMetaDescription(article.abstract, 300),

    inLanguage: "en",

    ...(isPaid ? {} : { license: CC_BY_LICENSE_URL }),

    image: `${siteUrl}/opengraph-image.png`,

    url: canonicalUrl,

    mainEntityOfPage: canonicalUrl,

    datePublished: article.publishedAt?.toISOString(),

    dateModified: article.updatedAt.toISOString(),

    author: article.authors.map((author) => ({
      "@type": "Person",
      name: author.fullName,

      affiliation: author.affiliation
        ? {
            "@type": "Organization",
            name: author.affiliation,
          }
        : undefined,

      identifier: author.orcid || undefined,

      sameAs: author.orcid
        ? `https://orcid.org/${author.orcid.replace("https://orcid.org/", "")}`
        : undefined,
    })),

    publisher: {
      "@type": "Organization",

      name: getPublisherName(article),

      logo: {
        "@type": "ImageObject",

        url: `${siteUrl}/icon.png`,
      },
    },

    // Article -> issue -> volume -> journal, as Google Scholar expects.
    isPartOf: (() => {
      const periodical = {
        "@type": "Periodical",
        name: article.journal.name,
        issn: getIssns(article),
        publisher: { "@type": "Organization", name: getPublisherName(article) },
        url: siteUrl,
      };

      if (!article.issue) return periodical;

      return {
        "@type": "PublicationIssue",
        issueNumber: article.issue.number.toString(),
        datePublished: article.issue.publishedAt?.toISOString(),
        url: article.issue.slug
          ? `${siteUrl}/issues/${article.issue.slug}`
          : undefined,
        isPartOf: {
          "@type": "PublicationVolume",
          volumeNumber: article.issue.volume.number.toString(),
          isPartOf: periodical,
        },
      };
    })(),

    pageStart: article.startPage || undefined,

    pageEnd: article.endPage || undefined,

    sameAs: article.doi ? `https://doi.org/${article.doi}` : undefined,

    identifier: article.doi ? `https://doi.org/${article.doi}` : canonicalUrl,

    keywords: getKeywordNames(article).join(", "),

    associatedMedia: publicPdfUrl && !isPaid
      ? {
          "@type": "MediaObject",

          contentUrl: publicPdfUrl,

          encodingFormat: "application/pdf",
        }
      : undefined,
  };

  return (
    <main className="bg-slate-50">
      {/* React hoists these into <head>, in this order. */}
      {scholarAuthorTags(article).map((author) => (
        <Fragment key={author.key}>
          <meta name="citation_author" content={author.name} />
          {author.institution && (
            <meta name="citation_author_institution" content={author.institution} />
          )}
          {author.orcid && (
            <meta name="citation_author_orcid" content={`https://orcid.org/${author.orcid}`} />
          )}
        </Fragment>
      ))}

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd),
        }}
      />

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(breadcrumbs),
        }}
      />

      <div className="border-b bg-white">
        <div className="mx-auto max-w-7xl px-6 py-4">
          <nav className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
            <Link
              href="/"
              className="font-medium text-slate-600 hover:text-amber-800"
            >
              Journal Home
            </Link>

            <Link
              href="/current-issue"
              className="font-medium text-slate-600 hover:text-amber-800"
            >
              Current Issue
            </Link>

            <Link
              href="/archives"
              className="font-medium text-slate-600 hover:text-amber-800"
            >
              Archives
            </Link>

            <Link
              href="/about"
              className="font-medium text-slate-600 hover:text-amber-800"
            >
              About the Journal
            </Link>

            <Link
              href="/author-guidelines"
              className="font-medium text-slate-600 hover:text-amber-800"
            >
              Author Guidelines
            </Link>
          </nav>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-6 py-10">
        <div className="mb-8">
          <Link
            href="/current-issue"
            className="inline-flex items-center text-sm font-semibold text-amber-800 hover:underline"
          >
            ← Back to Current Issue
          </Link>
        </div>

        <div className="grid items-start gap-10 lg:grid-cols-[280px_minmax(0,1fr)]">
          <ArticleSidebar
            journalName={article.journal.name}
            volume={article.issue?.volume.number}
            issue={article.issue?.number}
            publishedDate={formatDate(article.publishedAt)}
            doi={article.doi}
            issnPrint={article.journal.issnPrint}
            issnOnline={article.journal.issnOnline}
          />

          <article className="min-w-0 space-y-8">
            <header className="overflow-hidden rounded-2xl border bg-white shadow-sm">
              <div className="border-b bg-slate-900 px-7 py-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-200">
                    {article.category?.name || "Research Article"}
                  </p>

                  {article.issue && (
                    <p className="text-sm text-slate-300">
                      Volume {article.issue.volume.number}, Issue{" "}
                      {article.issue.number}
                    </p>
                  )}
                </div>
              </div>

              <div className="px-7 py-8 md:px-10 md:py-10">
                <p className="text-sm font-semibold uppercase tracking-wide text-amber-800">
                  {article.journal.name}
                </p>

                <h1 className="mt-4 max-w-5xl text-3xl font-bold leading-tight tracking-tight text-slate-950 md:text-5xl">
                  {article.title}
                </h1>

                {article.authors.length > 0 ? (
                  <div className="mt-7 flex flex-wrap items-center gap-x-2 gap-y-2">
                    {article.authors.map((author, index) => (
                      <span
                        key={author.id}
                        className="inline-flex items-center"
                      >
                        <a
                          href={`#author-${author.id}`}
                          className="text-lg font-semibold text-amber-900 hover:underline"
                        >
                          {author.fullName}
                        </a>

                        <sup className="ml-1 text-xs font-bold text-slate-500">
                          {index + 1}
                          {author.isCorresponding ? "*" : ""}
                        </sup>

                        {index < article.authors.length - 1 && (
                          <span className="ml-1 text-slate-400">,</span>
                        )}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="mt-7 text-lg text-slate-600">
                    Author information unavailable
                  </p>
                )}

                {correspondingAuthor && (
                  <p className="mt-3 text-sm text-slate-600">
                    <span className="font-bold text-slate-900">*</span>{" "}
                    Corresponding author: {correspondingAuthor.fullName}
                    {correspondingAuthor.email && (
                      <>
                        {" "}
                        (
                        <a
                          href={`mailto:${correspondingAuthor.email}`}
                          className="font-medium text-amber-800 hover:underline"
                        >
                          {correspondingAuthor.email}
                        </a>
                        )
                      </>
                    )}
                  </p>
                )}

                <div className="mt-6 flex flex-wrap gap-x-7 gap-y-3 border-t pt-6 text-sm text-slate-600">
                  <p>
                    <span className="font-semibold text-slate-900">
                      Published:
                    </span>{" "}
                    {formatDate(article.publishedAt)}
                  </p>

                  {article.issue && (
                    <p>
                      <span className="font-semibold text-slate-900">
                        Issue:
                      </span>{" "}
                      Volume {article.issue.volume.number}, Issue{" "}
                      {article.issue.number}
                    </p>
                  )}

                  {article.doi && (
                    <p className="min-w-0 break-all">
                      <span className="font-semibold text-slate-900">DOI:</span>{" "}
                      <a
                        href={`https://doi.org/${article.doi}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium text-amber-800 hover:underline"
                      >
                        {article.doi}
                      </a>
                    </p>
                  )}
                </div>

                <div className="mt-6 border-t pt-6">
                  <p className="mb-3 text-sm font-semibold text-slate-900">
                    Share this article
                  </p>

                  <ShareArticle
                    articleTitle={article.title}
                    articleUrl={canonicalUrl}
                    journalName={article.journal.name}
                    doi={article.doi}
                  />
                </div>

                <ArticleActions
                  doi={article.doi}
                  pdfUrl={canRead ? publicPdfUrl : null}
                />
              </div>
            </header>

            <section className="rounded-xl border bg-white p-6 shadow-sm">
              <h2 className="text-2xl font-semibold">Abstract</h2>

              {isHtmlContent(article.abstract) ? (
                <div
                  className="article-body-content mt-4 break-words text-slate-700"
                  dangerouslySetInnerHTML={{ __html: article.abstract }}
                />
              ) : (
                <div className="mt-4 whitespace-pre-wrap break-words leading-7 text-slate-700">
                  {article.abstract}
                </div>
              )}
            </section>

            {article.authors.length > 0 && (
              <section className="overflow-hidden rounded-2xl border bg-white shadow-sm">
                <div className="border-b bg-slate-50 px-6 py-5 md:px-8">
                  <h2 className="text-2xl font-bold text-slate-950">
                    Author Information
                  </h2>

                  <p className="mt-1 text-sm text-slate-600">
                    Institutional affiliations, countries, and ORCID records of
                    the article authors.
                  </p>
                </div>

                <div className="divide-y divide-slate-200">
                  {article.authors.map((author, index) => {
                    const cleanOrcid = normalizeOrcid(
                      author.orcid,
                    );

                    const isOrcidVerified = Boolean(
                      cleanOrcid &&
                        verifiedOrcids.has(cleanOrcid),
                    );

                    return (
                      <div
                        id={`author-${author.id}`}
                        key={author.id}
                        className="scroll-mt-28 px-6 py-6 md:px-8"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                            <h3 className="text-lg font-bold text-slate-950">
                              {author.fullName}
                            </h3>

                            {index === 0 && (
                              <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900">
                                First Author
                              </span>
                            )}

                            {author.isCorresponding && (
                              <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
                                Corresponding Author
                              </span>
                            )}
                          </div>

                          <div className="mt-3 space-y-2 text-sm leading-6 text-slate-600">
                            {author.affiliation && (
                              <p>
                                <span className="font-semibold text-slate-800">
                                  Affiliation:
                                </span>{" "}
                                {author.affiliation}
                              </p>
                            )}

                            {author.country && (
                              <p>
                                <span className="font-semibold text-slate-800">
                                  Country:
                                </span>{" "}
                                {author.country}
                              </p>
                            )}

                            {author.isCorresponding && author.email && (
                              <p>
                                <span className="font-semibold text-slate-800">
                                  Correspondence:
                                </span>{" "}
                                <a
                                  href={`mailto:${author.email}`}
                                  className="font-medium text-amber-800 hover:underline"
                                >
                                  {author.email}
                                </a>
                              </p>
                            )}

                            {cleanOrcid && (
                              <p>
                                <span className="font-semibold text-slate-800">
                                  ORCID:
                                </span>{" "}
                                <a
                                  href={`https://orcid.org/${cleanOrcid}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="font-medium text-amber-800 hover:underline"
                                >
                                  {cleanOrcid}
                                </a>
                                {isOrcidVerified && (
                                  <span className="ml-2 rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-semibold text-green-800">
                                    Verified
                                  </span>
                                )}
                              </p>
                            )}

                            {!author.affiliation &&
                              !author.country &&
                              !cleanOrcid &&
                              !(author.isCorresponding && author.email) && (
                                <p className="text-slate-500">
                                  No additional author information is available.
                                </p>
                              )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {keywordNames.length > 0 && (
              <section className="rounded-xl border bg-white p-6 shadow-sm">
                <h2 className="text-2xl font-semibold">Keywords</h2>

                <div className="mt-4 flex flex-wrap gap-3">
                  {keywordNames.map((keyword) => (
                    <Link
                      key={keyword}
                      href={`/search?q=${encodeURIComponent(keyword)}`}
                      className="rounded-full bg-amber-50 px-4 py-2 text-sm font-medium text-amber-900 hover:bg-amber-100 hover:underline"
                    >
                      {keyword}
                    </Link>
                  ))}
                </div>
              </section>
            )}

            {!canRead && (
              <ArticlePaywall
                slug={article.slug}
                journalSlug={article.journal.slug}
                isLoggedIn={Boolean(viewer)}
                price={getArticlePrice(article, article.journal)}
                currency={article.journal.currency}
                ngnExchangeRate={article.journal.ngnExchangeRate}
                message={paymentMessage?.slice(0, 300)}
                messageIsError={paymentStatus === "error"}
              />
            )}

            <TopicToolkitCard
              seed={keywordNames.slice(0, 2).join(" and ")}
              variable={keywordNames[0]}
              heading={
                keywordNames.length > 0
                  ? `Researching ${keywordNames.slice(0, 2).join(" and ")}?`
                  : "Researching this subject?"
              }
              body={
                canRead
                  ? "Build your own research topic from these variables. The free topic checker flags weak wording, then writes your objectives, research questions and hypotheses."
                  : "Not ready to buy the full text? Build your own research topic from these variables for free, with objectives, research questions and hypotheses."
              }
            />

            <section
              id="how-to-cite"
              className="scroll-mt-28 rounded-xl border bg-white p-6 shadow-sm"
            >
              <h2 className="text-2xl font-semibold">Cite This Article</h2>

              <p className="mt-2 text-sm text-slate-600">
                Select a citation format.
              </p>

              <div className="mt-5">
                <CiteArticle
                  citationData={citationData}
                  fileBaseName={article.slug}
                />
              </div>
            </section>

            {article.references.length > 0 && (
              <section className="rounded-xl border bg-white p-6 shadow-sm">
                <h2 className="text-2xl font-semibold">References</h2>

                <ol className="mt-5 list-decimal space-y-4 pl-6 text-sm leading-6">
                  {article.references.map((reference) => (
                    <li key={reference.id}>
                      <p className="break-words">{reference.citation}</p>

                      {reference.doi && (
                        <p className="mt-1 break-all text-amber-800">
                          DOI: {reference.doi}
                        </p>
                      )}

                      {reference.url && (
                        <a
                          href={reference.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1 block text-amber-800 hover:underline"
                        >
                          View source
                        </a>
                      )}
                    </li>
                  ))}
                </ol>
              </section>
            )}

            {relatedArticles.length > 0 && (
              <section className="rounded-xl border bg-white p-6 shadow-sm">
                <h2 className="text-2xl font-semibold">Related Articles</h2>

                <ul className="mt-4 divide-y divide-slate-200">
                  {relatedArticles.map((related) => (
                    <li key={related.id} className="py-4">
                      <Link
                        href={`/articles/${related.slug}`}
                        className="font-semibold text-amber-900 hover:underline"
                      >
                        {related.title}
                      </Link>
                      <p className="mt-1 text-sm text-slate-600">
                        {related.authors.map((author) => author.fullName).join(", ")}
                      </p>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section className="rounded-xl border bg-slate-50 p-6">
              <h2 className="text-xl font-semibold">Publication Information</h2>

              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <p>
                  <strong>Journal:</strong> {article.journal.name}
                </p>

                <p>
                  <strong>ISSN:</strong>{" "}
                  {article.journal.issnOnline ||
                    article.journal.issnPrint ||
                    "Not available"}
                </p>

                {article.issue && (
                  <>
                    <p>
                      <strong>Volume:</strong> {article.issue.volume.number}
                    </p>

                    <p>
                      <strong>Issue:</strong> {article.issue.number}
                    </p>
                  </>
                )}

                {article.submission?.submittedAt ? (
                  <p>
                    <strong>Received:</strong>{" "}
                    {formatDate(article.submission.submittedAt)}
                  </p>
                ) : null}

                {article.submission?.decisions[0] ? (
                  <p>
                    <strong>Accepted:</strong>{" "}
                    {formatDate(article.submission.decisions[0].createdAt)}
                  </p>
                ) : null}

                <p>
                  <strong>Published:</strong> {formatDate(article.publishedAt)}
                </p>

                {article.doi && article.doiRecord && (
                  <p>
                    <strong>DOI status:</strong>{" "}
                    {formatDoiStatus(article.doiRecord.status)}
                  </p>
                )}

                {article.category && (
                  <p>
                    <strong>Category:</strong> {article.category.name}
                  </p>
                )}
              </div>
            </section>
          </article>
        </div>
      </div>
    </main>
  );
}

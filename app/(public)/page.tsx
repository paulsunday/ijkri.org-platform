import Image from "next/image";
import Link from "next/link";
import TopicToolkitCard from "@/components/toolkit/TopicToolkitCard";

import ArticleList, { type ArticleListItem } from "@/components/home/ArticleList";
import IssueCover from "@/components/home/IssueCover";
import JournalNavBar from "@/components/home/JournalNavBar";
import JournalTabs from "@/components/home/JournalTabs";
import ShareJournalButton from "@/components/home/ShareJournalButton";
import SidebarWidget from "@/components/home/SidebarWidget";
import NewsletterSignup from "@/components/layout/NewsletterSignup";
import { prisma } from "@/lib/prisma";

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || "https://www.ijkri.org";

const PUBLISHER = "Innovare Academic Publishing";

const DEFAULT_DESCRIPTION =
  "A multidisciplinary, peer-reviewed journal that publishes research, practical insights and innovative ideas with academic and societal relevance.";

const DEFAULT_AIMS =
  "The International Journal of Knowledge, Research and Innovation (IJKRI) welcomes interdisciplinary work in management, social sciences, technology, engineering, education, health-related management, sustainability and applied research. Submissions are assessed for academic quality, relevance, originality, ethical compliance and contribution to knowledge. Every manuscript is evaluated through double-blind peer review by independent experts.";

/** Subject areas, matching the Aims & Scope page. */
const subjectAreas = [
  "Business, Management and Economics",
  "Science, Engineering and Technology",
  "Education and Social Sciences",
  "Health and Life Sciences",
  "Agriculture, Environment and Sustainability",
  "Interdisciplinary and Emerging Research",
];

const manuscriptTypes = [
  "Original Research Articles",
  "Review Articles",
  "Short Communications",
  "Case Studies",
  "Conceptual Papers",
  "Technical Notes",
];

const authorInstructions = [
  "Prepare an original manuscript that has not been published or submitted elsewhere.",
  "Include a clear title, abstract, keywords, introduction, methodology, results, discussion and conclusion where applicable.",
  "Remove identifying information from the manuscript file to support double-blind peer review.",
  "Use consistent in-text citations and provide a complete reference list.",
  "Upload tables, figures and supplementary materials in clear, publication-ready formats.",
  "Confirm that every listed author approved the manuscript before submission.",
];

const reviewSteps = [
  {
    number: "01",
    title: "Initial Screening",
    description:
      "The editorial team checks relevance, completeness, originality and compliance with journal requirements.",
  },
  {
    number: "02",
    title: "Peer Review",
    description:
      "Suitable manuscripts are evaluated by independent reviewers through a double-blind review process.",
  },
  {
    number: "03",
    title: "Editorial Decision",
    description:
      "The editor considers reviewer reports and issues an acceptance, revision or rejection decision.",
  },
  {
    number: "04",
    title: "Production",
    description:
      "Accepted manuscripts proceed through copyediting, typesetting, proofreading and final publication.",
  },
];

const researcherPathways = [
  { title: "Publish", description: "Submit your manuscript for editorial consideration.", href: "/author/submit" },
  { title: "Review", description: "Join the reviewer pool and support peer review.", href: "/reviewer/apply" },
  { title: "Learn", description: "Practical guidance on methods, writing and publishing.", href: "/insights" },
  { title: "Discover", description: "Methodology and academic writing resources.", href: "/resources" },
];

const articleSelect = {
  id: true,
  title: true,
  slug: true,
  publishedAt: true,
  isPaid: true,
  category: { select: { name: true } },
  authors: {
    select: { id: true, fullName: true },
    orderBy: { sortOrder: "asc" as const },
  },
};

const articleOrder = [{ publishedAt: "desc" as const }, { createdAt: "desc" as const }];

function formatDate(value: Date | null | undefined) {
  if (!value) return null;

  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(value);
}

/** Plain-text excerpt from content that may contain HTML or Markdown. */
function excerpt(text: string | null | undefined, maxLength: number) {
  if (!text) return null;

  const plain = text
    .replace(/<[^>]+>/g, " ")
    .replace(/[#*_>`]/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (!plain) return null;
  if (plain.length <= maxLength) return plain;

  const cut = plain.lastIndexOf(" ", maxLength);

  return `${plain.slice(0, cut > 0 ? cut : maxLength).trim()}…`;
}

export default async function PublicHomePage() {
  const journal = await prisma.journal.findFirst({
    where: { isActive: true },
    select: {
      id: true,
      name: true,
      slug: true,
      issnPrint: true,
      issnOnline: true,
      description: true,
      aimsScope: true,
      articlesPaid: true,
      settings: {
        select: {
          cfpEnabled: true,
          cfpTitle: true,
          cfpMessage: true,
          cfpDeadline: true,
          submissionOpen: true,
        },
      },
    },
  });

  const journalFilter = journal ? { journalId: journal.id } : {};

  const [issues, latestArticles, freeArticles, insights, events] =
    await Promise.all([
      prisma.issue.findMany({
        where: { ...journalFilter, isPublished: true },
        select: {
          id: true,
          number: true,
          title: true,
          slug: true,
          coverImage: true,
          publishedAt: true,
          isCurrent: true,
          volume: { select: { number: true, year: true } },
        },
        orderBy: [{ isCurrent: "desc" }, { publishedAt: "desc" }, { createdAt: "desc" }],
        take: 2,
      }),
      prisma.article.findMany({
        where: { ...journalFilter, status: "PUBLISHED" },
        select: articleSelect,
        orderBy: articleOrder,
        take: 8,
      }),
      journal?.articlesPaid === false
        ? Promise.resolve(null)
        : prisma.article.findMany({
            where: { ...journalFilter, status: "PUBLISHED", isPaid: false },
            select: articleSelect,
            orderBy: articleOrder,
            take: 8,
          }),
      prisma.insight.findMany({
        where: { ...journalFilter, isPublished: true },
        select: { id: true, title: true, slug: true },
        orderBy: { publishedAt: "desc" },
        take: 3,
      }),
      prisma.event.findMany({
        where: { ...journalFilter, isPublished: true, startsAt: { gte: new Date() } },
        select: { id: true, title: true, slug: true, startsAt: true },
        orderBy: { startsAt: "asc" },
        take: 2,
      }),
    ]);

  const [currentIssue, previousIssue] = issues;

  const currentIssueArticles = currentIssue
    ? await prisma.article.findMany({
        where: { status: "PUBLISHED", issueId: currentIssue.id },
        select: articleSelect,
        orderBy: articleOrder,
        take: 8,
      })
    : [];

  // When the journal-wide paywall is off, every article is free to read.
  const allFree = journal?.articlesPaid === false;

  type ArticleRow = (typeof latestArticles)[number];

  const toListItem = (article: ArticleRow): ArticleListItem => ({
    id: article.id,
    title: article.title,
    slug: article.slug,
    publishedAt: article.publishedAt,
    isFree: allFree || !article.isPaid,
    categoryName: article.category?.name ?? null,
    authors: article.authors,
  });

  const journalName = journal?.name ?? "International Journal of Knowledge, Research and Innovation";
  const description = excerpt(journal?.description, 260) ?? DEFAULT_DESCRIPTION;
  const aimsExcerpt = excerpt(journal?.aimsScope, 700) ?? DEFAULT_AIMS;
  const issnParts = [
    journal?.issnOnline ? `Online ISSN ${journal.issnOnline}` : null,
    journal?.issnPrint ? `Print ISSN ${journal.issnPrint}` : null,
  ].filter(Boolean);

  const settings = journal?.settings;
  const submissionOpen = settings?.submissionOpen ?? true;
  const cfpDeadline = formatDate(settings?.cfpDeadline);

  const journalFacts = [
    { label: "Publisher", value: PUBLISHER },
    { label: "Review model", value: "Double-blind peer review" },
    { label: "Access model", value: allFree ? "Free to read" : "Subscription or pay-per-article" },
    ...(issnParts.length > 0 ? [{ label: "ISSN", value: issnParts.join(" · ") }] : []),
    ...(currentIssue
      ? [
          {
            label: "Current issue",
            value: `Volume ${currentIssue.volume.number}, Issue ${currentIssue.number}${
              currentIssue.publishedAt ? ` (${formatDate(currentIssue.publishedAt)})` : ""
            }`,
          },
        ]
      : []),
  ];

  const issueCards = [
    currentIssue && { heading: "Current issue", issue: currentIssue },
    previousIssue && { heading: "Previous issue", issue: previousIssue },
  ].filter((card): card is { heading: string; issue: NonNullable<typeof currentIssue> } => Boolean(card));

  return (
    <div className="bg-white text-slate-950">
      <JournalNavBar journalSlug={journal?.slug ?? null} />

      {/* Journal masthead */}
      <section className="border-b border-slate-200 bg-slate-100">
        <div className="mx-auto grid max-w-7xl gap-6 px-6 py-8 sm:grid-cols-[150px_1fr] lg:grid-cols-[150px_1fr_160px] lg:py-10">
          <div className="mx-auto w-32 sm:mx-0 sm:w-full">
            <Link href={currentIssue?.slug ? `/issues/${currentIssue.slug}` : "/current-issue"}>
              <IssueCover
                coverImage={currentIssue?.coverImage}
                volume={currentIssue?.volume.number}
                issue={currentIssue?.number}
                year={currentIssue?.volume.year}
                priority
              />
            </Link>
          </div>

          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-amber-700">
              Knowledge {"•"} Research {"•"} Innovation
            </p>

            <h1 className="mt-2 text-3xl font-bold leading-tight sm:text-4xl">{journalName}</h1>

            <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium text-slate-700">
              <li className="flex items-center gap-1.5">
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-amber-500" />
                Published by {PUBLISHER}
              </li>
              <li className="flex items-center gap-1.5">
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-amber-500" />
                Double-blind peer review
              </li>
              <li className="flex items-center gap-1.5">
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-amber-500" />
                {allFree ? "Free to read" : "Subscription or pay-per-article"}
              </li>
              {issnParts.length > 0 && (
                <li className="flex items-center gap-1.5">
                  <span aria-hidden="true" className="h-2 w-2 rounded-full bg-amber-500" />
                  {issnParts.join(" · ")}
                </li>
              )}
            </ul>

            <p className="mt-4 max-w-3xl leading-7 text-slate-700">{description}</p>
          </div>

          <div className="flex flex-col gap-3 sm:col-span-2 sm:flex-row lg:col-span-1 lg:flex-col">
            <Link
              href="/author/submit"
              className="inline-flex items-center justify-center rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-amber-400"
            >
              Submit Manuscript
            </Link>
            <Link
              href="/toolkit"
              className="inline-flex items-center justify-center rounded-lg border-2 border-amber-500 bg-white px-4 py-1.5 text-sm font-bold text-amber-900 transition hover:bg-amber-50"
            >
              Check your topic (free)
            </Link>
            <ShareJournalButton title={journalName} url={siteUrl} />
          </div>
        </div>
      </section>

      <div className="mx-auto grid max-w-7xl gap-8 px-6 py-10 lg:grid-cols-[minmax(0,1fr)_320px]">
        {/* Main column */}
        <div className="min-w-0 space-y-12">
          {/* Ready to submit */}
          <div className="flex flex-col gap-4 rounded-xl border border-amber-200 bg-amber-50 px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-slate-800">
              <span className="font-bold">Ready to submit?</span>{" "}
              {submissionOpen
                ? "Start a new submission or continue one in progress."
                : "Submissions are currently paused. Check the call for papers for the next window."}
            </p>
            <div className="flex shrink-0 flex-wrap gap-3">
              <Link
                href="/author/submit"
                className="rounded-lg bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
              >
                Start a submission
              </Link>
              <Link
                href="/author/dashboard"
                className="rounded-lg border border-slate-950 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-white"
              >
                My submissions
              </Link>
            </div>
          </div>

          {/* Topic Workbench */}
          <TopicToolkitCard
            heading="Will your project topic pass?"
            body="Type your working topic and the free checker flags a missing variable, vague phrasing and unmeasurable constructs, then writes your specific objectives, research questions and hypotheses. No topic yet? Build one from your variables."
          />

          {/* Journal overview */}
          <section aria-labelledby="overview-heading">
            <h2 id="overview-heading" className="mb-4 text-2xl font-bold">
              Journal overview
            </h2>

            <JournalTabs
              ariaLabel="Journal overview"
              tabs={[
                {
                  id: "aims",
                  label: "Aims and scope",
                  content: (
                    <div className="p-6">
                      <p className="leading-7 text-slate-700">{aimsExcerpt}</p>
                      <Link
                        href="/aims-scope"
                        className="mt-5 inline-block font-semibold text-amber-800 hover:underline"
                      >
                        Read full aims and scope {"›"}
                      </Link>
                    </div>
                  ),
                },
                {
                  id: "information",
                  label: "Journal information",
                  content: (
                    <div className="p-6">
                      <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
                        {journalFacts.map((fact) => (
                          <div key={fact.label} className="border-l-4 border-amber-500 pl-3">
                            <dt className="text-xs font-bold uppercase tracking-wider text-slate-500">
                              {fact.label}
                            </dt>
                            <dd className="mt-0.5 font-semibold text-slate-900">{fact.value}</dd>
                          </div>
                        ))}
                      </dl>

                      <h3 className="mt-6 text-sm font-bold uppercase tracking-wider text-slate-500">
                        Manuscript types
                      </h3>
                      <ul className="mt-2 flex flex-wrap gap-2">
                        {manuscriptTypes.map((type) => (
                          <li
                            key={type}
                            className="rounded-full border border-slate-300 px-3 py-1 text-sm text-slate-700"
                          >
                            {type}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ),
                },
                {
                  id: "instructions",
                  label: "Instructions for authors",
                  content: (
                    <div className="p-6">
                      <ol className="space-y-3">
                        {authorInstructions.map((instruction, index) => (
                          <li key={instruction} className="flex gap-3 leading-7 text-slate-700">
                            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-950 text-xs font-bold text-amber-400">
                              {index + 1}
                            </span>
                            {instruction}
                          </li>
                        ))}
                      </ol>
                      <Link
                        href="/author-guidelines"
                        className="mt-5 inline-block font-semibold text-amber-800 hover:underline"
                      >
                        Read the full author guidelines {"›"}
                      </Link>
                    </div>
                  ),
                },
              ]}
            />
          </section>

          {/* Subject areas */}
          <section aria-labelledby="subjects-heading">
            <h2 id="subjects-heading" className="mb-4 text-2xl font-bold">
              IJKRI subject areas
            </h2>
            <ul className="grid gap-3 sm:grid-cols-2">
              {subjectAreas.map((area) => (
                <li key={area}>
                  <Link
                    href="/aims-scope"
                    className="flex h-full items-center justify-center rounded-lg border border-slate-200 bg-slate-50 px-4 py-4 text-center font-semibold text-slate-900 transition hover:border-amber-500 hover:bg-amber-50 hover:text-amber-900"
                  >
                    {area} <span aria-hidden="true" className="ml-1 text-amber-600">{"›"}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          {/* Explore articles */}
          <section aria-labelledby="articles-heading">
            <h2 id="articles-heading" className="mb-4 text-2xl font-bold">
              Explore articles
            </h2>

            <JournalTabs
              ariaLabel="Explore articles"
              moreLink={{ label: "Search all articles", href: "/search" }}
              tabs={[
                {
                  id: "latest",
                  label: "Latest",
                  content: (
                    <ArticleList
                      articles={latestArticles.map(toListItem)}
                      emptyMessage="New articles will appear here once published."
                    />
                  ),
                },
                ...(currentIssue
                  ? [
                      {
                        id: "current",
                        label: "Current issue",
                        content: (
                          <ArticleList
                            articles={currentIssueArticles.map(toListItem)}
                            emptyMessage="Articles for the current issue will appear here once published."
                          />
                        ),
                      },
                    ]
                  : []),
                ...(freeArticles && freeArticles.length > 0
                  ? [
                      {
                        id: "free",
                        label: "Free to read",
                        content: (
                          <ArticleList
                            articles={freeArticles.map(toListItem)}
                            emptyMessage="No free articles at the moment."
                          />
                        ),
                      },
                    ]
                  : []),
              ]}
            />
          </section>

          {/* Latest issues */}
          {issueCards.length > 0 && (
            <section aria-labelledby="issues-heading">
              <h2 id="issues-heading" className="mb-4 text-2xl font-bold">
                Latest issues
              </h2>

              <JournalTabs
                ariaLabel="Latest issues"
                moreLink={{ label: "Browse all issues", href: "/archives" }}
                tabs={[
                  {
                    id: "recent",
                    label: "Recent issues",
                    content: (
                      <div className="grid gap-6 p-6 sm:grid-cols-2">
                        {issueCards.map(({ heading, issue }) => {
                          const href = issue.slug ? `/issues/${issue.slug}` : "/archives";

                          return (
                            <div key={issue.id}>
                              <h3 className="text-lg font-bold">{heading}</h3>
                              <div className="mt-3 grid grid-cols-[110px_1fr] gap-4">
                                <Link href={href}>
                                  <IssueCover
                                    coverImage={issue.coverImage}
                                    volume={issue.volume.number}
                                    issue={issue.number}
                                  />
                                </Link>
                                <div>
                                  <Link
                                    href={href}
                                    className="font-semibold text-slate-950 hover:text-amber-800 hover:underline"
                                  >
                                    Volume {issue.volume.number}, Issue {issue.number}, {issue.volume.year}{" "}
                                    {"›"}
                                  </Link>
                                  {issue.title && <p className="mt-1 text-sm text-slate-700">{issue.title}</p>}
                                  {issue.publishedAt && (
                                    <p className="mt-2 text-sm text-slate-500">
                                      Published {formatDate(issue.publishedAt)}
                                    </p>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ),
                  },
                ]}
              />
            </section>
          )}

          {/* Editorial process */}
          <section aria-labelledby="process-heading">
            <h2 id="process-heading" className="mb-4 text-2xl font-bold">
              How IJKRI reviews manuscripts
            </h2>
            <ol className="grid gap-4 sm:grid-cols-2">
              {reviewSteps.map((step) => (
                <li key={step.number} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                  <p className="text-sm font-bold text-amber-700">{step.number}</p>
                  <h3 className="mt-1 font-bold">{step.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600">{step.description}</p>
                </li>
              ))}
            </ol>
            <Link
              href="/peer-review"
              className="mt-4 inline-block font-semibold text-amber-800 hover:underline"
            >
              Read the peer review policy {"›"}
            </Link>
          </section>
        </div>

        {/* Sidebar */}
        <aside aria-label="Journal updates" className="space-y-6">
          <SidebarWidget
            title="Call for papers"
            footer={
              <Link href="/call-for-papers" className="text-amber-800 hover:underline">
                View call for papers {"›"}
              </Link>
            }
          >
            <div className="px-4 py-4">
              {settings?.cfpEnabled && settings.cfpTitle ? (
                <>
                  <p className="font-semibold text-slate-900">{settings.cfpTitle}</p>
                  {settings.cfpMessage && (
                    <p className="mt-1 line-clamp-3 text-sm text-slate-600">{excerpt(settings.cfpMessage, 180)}</p>
                  )}
                  {cfpDeadline && (
                    <p className="mt-2 text-sm font-semibold text-amber-800">Deadline: {cfpDeadline}</p>
                  )}
                </>
              ) : (
                <p className="text-sm text-slate-700">
                  IJKRI accepts submissions on a rolling basis across all subject areas.
                </p>
              )}
            </div>
          </SidebarWidget>

          {(insights.length > 0 || events.length > 0) && (
            <SidebarWidget
              title="Journal news & events"
              footer={
                <Link href="/insights" className="text-amber-800 hover:underline">
                  More research insights {"›"}
                </Link>
              }
            >
              {events.map((event) => (
                <Link
                  key={event.id}
                  href={`/events/${event.slug}`}
                  className="block px-4 py-3 text-sm hover:bg-amber-50"
                >
                  <span className="block text-xs font-bold uppercase tracking-wider text-amber-700">
                    Event · {formatDate(event.startsAt)}
                  </span>
                  <span className="font-semibold text-slate-900">{event.title}</span>
                </Link>
              ))}
              {insights.map((insight) => (
                <Link
                  key={insight.id}
                  href={`/insights/${insight.slug}`}
                  className="block px-4 py-3 text-sm font-semibold text-slate-900 hover:bg-amber-50"
                >
                  {insight.title}
                </Link>
              ))}
            </SidebarWidget>
          )}

          <div id="journal-alerts" className="scroll-mt-40">
            <SidebarWidget title="Follow this journal">
              <div className="px-4 py-4">
                <p className="text-sm text-slate-700">
                  Get publication alerts, calls for papers and publishing guidance by email.
                </p>
                <div className="mt-3">
                  <NewsletterSignup variant="inline" />
                </div>
              </div>
              <Link
                href="/rss"
                className="flex items-center gap-2 px-4 py-3 text-sm font-semibold text-slate-900 hover:bg-amber-50"
              >
                <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4 fill-amber-600">
                  <path d="M3 3a14 14 0 0 1 14 14h-2.5A11.5 11.5 0 0 0 3 5.5V3Zm0 5a9 9 0 0 1 9 9H9.5A6.5 6.5 0 0 0 3 10.5V8Zm1.75 5.5a1.75 1.75 0 1 1 0 3.5 1.75 1.75 0 0 1 0-3.5Z" />
                </svg>
                RSS feed
              </Link>
            </SidebarWidget>
          </div>

          <SidebarWidget title="For researchers">
            {researcherPathways.map((pathway) => (
              <Link key={pathway.title} href={pathway.href} className="block px-4 py-3 hover:bg-amber-50">
                <span className="font-semibold text-slate-900">{pathway.title}</span>
                <span className="block text-sm text-slate-600">{pathway.description}</span>
              </Link>
            ))}
          </SidebarWidget>

          <Link
            href="/reviewer/apply"
            className="block overflow-hidden rounded-xl bg-slate-950 p-5 text-white shadow-sm transition hover:bg-slate-900"
          >
            <Image src="/logo.png" alt="" width={40} height={40} className="h-10 w-10 rounded bg-white p-0.5" />
            <p className="mt-3 text-lg font-bold">Become an IJKRI reviewer</p>
            <p className="mt-1 text-sm text-slate-300">
              Support double-blind peer review in your field and join the reviewer community.
            </p>
            <p className="mt-3 text-sm font-semibold text-amber-400">Apply to review {"›"}</p>
          </Link>
        </aside>
      </div>
    </div>
  );
}

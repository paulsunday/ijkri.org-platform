import Link from "next/link";

import { prisma } from "@/lib/prisma";
import { pageMetadata, SITE_URL } from "@/lib/seo/page-metadata";

import { CopyFeedUrl } from "./CopyFeedUrl";

export const revalidate = 3600;

export const metadata = pageMetadata({
  title: "RSS Feed",
  description:
    "Follow new IJKRI articles in Feedly, Inoreader or any feed reader with the journal's RSS feed.",
  path: "/rss",
});

const FEED_URL = `${SITE_URL}/feed.xml`;

const readers = [
  {
    name: "Feedly",
    href: `https://feedly.com/i/subscription/feed/${encodeURIComponent(FEED_URL)}`,
  },
  {
    name: "Inoreader",
    href: `https://www.inoreader.com/?add_feed=${encodeURIComponent(FEED_URL)}`,
  },
];

function formatDate(value: Date | null) {
  return value
    ? new Intl.DateTimeFormat("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(value)
    : null;
}

/**
 * Human page for the RSS feed: what it is, how to subscribe, and a
 * preview of what it contains. Feed readers use /feed.xml directly.
 */
export default async function RssPage() {
  const latest = await prisma.article.findMany({
    where: { status: "PUBLISHED" },
    select: { id: true, title: true, slug: true, publishedAt: true },
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
    take: 5,
  });

  return (
    <main className="bg-slate-50">
      <section className="border-b bg-slate-950 text-white">
        <div className="mx-auto max-w-4xl px-6 py-12">
          <p className="text-sm font-bold uppercase tracking-[0.2em] text-amber-400">
            Follow IJKRI
          </p>
          <h1 className="mt-3 text-4xl font-bold">RSS feed</h1>
          <p className="mt-4 max-w-2xl text-lg leading-8 text-slate-300">
            Get every new IJKRI article delivered to your feed reader the moment it
            is published — no account or email needed.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-4xl space-y-8 px-6 py-12">
        <section className="rounded-2xl border bg-white p-7 shadow-sm">
          <h2 className="text-2xl font-bold">Subscribe in one click</h2>
          <div className="mt-5 flex flex-wrap gap-3">
            {readers.map((reader) => (
              <a
                key={reader.name}
                href={reader.href}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg bg-amber-500 px-5 py-3 font-semibold text-slate-950 hover:bg-amber-400"
              >
                Follow in {reader.name}
              </a>
            ))}
          </div>

          <h3 className="mt-8 font-semibold">Or copy the feed address</h3>
          <p className="mt-1 text-sm text-slate-600">
            Paste it into any feed reader, or into a reference or library tool that
            accepts RSS.
          </p>
          <div className="mt-3">
            <CopyFeedUrl url={FEED_URL} />
          </div>
        </section>

        <section className="rounded-2xl border bg-white p-7 shadow-sm">
          <h2 className="text-2xl font-bold">What is RSS?</h2>
          <p className="mt-3 leading-7 text-slate-700">
            RSS is a free, standard way to follow websites. A feed reader checks the
            IJKRI feed for you and shows each new article with its title, authors,
            publication date, abstract and a link to read it — alongside the other
            journals and sites you follow. You can unsubscribe at any time from your
            reader.
          </p>
          <p className="mt-3 leading-7 text-slate-700">
            Prefer email?{" "}
            <Link href="/#journal-alerts" className="font-semibold text-amber-800 hover:underline">
              Sign up for publication alerts
            </Link>{" "}
            instead.
          </p>
        </section>

        {latest.length > 0 && (
          <section className="rounded-2xl border bg-white p-7 shadow-sm">
            <h2 className="text-2xl font-bold">Recently in the feed</h2>
            <ul className="mt-4 divide-y divide-slate-200">
              {latest.map((article) => (
                <li key={article.id} className="py-4">
                  <Link
                    href={`/articles/${article.slug}`}
                    className="font-semibold text-slate-950 hover:text-amber-800 hover:underline"
                  >
                    {article.title}
                  </Link>
                  {article.publishedAt && (
                    <p className="mt-1 text-sm text-slate-500">
                      {formatDate(article.publishedAt)}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </main>
  );
}

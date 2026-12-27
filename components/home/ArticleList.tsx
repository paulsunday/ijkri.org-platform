import Link from "next/link";

export type ArticleListItem = {
  id: string;
  title: string;
  slug: string;
  publishedAt: Date | null;
  isFree: boolean;
  categoryName: string | null;
  authors: { id: string; fullName: string }[];
};

type ArticleListProps = {
  articles: ArticleListItem[];
  emptyMessage: string;
};

function formatDate(value: Date | null) {
  if (!value) return null;

  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(value);
}

function formatAuthors(authors: ArticleListItem["authors"]) {
  if (authors.length === 0) return "Author information unavailable";
  if (authors.length === 1) return authors[0].fullName;
  if (authors.length === 2) return `${authors[0].fullName} and ${authors[1].fullName}`;

  return `${authors[0].fullName} et al.`;
}

export default function ArticleList({ articles, emptyMessage }: ArticleListProps) {
  if (articles.length === 0) {
    return <p className="px-6 py-10 text-center text-slate-600">{emptyMessage}</p>;
  }

  return (
    <ul className="divide-y divide-slate-200">
      {articles.map((article) => {
        const published = formatDate(article.publishedAt);

        return (
          <li key={article.id} className="relative px-6 py-5 transition hover:bg-slate-50">
            {article.isFree && (
              <span className="absolute right-6 top-5 rounded border border-slate-300 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                Free to read
              </span>
            )}

            <h3 className="pr-24 text-lg font-bold leading-7 text-slate-950">
              <Link
                href={`/articles/${article.slug}`}
                className="transition hover:text-amber-700 hover:underline focus-visible:outline-2 focus-visible:outline-amber-500"
              >
                {article.title} <span aria-hidden="true">{"›"}</span>
              </Link>
            </h3>

            <p className="mt-1.5 text-sm text-slate-700">{formatAuthors(article.authors)}</p>

            <p className="mt-1.5 text-xs font-medium text-slate-500">
              {article.categoryName ?? "Research Article"}
              {published && (
                <>
                  {" "}
                  <span aria-hidden="true">|</span> Published online: {published}
                </>
              )}
            </p>
          </li>
        );
      })}
    </ul>
  );
}

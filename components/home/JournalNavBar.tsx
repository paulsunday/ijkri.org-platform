import Link from "next/link";

type NavGroup = {
  label: string;
  items: { label: string; href: string }[];
};

function buildNavGroups(journalSlug: string | null): NavGroup[] {
  return [
  {
    label: "Submit a manuscript",
    items: [
      { label: "Submit Manuscript", href: "/author/submit" },
      { label: "Author Guidelines", href: "/author-guidelines" },
      { label: "Call for Papers", href: "/call-for-papers" },
      { label: "Peer Review Process", href: "/peer-review" },
      { label: "Publication Ethics", href: "/publication-ethics" },
    ],
  },
  {
    label: "About this journal",
    items: [
      { label: "About IJKRI", href: "/about" },
      { label: "Aims & Scope", href: "/aims-scope" },
      { label: "Editorial Board", href: "/editorial-board" },
      { label: "Why Publish With IJKRI", href: "/why-ijkri" },
      { label: "FAQ", href: "/faq" },
      { label: "Contact", href: "/contact" },
    ],
  },
  {
    label: "Browse articles & issues",
    items: [
      { label: "Current Issue", href: "/current-issue" },
      { label: "Archives", href: "/archives" },
      { label: "Search Articles", href: "/search" },
      ...(journalSlug ? [{ label: "Subscribe", href: `/subscribe/${journalSlug}` }] : []),
    ],
  },
  {
    label: "Follow this journal",
    items: [
      { label: "Publication alerts", href: "#journal-alerts" },
      { label: "RSS feed", href: "/feed.xml" },
      { label: "Researcher Community", href: "/community" },
      { label: "Events", href: "/events" },
    ],
  },
  ];
}

/**
 * Journal-level navigation band: breadcrumb, four grouped menus and
 * an in-journal search. Uses <details> so menus work without JavaScript.
 */
export default function JournalNavBar({ journalSlug }: { journalSlug: string | null }) {
  const navGroups = buildNavGroups(journalSlug);

  return (
    <div className="relative z-40 border-b-4 lg:sticky lg:top-0 border-amber-500 bg-slate-950 text-white shadow-md">
      <div className="mx-auto max-w-7xl px-6">
        <nav aria-label="Breadcrumb" className="pt-2 text-xs text-slate-300">
          <ol className="flex flex-wrap items-center gap-1.5">
            <li>
              <Link href="/" className="hover:text-white">
                Home
              </Link>
            </li>
            <li aria-hidden="true">{"▸"}</li>
            <li>
              <Link href="/about" className="hover:text-white">
                Innovare Academic Publishing
              </Link>
            </li>
            <li aria-hidden="true">{"▸"}</li>
            <li aria-current="page" className="font-semibold text-white">
              IJKRI
            </li>
          </ol>
        </nav>

        <div className="flex flex-col gap-2 py-2 lg:flex-row lg:items-center lg:gap-6">
          <nav aria-label="Journal" className="-mx-2 flex flex-wrap">
            {navGroups.map((group) => (
              <details key={group.label} name="journal-nav" className="group relative shrink-0">
                <summary className="flex cursor-pointer list-none items-center gap-1 rounded-md px-2 py-2 text-sm font-semibold hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-amber-500 [&::-webkit-details-marker]:hidden">
                  {group.label}
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 20 20"
                    className="h-4 w-4 fill-current text-amber-400 transition group-open:rotate-180"
                  >
                    <path d="M5.3 7.3a1 1 0 0 1 1.4 0L10 10.6l3.3-3.3a1 1 0 1 1 1.4 1.4l-4 4a1 1 0 0 1-1.4 0l-4-4a1 1 0 0 1 0-1.4Z" />
                  </svg>
                </summary>

                <ul className="absolute left-0 top-full z-50 mt-1 w-60 max-w-[calc(100vw-3rem)] overflow-hidden rounded-lg border border-slate-200 bg-white py-1 text-slate-900 shadow-xl">
                  {group.items.map((item) => (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        className="block px-4 py-2 text-sm hover:bg-amber-50 hover:text-amber-800"
                      >
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </details>
            ))}
          </nav>

          <form action="/search" role="search" className="flex flex-1 lg:max-w-md lg:ml-auto">
            <label htmlFor="journal-search" className="sr-only">
              Search IJKRI articles
            </label>
            <input
              id="journal-search"
              name="q"
              type="search"
              placeholder="Search titles, authors, keywords, DOI"
              className="min-w-0 flex-1 rounded-l-md border-0 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 focus:outline-2 focus:outline-amber-500"
            />
            <button
              type="submit"
              className="rounded-r-md bg-amber-500 px-4 text-sm font-semibold text-slate-950 hover:bg-amber-400"
            >
              Search
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

import Image from "next/image";
import Link from "next/link";

import { getCurrentUser } from "@/lib/auth/current-user";
import { getDashboardPath } from "@/lib/auth/dashboard-path";
import { isSuperAdmin } from "@/lib/auth/permissions";
import AdminQuickNav from "@/components/layout/AdminQuickNav";
import MobileNav from "@/components/layout/MobileNav";
import NotificationBell from "@/components/layout/NotificationBell";

const navigation = [
  {
    label: "Home",
    href: "/",
  },
  {
    label: "About",
    href: "/about",
  },
  {
    label: "Aims & Scope",
    href: "/aims-scope",
  },
  {
    label: "Editorial Board",
    href: "/editorial-board",
  },
  {
    label: "Current Issue",
    href: "/current-issue",
  },
  {
    label: "Archives",
    href: "/archives",
  },
  {
    label: "Author Guidelines",
    href: "/author-guidelines",
  },
  {
    label: "Research Resources",
    href: "/resources",
  },
  {
    label: "Topic Checker",
    href: "/toolkit",
  },
  {
    label: "Events",
    href: "/events",
  },
  {
    label: "Careers",
    href: "/careers",
  },
  {
    label: "Contact",
    href: "/contact",
  },
];

export default async function Header() {
  const user = await getCurrentUser();

  const dashboardPath = user
    ? getDashboardPath(user.roles) ?? "/account"
    : null;

  return (
    <header className="relative z-50 border-b border-slate-200 bg-white">
      <div className="bg-slate-950 text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-6 py-2 text-xs sm:text-sm">
          <p className="font-medium">
            Innovare Academic Publishing
          </p>

          <div className="flex flex-wrap items-center gap-4">
            <Link
              href="/call-for-papers"
              className="text-amber-300 transition hover:text-amber-200"
            >
              Call for Papers
            </Link>

            <Link
              href="/peer-review"
              className="text-slate-200 transition hover:text-white"
            >
              Peer Review
            </Link>

            <Link
              href="/publication-ethics"
              className="text-slate-200 transition hover:text-white"
            >
              Publication Ethics
            </Link>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-6">
        <div className="flex min-h-24 flex-wrap items-center justify-between gap-5 py-4">
          <Link
            href="/"
            className="flex min-w-0 items-center gap-4"
          >
            <Image
              src="/logo.png"
              alt="International Journal of Knowledge, Research and Innovation logo"
              width={90}
              height={90}
              priority
              className="h-16 w-16 rounded-lg object-contain sm:h-20 sm:w-20"
            />

            <div className="min-w-0">
              <p className="text-2xl font-bold tracking-tight text-slate-950">
                IJKRI
              </p>

              <p className="hidden max-w-md text-sm leading-5 text-slate-600 sm:block">
                International Journal of Knowledge, Research and Innovation
              </p>

              <p className="mt-1 hidden text-xs font-semibold uppercase tracking-[0.18em] text-amber-700 lg:block">
                Knowledge · Research · Innovation
              </p>
            </div>
          </Link>

          <form
            action="/search"
            role="search"
            className="order-last flex w-full lg:order-none lg:w-auto lg:max-w-sm lg:flex-1"
          >
            <label htmlFor="site-search" className="sr-only">
              Search IJKRI articles
            </label>
            <input
              id="site-search"
              name="q"
              type="search"
              placeholder="Search articles, authors, keywords, DOI"
              className="min-w-0 flex-1 rounded-l-lg border border-r-0 border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
            />
            <button
              type="submit"
              className="rounded-r-lg bg-slate-950 px-4 text-sm font-semibold text-white transition hover:bg-slate-800"
            >
              Search
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-3">
            {user && isSuperAdmin(user) && <AdminQuickNav />}

            {user && <NotificationBell />}

            {user ? (
              <>
                <Link
                  href="/account"
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-800 transition hover:border-slate-950 hover:bg-slate-50"
                >
                  My Account
                </Link>

                <Link
                  href={dashboardPath ?? "/account"}
                  className="rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800"
                >
                  Dashboard
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-800 transition hover:border-slate-950 hover:bg-slate-50"
                >
                  Login
                </Link>

                <Link
                  href="/register"
                  className="rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800"
                >
                  Register
                </Link>
              </>
            )}

            <Link
              href="/toolkit"
              className="rounded-lg border-2 border-amber-500 bg-amber-50 px-4 py-1.5 text-sm font-bold text-amber-900 transition hover:bg-amber-100"
            >
              Check your topic (free)
            </Link>

            <Link
              href="/author/submit"
              className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-amber-400"
            >
              Submit Manuscript
            </Link>
          </div>
        </div>
      </div>

      <div className="border-t border-slate-200 bg-slate-50">
        <MobileNav navigation={navigation} />
      </div>
    </header>
  );
}

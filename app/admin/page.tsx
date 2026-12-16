import Link from "next/link";
import { requireAnyRole } from "@/lib/auth/permissions";
import { ADMIN_ROLES } from "@/lib/auth/role-groups";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  await requireAnyRole(ADMIN_ROLES);

  const [journals, submissions, publishedArticles, reviewAssignments] =
    await Promise.all([
      prisma.journal.count(),
      prisma.submission.count(),
      prisma.article.count({ where: { status: "PUBLISHED" } }),
      prisma.reviewAssignment.count(),
    ]);

  const stats: [number, string, string][] = [
    [journals, "Journals", "/admin/journals"],
    [submissions, "Submissions", "/admin/submissions"],
    [publishedArticles, "Published Articles", "/admin/articles"],
    [reviewAssignments, "Review Assignments", "/admin/reviews"],
  ];

  return (
    <main className="mx-auto max-w-7xl px-6 py-12">
      <div>
        <p className="text-sm font-semibold uppercase tracking-wide text-emerald-700">
          Publisher Dashboard
        </p>
        <h1 className="mt-2 text-4xl font-bold text-slate-950">
          Innovare Academic Publishing
        </h1>
        <p className="mt-4 max-w-3xl text-slate-600">
          Manage journals, editorial boards, users, volumes, issues,
          submissions, reviews, DOI records, and publishing workflows from one
          place.
        </p>
      </div>

      <section className="mt-10 grid gap-6 md:grid-cols-4">
        {stats.map(([value, label, href]) => (
          <Link
            key={label}
            href={href}
            className="rounded-xl border bg-white p-6 shadow-sm hover:bg-slate-50"
          >
            <p className="text-3xl font-bold text-slate-950">
              {value.toLocaleString("en-GB")}
            </p>
            <p className="mt-2 text-sm text-slate-600">{label}</p>
          </Link>
        ))}
      </section>

      <section className="mt-10 grid gap-6 md:grid-cols-3">
        <Link
          href="/admin/journals"
          className="rounded-xl border bg-white p-6 shadow-sm hover:bg-slate-50"
        >
          <h2 className="text-xl font-bold">Manage Journals</h2>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            Create and manage journals under Innovare Academic Publishing.
          </p>
        </Link>

        <Link
          href="/admin/submissions"
          className="rounded-xl border bg-white p-6 shadow-sm hover:bg-slate-50"
        >
          <h2 className="text-xl font-bold">Submissions</h2>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            Review incoming manuscripts and monitor editorial workflow.
          </p>
        </Link>

        <Link
          href="/admin/users"
          className="rounded-xl border bg-white p-6 shadow-sm hover:bg-slate-50"
        >
          <h2 className="text-xl font-bold">Users & Roles</h2>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            Manage authors, reviewers, editors, administrators, and access
            permissions.
          </p>
        </Link>
      </section>
    </main>
  );
}

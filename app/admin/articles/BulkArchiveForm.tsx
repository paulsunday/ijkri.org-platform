"use client";

import { useActionState, useState } from "react";

import { archiveArticles } from "./actions";
import { IDLE_FORM_ACTION_STATE } from "@/lib/forms/run-form-action";

type ArchivableArticle = {
  id: string;
  title: string;
  authorNames: string;
  issueLabel: string;
  status: string;
};

/**
 * Takes several articles off the public site at once. It archives rather
 * than deletes, so submissions, reviews, authors and PDFs stay on record.
 */
export function BulkArchiveForm({
  articles,
}: {
  articles: ArchivableArticle[];
}) {
  const [search, setSearch] = useState("");
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [confirming, setConfirming] = useState(false);
  const [state, formAction, pending] = useActionState(
    archiveArticles,
    IDLE_FORM_ACTION_STATE,
  );

  const query = search.trim().toLowerCase();
  const visible = articles.filter((article) =>
    [article.title, article.authorNames, article.issueLabel, article.status]
      .join(" ")
      .toLowerCase()
      .includes(query),
  );
  // Articles leave the list once archived, which also drops them from here.
  const selected = articles.filter((article) =>
    checkedIds.includes(article.id),
  );
  const allVisibleSelected =
    visible.length > 0 &&
    visible.every((article) => checkedIds.includes(article.id));

  function setChecked(ids: string[], checked: boolean) {
    setConfirming(false);
    setCheckedIds((current) =>
      checked
        ? [...new Set([...current, ...ids])]
        : current.filter((id) => !ids.includes(id)),
    );
  }

  return (
    <details className="rounded-xl border bg-white p-6 shadow-sm">
      <summary className="cursor-pointer text-xl font-semibold">
        Remove several articles from the site
      </summary>

      <p className="mt-3 text-sm text-gray-600">
        Selected articles are archived: hidden from readers, with every
        record kept.
      </p>

      {state.message && (
        <div
          role={state.success ? "status" : "alert"}
          className={`mt-4 rounded-lg p-3 text-sm ${
            state.success
              ? "bg-green-50 text-green-800"
              : "bg-red-50 text-red-800"
          }`}
        >
          {state.message}
        </div>
      )}

      <label className="mt-4 block text-sm font-medium">
        Filter by title, author, issue or status
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="mt-1 w-full rounded-lg border px-4 py-2 font-normal"
        />
      </label>

      <label className="mt-4 flex items-center gap-3 text-sm font-semibold">
        <input
          type="checkbox"
          checked={allVisibleSelected}
          disabled={pending || visible.length === 0}
          onChange={(event) =>
            setChecked(
              visible.map((article) => article.id),
              event.target.checked,
            )
          }
        />
        Select all {visible.length} shown
      </label>

      <ul className="mt-3 max-h-96 divide-y overflow-y-auto rounded-lg border">
        {visible.map((article) => (
          <li key={article.id}>
            <label className="flex cursor-pointer items-start gap-3 p-3 text-sm hover:bg-gray-50">
              <input
                type="checkbox"
                className="mt-1"
                checked={checkedIds.includes(article.id)}
                disabled={pending}
                onChange={(event) =>
                  setChecked([article.id], event.target.checked)
                }
              />
              <span>
                <span className="block font-medium">{article.title}</span>
                <span className="block text-gray-600">
                  {article.authorNames}
                </span>
                <span className="block text-gray-500">
                  {article.issueLabel} · {article.status}
                </span>
              </span>
            </label>
          </li>
        ))}

        {visible.length === 0 && (
          <li className="p-3 text-sm text-gray-500">No matching articles.</li>
        )}
      </ul>

      {confirming && selected.length > 0 ? (
        <form
          action={formAction}
          className="mt-4 rounded-lg border border-orange-300 bg-orange-50 p-4 text-sm text-orange-900"
        >
          <p className="font-semibold">
            Remove {selected.length}{" "}
            {selected.length === 1 ? "article" : "articles"} from the public
            site?
          </p>

          <ul className="mt-2 max-h-60 list-disc overflow-y-auto pl-5">
            {selected.map((article) => (
              <li key={article.id}>
                {article.title}
                <input type="hidden" name="articleId" value={article.id} />
              </li>
            ))}
          </ul>

          <div className="mt-3 flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={pending}
              className="rounded-lg bg-orange-600 px-5 py-2 font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
            >
              {pending ? "Removing…" : "Yes, remove from site"}
            </button>

            <button
              type="button"
              disabled={pending}
              onClick={() => setConfirming(false)}
              className="rounded-lg border border-orange-400 px-5 py-2 font-semibold text-orange-900 hover:bg-orange-100 disabled:opacity-50"
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          disabled={selected.length === 0}
          onClick={() => setConfirming(true)}
          className="mt-4 rounded-lg bg-orange-600 px-5 py-3 font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
        >
          Remove {selected.length} selected
        </button>
      )}
    </details>
  );
}

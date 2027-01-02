"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import {
  changeArticleStatus,
  deleteArticle,
  replaceArticlePdfFile,
  updateArticle,
  updateArticleAuthors,
  updateCorrespondingAuthor,
} from "./actions";
import {
  IDLE_FORM_ACTION_STATE,
  type FormActionState,
} from "@/lib/forms/run-form-action";

function ActionBanner({ state }: { state: FormActionState }) {
  if (!state.message) return null;

  return (
    <div
      role={state.success ? "status" : "alert"}
      className={`rounded-lg p-3 text-sm ${
        state.success
          ? "bg-green-50 text-green-800"
          : "bg-red-50 text-red-800"
      }`}
    >
      {state.message}
    </div>
  );
}

type IssueOption = {
  id: string;
  number: number;
  volume: { number: number; year: number };
};

type ArticleForUpdate = {
  id: string;
  title: string;
  abstract: string;
  /** Comma-separated keyword names. */
  keywords: string;
  issueId: string | null;
  publishedAtInput: string;
  doi: string | null;
  pdfUrl: string | null;
  issn: string | null;
  startPage: number | null;
  endPage: number | null;
  accessType: string;
  status: string;
  /** Decimal as string; "" = uses the journal's article price. */
  price: string;
  journalPrice: string;
  isPaid: boolean;
};

export function UpdateArticleForm({
  article,
  compatibleIssues,
  canEdit,
  canEditPrice = false,
}: {
  canEditPrice?: boolean;
  article: ArticleForUpdate;
  compatibleIssues: IssueOption[];
  canEdit: boolean;
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(
    updateArticle,
    IDLE_FORM_ACTION_STATE,
  );

  const isPublished = article.status === "PUBLISHED";
  const fieldsDisabled = pending || !canEdit;

  useEffect(() => {
    if (state.success) {
      router.refresh();
    }
  }, [state.success, router]);

  return (
    <form
      action={formAction}
      className="mt-7 space-y-5 rounded-xl bg-gray-50 p-5"
    >
      <input type="hidden" name="articleId" value={article.id} />

      <ActionBanner state={state} />

      {!canEdit && (
        <div className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          This article is published. Only a super admin can edit it — ask a
          super admin to make this correction, or return it to Draft first.
        </div>
      )}

      <div>
        <label
          htmlFor={`title-${article.id}`}
          className="mb-2 block font-semibold"
        >
          Article Title
        </label>

        <input
          id={`title-${article.id}`}
          name="title"
          required
          defaultValue={article.title}
          disabled={fieldsDisabled}
          className="w-full rounded-lg border bg-white p-3 disabled:opacity-50"
        />
      </div>

      <div>
        <label
          htmlFor={`abstract-${article.id}`}
          className="mb-2 block font-semibold"
        >
          Abstract
        </label>

        <textarea
          id={`abstract-${article.id}`}
          name="abstract"
          required
          rows={8}
          defaultValue={article.abstract}
          disabled={fieldsDisabled}
          className="w-full rounded-lg border bg-white p-3 disabled:opacity-50"
        />
      </div>

      <div>
        <label
          htmlFor={`keywords-${article.id}`}
          className="mb-2 block font-semibold"
        >
          Keywords
        </label>

        <input
          id={`keywords-${article.id}`}
          name="keywords"
          type="text"
          maxLength={600}
          defaultValue={article.keywords}
          disabled={fieldsDisabled}
          placeholder="e.g. digital transformation, SMEs, innovation"
          className="w-full rounded-lg border bg-white p-3 disabled:opacity-50"
        />

        <p className="mt-1 text-sm text-gray-500">
          Separate with commas. Used by Google and Google Scholar.
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <div>
          <label
            htmlFor={`issue-${article.id}`}
            className="mb-2 block font-semibold"
          >
            Volume / Issue
          </label>

          <select
            id={`issue-${article.id}`}
            name="issueId"
            defaultValue={article.issueId || ""}
            disabled={fieldsDisabled}
            className="w-full rounded-lg border bg-white p-3 disabled:opacity-50"
          >
            <option value="">No issue assigned</option>

            {compatibleIssues.map((issue) => (
              <option key={issue.id} value={issue.id}>
                Volume {issue.volume.number} ({issue.volume.year}), Issue{" "}
                {issue.number}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor={`publishedAt-${article.id}`}
            className="mb-2 block font-semibold"
          >
            Publication Date
          </label>

          <input
            id={`publishedAt-${article.id}`}
            name="publishedAt"
            type="date"
            defaultValue={article.publishedAtInput}
            disabled={fieldsDisabled}
            className="w-full rounded-lg border bg-white p-3 disabled:opacity-50"
          />
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <div>
          <label
            htmlFor={`doi-${article.id}`}
            className="mb-2 block font-semibold"
          >
            DOI
          </label>

          <input
            id={`doi-${article.id}`}
            name="doi"
            defaultValue={article.doi || ""}
            placeholder="10.xxxx/xxxxx"
            disabled={fieldsDisabled}
            className="w-full rounded-lg border bg-white p-3 disabled:opacity-50"
          />
        </div>

        <div>
          <label
            htmlFor={`pdfUrl-${article.id}`}
            className="mb-2 block font-semibold"
          >
            PDF URL
          </label>

          <input
            id={`pdfUrl-${article.id}`}
            name="pdfUrl"
            type="text"
            defaultValue={article.pdfUrl || ""}
            placeholder="https://... or /api/production-files/..."
            disabled={fieldsDisabled}
            className="w-full rounded-lg border bg-white p-3 disabled:opacity-50"
          />

          <p className="mt-1 text-sm text-gray-500">
            A full https:// link, or an internal /api/... path (what
            &quot;Replace PDF File&quot; below stores automatically).
          </p>
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <div>
          <label
            htmlFor={`startPage-${article.id}`}
            className="mb-2 block font-semibold"
          >
            First Page
          </label>

          <input
            id={`startPage-${article.id}`}
            name="startPage"
            type="number"
            min={1}
            defaultValue={article.startPage ?? ""}
            disabled={fieldsDisabled}
            className="w-full rounded-lg border bg-white p-3 disabled:opacity-50"
          />
        </div>

        <div>
          <label
            htmlFor={`endPage-${article.id}`}
            className="mb-2 block font-semibold"
          >
            Last Page
          </label>

          <input
            id={`endPage-${article.id}`}
            name="endPage"
            type="number"
            min={1}
            defaultValue={article.endPage ?? ""}
            disabled={fieldsDisabled}
            className="w-full rounded-lg border bg-white p-3 disabled:opacity-50"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor={`issn-${article.id}`}
          className="mb-2 block font-semibold"
        >
          Article ISSN
        </label>

        <input
          id={`issn-${article.id}`}
          name="issn"
          defaultValue={article.issn || ""}
          placeholder="0000-000X"
          disabled={fieldsDisabled}
          className="w-full rounded-lg border bg-white p-3 disabled:opacity-50"
        />

        <p className="mt-2 text-sm text-gray-500">
          Until this article has an ISSN, it stays visible as published on
          the public website but continues to show as &quot;Under
          Review&quot; on the author&apos;s dashboard.
        </p>
      </div>

      {/* Access type is kept only for records; isPaid decides access. */}
      <input type="hidden" name="accessType" value={article.accessType} />

      {canEditPrice ? (
        <>
          <input type="hidden" name="isPaidField" value="1" />
          <label className="flex items-center gap-2 font-semibold">
            <input
              type="checkbox"
              name="isPaid"
              defaultChecked={article.isPaid}
              disabled={fieldsDisabled}
              className="h-4 w-4"
            />
            Paid article (untick to make it free to read)
          </label>
        </>
      ) : (
        <p className="text-sm font-semibold">
          {article.isPaid ? "Paid article" : "Free article"}
        </p>
      )}

      <div>
        <label
          htmlFor={`price-${article.id}`}
          className="mb-2 block font-semibold"
        >
          Price to read this article
        </label>

        <input
          id={`price-${article.id}`}
          name="price"
          type="number"
          min="0.01"
          step="0.01"
          defaultValue={article.price}
          placeholder={`Journal default: ${article.journalPrice}`}
          disabled={fieldsDisabled || !canEditPrice}
          className="w-full rounded-lg border bg-white p-3 disabled:opacity-50"
        />

        <p className="mt-2 text-sm text-gray-500">
          Paid articles: readers buy them or subscribe. Leave blank to use
          the journal price ({article.journalPrice}).
          {canEditPrice ? "" : " Only a super admin can change the price."}
        </p>
      </div>

      {canEdit && (
        <button
          type="submit"
          disabled={fieldsDisabled}
          className="rounded-lg bg-blue-700 px-6 py-3 font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
        >
          {pending
            ? isPublished
              ? "Republishing…"
              : "Saving…"
            : isPublished
              ? "Save & Republish"
              : "Save Article Changes"}
        </button>
      )}
    </form>
  );
}

export function ReplacePdfFileForm({
  articleId,
  status,
  canEdit,
}: {
  articleId: string;
  status: string;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(
    replaceArticlePdfFile,
    IDLE_FORM_ACTION_STATE,
  );

  const isPublished = status === "PUBLISHED";

  useEffect(() => {
    if (state.success) {
      router.refresh();
    }
  }, [state.success, router]);

  if (!canEdit) {
    return null;
  }

  return (
    <form
      action={formAction}
      className="mt-5 rounded-xl bg-gray-50 p-5"
    >
      <input type="hidden" name="articleId" value={articleId} />

      <ActionBanner state={state} />

      <label
        htmlFor={`pdf-file-${articleId}`}
        className="mb-2 block font-semibold"
      >
        Replace PDF File
      </label>

      <p className="mb-3 text-sm text-gray-500">
        {isPublished
          ? "Upload a corrected PDF to immediately replace the live file readers download. Citation metadata is re-embedded automatically."
          : "Upload a PDF to replace the file currently attached to this article."}
      </p>

      <div className="flex flex-wrap items-center gap-4">
        <input
          id={`pdf-file-${articleId}`}
          name="file"
          type="file"
          accept="application/pdf,.pdf"
          required
          disabled={pending}
          className="block flex-1 rounded-lg border bg-white p-2.5 text-sm disabled:opacity-50"
        />

        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-slate-900 px-5 py-3 font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {pending
            ? "Uploading…"
            : isPublished
              ? "Replace File & Republish"
              : "Replace File"}
        </button>
      </div>
    </form>
  );
}

type AuthorOption = {
  id: string;
  fullName: string;
  email: string | null;
};

export function UpdateCorrespondingAuthorForm({
  articleId,
  authors,
  defaultAuthorId,
}: {
  articleId: string;
  authors: AuthorOption[];
  defaultAuthorId: string;
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(
    updateCorrespondingAuthor,
    IDLE_FORM_ACTION_STATE,
  );

  useEffect(() => {
    if (state.success) {
      router.refresh();
    }
  }, [state.success, router]);

  return (
    <form
      action={formAction}
      className="mt-5 flex flex-wrap items-end gap-4 rounded-xl bg-amber-50 p-5"
    >
      <input type="hidden" name="articleId" value={articleId} />

      <ActionBanner state={state} />

      <div className="min-w-[240px] flex-1">
        <label
          htmlFor={`corresponding-author-${articleId}`}
          className="mb-2 block font-semibold"
        >
          Corresponding Author
        </label>

        <select
          id={`corresponding-author-${articleId}`}
          name="authorId"
          defaultValue={defaultAuthorId}
          disabled={pending}
          className="w-full rounded-lg border bg-white p-3 disabled:opacity-50"
        >
          <option value="">None assigned</option>

          {authors.map((author) => (
            <option key={author.id} value={author.id}>
              {author.fullName}
              {author.email ? ` (${author.email})` : ""}
            </option>
          ))}
        </select>

        <p className="mt-2 text-sm text-amber-800">
          Shown to readers on the published article page. Change this if an
          author requests to be listed as the corresponding author.
        </p>
      </div>

      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-amber-700 px-6 py-3 font-semibold text-white hover:bg-amber-800 disabled:opacity-50"
      >
        {pending ? "Updating…" : "Update Corresponding Author"}
      </button>
    </form>
  );
}

type EditableAuthor = {
  id: string;
  fullName: string;
  email: string | null;
  affiliation: string | null;
  country: string | null;
};

export function UpdateArticleAuthorsForm({
  articleId,
  authors,
  countries,
  canEdit,
}: {
  articleId: string;
  authors: EditableAuthor[];
  countries: readonly string[];
  canEdit: boolean;
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(
    updateArticleAuthors,
    IDLE_FORM_ACTION_STATE,
  );

  useEffect(() => {
    if (state.success) {
      router.refresh();
    }
  }, [state.success, router]);

  return (
    <details className="mt-5 rounded-xl border bg-white p-5">
      <summary className="cursor-pointer font-semibold">
        Edit Authors ({authors.length})
      </summary>

      <form action={formAction} className="mt-4 space-y-4">
        <input type="hidden" name="articleId" value={articleId} />

        <ActionBanner state={state} />

        {!canEdit && (
          <p className="text-sm text-gray-600">
            Only a super admin can correct authors on a published article.
          </p>
        )}

        {authors.map((author, index) => (
          <fieldset
            key={author.id}
            disabled={!canEdit || pending}
            className="grid gap-3 rounded-lg bg-gray-50 p-4 sm:grid-cols-2 disabled:opacity-60"
          >
            <legend className="text-sm font-semibold text-gray-700">
              Author {index + 1}
            </legend>

            <label className="text-sm">
              <span className="mb-1 block font-medium">Full name</span>
              <input
                name={`fullName-${author.id}`}
                defaultValue={author.fullName}
                required
                placeholder="Surname, Given Name"
                className="w-full rounded-lg border bg-white p-2"
              />
              <span className="mt-1 block text-xs text-gray-500">
                Use &quot;Surname, Given Name&quot; (e.g. &quot;Claessens, Lieve&quot;)
                so citations show the surname correctly.
              </span>
            </label>

            <label className="text-sm">
              <span className="mb-1 block font-medium">Email</span>
              <input
                type="email"
                name={`email-${author.id}`}
                defaultValue={author.email ?? ""}
                className="w-full rounded-lg border bg-white p-2"
              />
            </label>

            <label className="text-sm">
              <span className="mb-1 block font-medium">Affiliation</span>
              <input
                name={`affiliation-${author.id}`}
                defaultValue={author.affiliation ?? ""}
                className="w-full rounded-lg border bg-white p-2"
              />
            </label>

            <label className="text-sm">
              <span className="mb-1 block font-medium">Country</span>
              <select
                key={author.country ?? ""}
                name={`country-${author.id}`}
                defaultValue={author.country ?? ""}
                className="w-full rounded-lg border bg-white p-2"
              >
                <option value="">Not set</option>
                {author.country && !countries.includes(author.country) && (
                  <option value={author.country}>{author.country}</option>
                )}
                {countries.map((country) => (
                  <option key={country} value={country}>
                    {country}
                  </option>
                ))}
              </select>
            </label>
          </fieldset>
        ))}

        <button
          type="submit"
          disabled={!canEdit || pending}
          className="rounded-lg bg-blue-700 px-6 py-3 font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
        >
          {pending ? "Saving…" : "Save Author Corrections"}
        </button>
      </form>
    </details>
  );
}

type ArticleForActions = {
  id: string;
  status: string;
  slug: string;
};

export function ArticleActionButtons({
  article,
}: {
  article: ArticleForActions;
}) {
  const router = useRouter();
  const [confirmUnpublish, setConfirmUnpublish] = useState(false);

  const [publishState, publishAction, publishPending] = useActionState(
    changeArticleStatus,
    IDLE_FORM_ACTION_STATE,
  );
  const [scheduleState, scheduleAction, schedulePending] = useActionState(
    changeArticleStatus,
    IDLE_FORM_ACTION_STATE,
  );
  const [draftState, draftAction, draftPending] = useActionState(
    changeArticleStatus,
    IDLE_FORM_ACTION_STATE,
  );
  const [archiveState, archiveAction, archivePending] = useActionState(
    changeArticleStatus,
    IDLE_FORM_ACTION_STATE,
  );
  const [deleteState, deleteAction, deletePending] = useActionState(
    deleteArticle,
    IDLE_FORM_ACTION_STATE,
  );

  const anyPending =
    publishPending ||
    schedulePending ||
    draftPending ||
    archivePending ||
    deletePending;

  const anySucceeded =
    publishState.success ||
    scheduleState.success ||
    draftState.success ||
    archiveState.success ||
    deleteState.success;

  useEffect(() => {
    if (anySucceeded) {
      router.refresh();
    }
  }, [anySucceeded, router]);

  const errorMessage = [
    publishState,
    scheduleState,
    draftState,
    archiveState,
    deleteState,
  ].find((state) => !state.success && state.message)?.message;

  return (
    <div className="mt-6 space-y-3">
      {errorMessage && (
        <div role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
          {errorMessage}
        </div>
      )}

      {confirmUnpublish && article.status === "PUBLISHED" && (
        <div className="rounded-lg border border-orange-300 bg-orange-50 p-4 text-sm text-orange-900">
          <p className="font-semibold">Take this article off the public site?</p>

          <p className="mt-1">
            It disappears from the article page, issues, archives, search,
            sitemap and feeds, and its PDF stops downloading for readers
            within a few minutes. Nothing is deleted: it goes back to Draft
            and you can publish it again any time.
          </p>

          <div className="mt-3 flex flex-wrap gap-3">
            <form action={draftAction}>
              <input type="hidden" name="articleId" value={article.id} />

              <input type="hidden" name="status" value="DRAFT" />

              <button
                type="submit"
                disabled={anyPending}
                className="rounded-lg bg-orange-600 px-5 py-2 font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
              >
                {draftPending ? "Unpublishing…" : "Yes, unpublish"}
              </button>
            </form>

            <button
              type="button"
              disabled={anyPending}
              onClick={() => setConfirmUnpublish(false)}
              className="rounded-lg border border-orange-400 px-5 py-2 font-semibold text-orange-900 hover:bg-orange-100 disabled:opacity-50"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        {article.status !== "PUBLISHED" && (
          <form action={publishAction}>
            <input type="hidden" name="articleId" value={article.id} />

            <input type="hidden" name="status" value="PUBLISHED" />

            <button
              type="submit"
              disabled={anyPending}
              className="rounded-lg bg-green-700 px-5 py-3 font-semibold text-white hover:bg-green-800 disabled:opacity-50"
            >
              {publishPending ? "Publishing…" : "Publish"}
            </button>
          </form>
        )}

        {article.status !== "SCHEDULED" && (
          <form action={scheduleAction}>
            <input type="hidden" name="articleId" value={article.id} />

            <input type="hidden" name="status" value="SCHEDULED" />

            <button
              type="submit"
              disabled={anyPending}
              className="rounded-lg bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {schedulePending ? "Scheduling…" : "Schedule"}
            </button>
          </form>
        )}

        {article.status === "PUBLISHED" && !confirmUnpublish && (
          <button
            type="button"
            disabled={anyPending}
            onClick={() => setConfirmUnpublish(true)}
            className="rounded-lg bg-orange-600 px-5 py-3 font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
          >
            Unpublish
          </button>
        )}

        {article.status !== "DRAFT" &&
          article.status !== "PUBLISHED" && (
          <form action={draftAction}>
            <input type="hidden" name="articleId" value={article.id} />

            <input type="hidden" name="status" value="DRAFT" />

            <button
              type="submit"
              disabled={anyPending}
              className="rounded-lg bg-yellow-600 px-5 py-3 font-semibold text-white hover:bg-yellow-700 disabled:opacity-50"
            >
              {draftPending ? "Returning…" : "Return to Draft"}
            </button>
          </form>
        )}

        {article.status !== "ARCHIVED" && (
          <form action={archiveAction}>
            <input type="hidden" name="articleId" value={article.id} />

            <input type="hidden" name="status" value="ARCHIVED" />

            <button
              type="submit"
              disabled={anyPending}
              className="rounded-lg bg-gray-700 px-5 py-3 font-semibold text-white hover:bg-gray-800 disabled:opacity-50"
            >
              {archivePending ? "Archiving…" : "Archive"}
            </button>
          </form>
        )}

        {article.status === "PUBLISHED" && (
          <Link
            href={`/articles/${article.slug}`}
            className="rounded-lg border border-blue-700 px-5 py-3 font-semibold text-blue-700 hover:bg-blue-50"
          >
            View Public Article
          </Link>
        )}

        {article.status !== "PUBLISHED" && (
          <form action={deleteAction}>
            <input type="hidden" name="articleId" value={article.id} />

            <button
              type="submit"
              disabled={anyPending}
              className="rounded-lg bg-red-700 px-5 py-3 font-semibold text-white hover:bg-red-800 disabled:opacity-50"
            >
              {deletePending ? "Deleting…" : "Delete Article"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

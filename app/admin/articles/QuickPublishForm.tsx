"use client";

import { upload } from "@vercel/blob/client";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition, type FormEvent } from "react";

import {
  IDLE_FORM_ACTION_STATE,
  type FormActionState,
} from "@/lib/forms/run-form-action";
import {
  MAX_DIRECT_ARTICLE_PDF_SIZE,
  directArticlePdfPathname,
} from "@/lib/storage/direct-article-upload";

import { quickPublishArticle } from "./actions";

export type QuickPublishIssueOption = {
  id: string;
  label: string;
};

const inputClass =
  "w-full rounded-lg border bg-white px-3 py-2.5 text-sm disabled:opacity-50";

/**
 * One-step publishing for admins: pick the PDF and issue, fill in the
 * details, press the button. The PDF goes straight from the browser to
 * storage, then the article is created and published in one action.
 */
export function QuickPublishForm({
  issues,
}: {
  issues: QuickPublishIssueOption[];
}) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [state, setState] = useState<FormActionState>(IDLE_FORM_ACTION_STATE);
  const [progress, setProgress] = useState<number | null>(null);
  const [isPublishing, startTransition] = useTransition();
  const busy = progress !== null || isPublishing;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    const form = event.currentTarget;
    const formData = new FormData(form);
    const file = formData.get("file");

    if (!(file instanceof File) || file.size === 0) {
      setState({ success: false, message: "Choose the article PDF." });
      return;
    }

    if (!file.name.toLowerCase().endsWith(".pdf")) {
      setState({ success: false, message: "The file must be a PDF." });
      return;
    }

    if (file.size > MAX_DIRECT_ARTICLE_PDF_SIZE) {
      setState({ success: false, message: "The PDF must not exceed 50 MB." });
      return;
    }

    setState(IDLE_FORM_ACTION_STATE);
    setProgress(0);

    let pdfUrl: string;

    try {
      const blob = await upload(directArticlePdfPathname(file.name), file, {
        access: "public",
        contentType: "application/pdf",
        handleUploadUrl: "/api/admin/article-uploads",
        multipart: file.size > 5 * 1024 * 1024,
        onUploadProgress: ({ percentage }) => setProgress(Math.round(percentage)),
      });

      pdfUrl = blob.url;
    } catch (error) {
      setProgress(null);
      setState({
        success: false,
        message:
          error instanceof Error && error.message
            ? `The PDF could not be uploaded: ${error.message}`
            : "The PDF could not be uploaded. Please try again.",
      });
      return;
    }

    setProgress(null);
    formData.delete("file");
    formData.set("pdfUrl", pdfUrl);

    startTransition(async () => {
      const result = await quickPublishArticle(IDLE_FORM_ACTION_STATE, formData);
      setState(result);

      if (result.success) {
        formRef.current?.reset();
        router.refresh();
      }
    });
  }

  return (
    <section className="rounded-xl border border-blue-200 bg-blue-50/40 p-6 shadow-sm">
      <h2 className="text-xl font-semibold">Upload &amp; publish an article</h2>
      <p className="mt-1 text-sm text-gray-600">
        Fill this in and press one button: the PDF is uploaded, the article is
        added to the issue and published, and its citation tags go live for
        Google Scholar. Hidden issues are opened in Archives automatically.
      </p>

      <form ref={formRef} onSubmit={handleSubmit} className="mt-5 space-y-4">
        {state.message ? (
          <div
            role={state.success ? "status" : "alert"}
            className={`rounded-lg p-3 text-sm ${
              state.success ? "bg-green-50 text-green-800" : "bg-red-50 text-red-800"
            }`}
          >
            {state.message}
          </div>
        ) : null}

        <div className="grid gap-4 md:grid-cols-2">
          <label className="block text-sm font-semibold">
            Article PDF *
            <input
              name="file"
              type="file"
              accept="application/pdf,.pdf"
              required
              disabled={busy}
              className={`${inputClass} mt-1`}
            />
          </label>

          <label className="block text-sm font-semibold">
            Issue *
            <select name="issueId" required disabled={busy} className={`${inputClass} mt-1`}>
              <option value="">Choose an issue…</option>
              {issues.map((issue) => (
                <option key={issue.id} value={issue.id}>
                  {issue.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="block text-sm font-semibold">
          Title *
          <input name="title" required minLength={5} maxLength={400} disabled={busy} className={`${inputClass} mt-1`} />
        </label>

        <label className="block text-sm font-semibold">
          Authors * <span className="font-normal text-gray-500">(one per line: Surname, Given Name | Affiliation | Country | email | ORCID — add * after the corresponding author&apos;s name)</span>
          <textarea
            name="authors"
            required
            rows={3}
            disabled={busy}
            placeholder={"Jane Doe* | University of Example | United Kingdom | jane@example.edu | 0000-0002-1825-0097\nJohn Smith | Example University | Canada"}
            className={`${inputClass} mt-1 font-mono`}
          />
        </label>

        <label className="block text-sm font-semibold">
          Abstract *
          <textarea name="abstract" required minLength={20} rows={6} disabled={busy} className={`${inputClass} mt-1`} />
        </label>

        <label className="block text-sm font-semibold">
          Keywords <span className="font-normal text-gray-500">(comma separated; left empty, they are read from the abstract&apos;s &quot;Keywords:&quot; line)</span>
          <input name="keywords" maxLength={600} disabled={busy} className={`${inputClass} mt-1`} />
        </label>

        <div className="grid gap-4 md:grid-cols-4">
          <label className="block text-sm font-semibold">
            Publication date
            <input name="publishedAt" type="date" disabled={busy} className={`${inputClass} mt-1`} />
            <span className="mt-1 block text-xs font-normal text-gray-500">Empty = today</span>
          </label>
          <label className="block text-sm font-semibold">
            First page
            <input name="startPage" type="number" min={1} disabled={busy} className={`${inputClass} mt-1`} />
          </label>
          <label className="block text-sm font-semibold">
            Last page
            <input name="endPage" type="number" min={1} disabled={busy} className={`${inputClass} mt-1`} />
          </label>
          <label className="block text-sm font-semibold">
            DOI
            <input name="doi" placeholder="10.xxxx/…" disabled={busy} className={`${inputClass} mt-1`} />
          </label>
        </div>

        <button
          type="submit"
          disabled={busy}
          className="rounded-lg bg-blue-700 px-6 py-3 font-semibold text-white hover:bg-blue-800 disabled:cursor-wait disabled:opacity-60"
        >
          {progress !== null
            ? `Uploading PDF… ${progress}%`
            : isPublishing
              ? "Publishing…"
              : "Upload & Publish"}
        </button>
      </form>
    </section>
  );
}

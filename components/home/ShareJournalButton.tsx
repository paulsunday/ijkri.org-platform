"use client";

import { useState } from "react";

type ShareJournalButtonProps = {
  title: string;
  url: string;
};

export default function ShareJournalButton({ title, url }: ShareJournalButtonProps) {
  const [copied, setCopied] = useState(false);

  async function handleShare() {
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch {
        // User cancelled or sharing failed: fall back to copying.
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleShare}
      className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 transition hover:border-slate-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500"
    >
      <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4 fill-current">
        <path d="M15 13.2c-.8 0-1.5.3-2 .8L7.9 11a3 3 0 0 0 0-2l5-2.9a3 3 0 1 0-.9-1.7L7 7.3a3 3 0 1 0 0 5.4l5 2.9A3 3 0 1 0 15 13.2Z" />
      </svg>
      <span aria-live="polite">{copied ? "Link copied" : "Share"}</span>
    </button>
  );
}

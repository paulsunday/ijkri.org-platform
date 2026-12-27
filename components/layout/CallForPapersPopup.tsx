"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { XIcon } from "lucide-react";

type CallForPapersPopupProps = {
  dismissKey: string;
  title: string;
  message: string;
  buttonText: string;
  buttonUrl: string;
  deadlineLabel: string | null;
};

export default function CallForPapersPopup({
  dismissKey,
  title,
  message,
  buttonText,
  buttonUrl,
  deadlineLabel,
}: CallForPapersPopupProps) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let dismissed = false;

    try {
      dismissed =
        window.localStorage.getItem(dismissKey) === "1";
    } catch {
      dismissed = false;
    }

    if (dismissed) {
      return;
    }

    const timer = setTimeout(() => setOpen(true), 900);

    return () => clearTimeout(timer);
  }, [dismissKey]);

  function dismiss() {
    setOpen(false);

    try {
      window.localStorage.setItem(dismissKey, "1");
    } catch {
      // Ignore storage errors (e.g. private browsing).
    }
  }

  if (!open) {
    return null;
  }

  // A small card in the corner rather than a modal, so it never blocks
  // the page.
  return (
    <aside
      role="complementary"
      aria-labelledby="cfp-popup-title"
      className="fixed bottom-4 right-4 z-[100] w-[calc(100%-2rem)] max-w-sm rounded-xl border border-slate-200 bg-white p-5 shadow-xl"
    >
      <button
        type="button"
        onClick={dismiss}
        aria-label="Close"
        className="absolute top-3 right-3 flex h-7 w-7 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
      >
        <XIcon className="h-4 w-4" />
      </button>

      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-700">
        Call for Papers
      </p>

      <h2
        id="cfp-popup-title"
        className="mt-1 pr-6 text-base font-bold text-slate-950"
      >
        {title}
      </h2>

      <p className="mt-1 line-clamp-3 text-sm leading-6 text-slate-600">
        {message}
      </p>

      {deadlineLabel && (
        <p className="mt-2 text-sm font-semibold text-slate-800">
          Deadline: {deadlineLabel}
        </p>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <Link
          href={buttonUrl}
          onClick={dismiss}
          className="rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800"
        >
          {buttonText}
        </Link>

        <button
          type="button"
          onClick={dismiss}
          className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 transition hover:text-slate-950"
        >
          Not now
        </button>
      </div>
    </aside>
  );
}

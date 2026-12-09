"use client";

import { useActionState } from "react";

import { IDLE_FORM_ACTION_STATE } from "@/lib/forms/run-form-action";

import { emailCallForPapersToAuthors } from "./actions";

export function EmailCallForPapersForm({
  journalId,
  recipientCount,
  cfpTitle,
  deadline,
  lastSent,
}: {
  journalId: string;
  recipientCount: number;
  cfpTitle: string | null;
  deadline: string | null;
  lastSent: string | null;
}) {
  const [state, formAction, pending] = useActionState(
    emailCallForPapersToAuthors,
    IDLE_FORM_ACTION_STATE,
  );

  return (
    <section className="rounded-xl border bg-white p-6 shadow-sm">
      <h2 className="text-xl font-semibold">Email the call for papers to authors</h2>
      <p className="mt-2 text-sm text-slate-600">
        Sends the call for papers saved above
        {cfpTitle ? <> (&ldquo;{cfpTitle}&rdquo;)</> : null}
        {deadline ? <>, with the deadline {deadline},</> : null} to every
        activated author account — <strong>{recipientCount}</strong> people. Each
        author gets their own email.
      </p>

      {lastSent ? (
        <p className="mt-2 text-sm text-amber-800">Last sent: {lastSent}</p>
      ) : null}

      <form action={formAction} className="mt-4 space-y-3">
        <input type="hidden" name="journalId" value={journalId} />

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

        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="confirm" value="yes" required disabled={pending} />
          Yes, email all {recipientCount} authors now
        </label>

        <button
          type="submit"
          disabled={pending || recipientCount === 0 || !cfpTitle}
          className="rounded-lg bg-amber-500 px-5 py-2.5 font-semibold text-slate-950 hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {pending ? "Sending… (keep this page open)" : "Send call for papers"}
        </button>
      </form>
    </section>
  );
}

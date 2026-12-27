import type { Metadata } from "next";

import { unsubscribeFromToolkitEmails } from "./actions";

export const metadata: Metadata = {
    title: "Stop Topic Workbench Emails",
    robots: { index: false, follow: false },
};

type PageProps = {
    searchParams: Promise<{ u?: string; t?: string; status?: string }>;
};

/*
 * A confirm button rather than unsubscribing on page load, so mail
 * scanners that open links don't unsubscribe people by accident.
 */
export default async function ToolkitUnsubscribePage({ searchParams }: PageProps) {
    const { u = "", t = "", status } = await searchParams;

    return (
        <main className="flex min-h-[60vh] items-center justify-center bg-slate-50 px-6 py-16">
            <div className="w-full max-w-md rounded-2xl border bg-white p-8 text-center shadow-sm">
                {status === "done" ? (
                    <>
                        <h1 className="text-2xl font-bold text-slate-950">
                            You won&apos;t get these emails again
                        </h1>
                        <p className="mt-3 leading-7 text-slate-600">
                            We&apos;ve stopped the Topic Workbench reminders
                            about publishing your project.
                        </p>
                    </>
                ) : status === "invalid" || !u || !t ? (
                    <>
                        <h1 className="text-2xl font-bold text-slate-950">
                            This link isn&apos;t valid
                        </h1>
                        <p className="mt-3 leading-7 text-slate-600">
                            Use the link in the most recent email, or reply
                            to it and we&apos;ll stop the reminders for you.
                        </p>
                    </>
                ) : (
                    <form action={unsubscribeFromToolkitEmails}>
                        <input type="hidden" name="u" value={u} />
                        <input type="hidden" name="t" value={t} />
                        <h1 className="text-2xl font-bold text-slate-950">
                            Stop these emails?
                        </h1>
                        <p className="mt-3 leading-7 text-slate-600">
                            You&apos;ll no longer get reminders about
                            publishing your finished project.
                        </p>
                        <button
                            type="submit"
                            className="mt-6 rounded-lg bg-slate-950 px-6 py-3 font-semibold text-white hover:bg-slate-800"
                        >
                            Stop the emails
                        </button>
                    </form>
                )}
            </div>
        </main>
    );
}

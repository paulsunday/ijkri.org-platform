"use client";

import { useActionState } from "react";

import { IDLE_FORM_ACTION_STATE } from "@/lib/forms/run-form-action";

import { requestLecturerAccess } from "./actions";

const INPUT_CLASS =
    "w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-200";

export default function LecturerAccessForm() {
    const [state, formAction, pending] = useActionState(
        requestLecturerAccess,
        IDLE_FORM_ACTION_STATE,
    );

    if (state.success) {
        return (
            <p
                role="status"
                className="mt-8 rounded-lg border border-green-200 bg-green-50 p-4 text-green-900"
            >
                {state.message}
            </p>
        );
    }

    return (
        <form action={formAction} className="mt-8 space-y-6">
            {state.message ? (
                <p
                    role="alert"
                    className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800"
                >
                    {state.message}
                </p>
            ) : null}

            <div className="grid gap-6 sm:grid-cols-2">
                <div>
                    <label htmlFor="institution" className="mb-2 block font-semibold">
                        Institution *
                    </label>
                    <input id="institution" name="institution" required maxLength={200} className={INPUT_CLASS} placeholder="e.g. University of Nigeria, Nsukka" />
                </div>

                <div>
                    <label htmlFor="department" className="mb-2 block font-semibold">
                        Department *
                    </label>
                    <input id="department" name="department" required maxLength={200} className={INPUT_CLASS} placeholder="e.g. Management" />
                </div>

                <div>
                    <label htmlFor="position" className="mb-2 block font-semibold">
                        Position *
                    </label>
                    <input id="position" name="position" required maxLength={120} className={INPUT_CLASS} placeholder="e.g. Senior Lecturer" />
                </div>

                <div>
                    <label htmlFor="studentCount" className="mb-2 block font-semibold">
                        Students you supervise or teach *
                    </label>
                    <input id="studentCount" name="studentCount" type="number" min={1} max={5000} required className={INPUT_CLASS} placeholder="e.g. 40" />
                </div>
            </div>

            <div>
                <label htmlFor="note" className="mb-2 block font-semibold">
                    Anything else? (optional)
                </label>
                <textarea id="note" name="note" rows={3} maxLength={1000} className={INPUT_CLASS} placeholder="e.g. Course code, or a staff profile link that confirms your role" />
            </div>

            <button
                type="submit"
                disabled={pending}
                className="rounded-lg bg-slate-950 px-6 py-3 font-semibold text-white hover:bg-slate-800 disabled:cursor-wait disabled:opacity-60"
            >
                {pending ? "Sending…" : "Request free access"}
            </button>
        </form>
    );
}

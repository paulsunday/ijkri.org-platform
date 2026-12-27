"use client";

import { useActionState } from "react";

import { HoneypotField } from "@/components/forms/honeypot-field";
import { TurnstileWidget } from "@/components/forms/turnstile-widget";
import { COUNTRIES } from "@/lib/constants/countries";
import { IDLE_FORM_ACTION_STATE } from "@/lib/forms/run-form-action";

import { sendContactEnquiry } from "./actions";
import { ENQUIRY_CATEGORIES } from "./categories";

export default function ContactForm() {
  const [state, formAction, pending] = useActionState(
    sendContactEnquiry,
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
      <HoneypotField />

      {state.message && !state.success ? (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {state.message}
        </p>
      ) : null}

      <div className="grid gap-6 md:grid-cols-2">
        <div>
          <label
            htmlFor="fullName"
            className="mb-2 block font-semibold"
          >
            Full name *
          </label>

          <input
            id="fullName"
            name="fullName"
            type="text"
            required
            autoComplete="name"
            className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-200"
          />
        </div>

        <div>
          <label
            htmlFor="email"
            className="mb-2 block font-semibold"
          >
            Email address *
          </label>

          <input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="email"
            className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-200"
          />
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div>
          <label
            htmlFor="institution"
            className="mb-2 block font-semibold"
          >
            Institution or organisation
          </label>

          <input
            id="institution"
            name="institution"
            type="text"
            className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-200"
          />
        </div>

        <div>
          <label
            htmlFor="country"
            className="mb-2 block font-semibold"
          >
            Country
          </label>

          <select
            id="country"
            name="country"
            autoComplete="country-name"
            defaultValue=""
            className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-200"
          >
            <option value="">Select country</option>

            {COUNTRIES.map((country) => (
              <option key={country} value={country}>
                {country}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label
          htmlFor="category"
          className="mb-2 block font-semibold"
        >
          Enquiry category *
        </label>

        <select
          id="category"
          name="category"
          required
          defaultValue=""
          className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-200"
        >
          <option value="" disabled>
            Select a category
          </option>

          {ENQUIRY_CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {category}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label
          htmlFor="subject"
          className="mb-2 block font-semibold"
        >
          Subject *
        </label>

        <input
          id="subject"
          name="subject"
          type="text"
          required
          className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-200"
          placeholder="Briefly state the purpose of your enquiry"
        />
      </div>

      <div>
        <label
          htmlFor="message"
          className="mb-2 block font-semibold"
        >
          Message *
        </label>

        <textarea
          id="message"
          name="message"
          rows={8}
          required
          className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-200"
          placeholder="Provide the relevant details..."
        />
      </div>

      <div>
        <label
          htmlFor="attachmentUrl"
          className="mb-2 block font-semibold"
        >
          Supporting file URL
        </label>

        <input
          id="attachmentUrl"
          name="attachmentUrl"
          type="url"
          className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-200"
          placeholder="https://..."
        />

        <p className="mt-2 text-sm text-slate-500">
          Optional: a link to a shared file (for example Google Drive
          or Dropbox).
        </p>
      </div>

      <label className="flex items-start gap-3 rounded-lg border border-slate-200 p-4">
        <input
          type="checkbox"
          name="consent"
          value="true"
          required
          className="mt-1"
        />

        <span className="text-sm leading-6 text-slate-700">
          I confirm that the information provided is accurate and may be
          used to respond to this enquiry.
        </span>
      </label>

      <TurnstileWidget />

      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-slate-950 px-7 py-3 font-semibold text-white transition hover:bg-slate-800 disabled:cursor-wait disabled:opacity-60"
      >
        {pending ? "Sending…" : "Send Enquiry"}
      </button>
    </form>
  );
}

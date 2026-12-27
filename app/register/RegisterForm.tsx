"use client";

import Link from "next/link";
import { useActionState, useState } from "react";

import { COUNTRIES } from "@/lib/constants/countries";

import { registerUser, type RegisterState } from "./actions";

const INITIAL_STATE: RegisterState = { error: "", values: {} };

const inputClass =
  "w-full rounded-lg border border-slate-300 px-4 py-3 outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-200";

const PASSWORD_RULES = [
  { label: "8+ characters", test: (value: string) => value.length >= 8 },
  { label: "Uppercase letter", test: (value: string) => /[A-Z]/.test(value) },
  { label: "Lowercase letter", test: (value: string) => /[a-z]/.test(value) },
  { label: "Number", test: (value: string) => /\d/.test(value) },
];

/**
 * Short sign-up: name, email, password and the policy box. Extra profile
 * details are optional and folded away. Typed values survive an error.
 */
export function RegisterForm({
  referralCode,
  callbackUrl,
  toolkitRef,
}: {
  referralCode?: string;
  callbackUrl?: string;
  toolkitRef?: string;
}) {
  const [state, formAction, pending] = useActionState(registerUser, INITIAL_STATE);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const values = state.values;

  return (
    <form action={formAction} className="mt-8 space-y-6">
      {state.error && (
        <div
          role="alert"
          className="rounded-lg border border-red-300 bg-red-50 p-4 text-sm font-medium text-red-800"
        >
          {state.error}{" "}
          {state.error.includes("already exists") && (
            <span>
              <Link href="/login" className="font-bold underline">
                Sign in
              </Link>{" "}
              ·{" "}
              <Link href="/forgot-password" className="font-bold underline">
                Reset password
              </Link>
            </span>
          )}
        </div>
      )}

      {callbackUrl && (
        <input type="hidden" name="callbackUrl" value={callbackUrl} />
      )}

      {toolkitRef && (
        <input type="hidden" name="toolkitRef" value={toolkitRef} />
      )}

      {referralCode && (
        <>
          <input type="hidden" name="referralCode" value={referralCode} />
          <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm font-medium text-green-900">
            You were referred by a journal reviewer. Your account will be linked
            to their referral.
          </div>
        </>
      )}

      <div>
        <label htmlFor="name" className="mb-2 block font-semibold">
          Full name
        </label>
        <input
          id="name"
          name="name"
          type="text"
          required
          autoComplete="name"
          defaultValue={values.name}
          className={inputClass}
          placeholder="e.g. Ada Okafor"
        />
      </div>

      <div>
        <label htmlFor="email" className="mb-2 block font-semibold">
          Email address
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          defaultValue={values.email}
          className={inputClass}
          placeholder="name@example.com"
        />
      </div>

      <div>
        <label htmlFor="password" className="mb-2 block font-semibold">
          Password
        </label>
        <div className="relative">
          <input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            required
            minLength={8}
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-describedby="password-rules"
            className={`${inputClass} pr-20`}
          />
          <button
            type="button"
            onClick={() => setShowPassword((current) => !current)}
            className="absolute inset-y-0 right-0 px-4 text-sm font-semibold text-slate-600 hover:text-slate-900"
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? "Hide" : "Show"}
          </button>
        </div>
        <ul id="password-rules" className="mt-3 flex flex-wrap gap-2 text-xs">
          {PASSWORD_RULES.map((rule) => {
            const met = rule.test(password);
            return (
              <li
                key={rule.label}
                className={`rounded-full px-3 py-1 font-medium ${
                  met ? "bg-green-100 text-green-800" : "bg-slate-100 text-slate-600"
                }`}
              >
                {met ? "✓ " : ""}
                {rule.label}
              </li>
            );
          })}
        </ul>
      </div>

      <div className="rounded-lg border border-green-200 bg-green-50/60 p-4">
        <label htmlFor="orcid" className="mb-1 block font-semibold">
          ORCID iD <span className="font-normal text-green-800">(recommended)</span>
        </label>
        <p id="orcid-help" className="mb-3 text-sm text-slate-600">
          Your ORCID iD links your IJKRI articles to your research record and is
          shown on every paper you publish. No ORCID yet?{" "}
          <a
            href="https://orcid.org/register"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-green-800 underline"
          >
            Get one free
          </a>
          .
        </p>
        <input
          id="orcid"
          name="orcid"
          type="text"
          autoComplete="off"
          defaultValue={values.orcid}
          aria-describedby="orcid-help"
          className={`${inputClass} bg-white`}
          placeholder="0000-0002-1825-0097"
        />
      </div>

      <details className="rounded-lg border border-slate-200 p-4 [&_summary]:cursor-pointer">
        <summary className="font-semibold text-slate-800">
          Add profile details (optional — you can do this later)
        </summary>

        <div className="mt-5 grid gap-6 md:grid-cols-2">
          <div>
            <label htmlFor="affiliation" className="mb-2 block font-semibold">
              Institution or affiliation
            </label>
            <input
              id="affiliation"
              name="affiliation"
              type="text"
              autoComplete="organization"
              defaultValue={values.affiliation}
              className={inputClass}
              placeholder="University, company or organisation"
            />
          </div>

          <div>
            <label htmlFor="country" className="mb-2 block font-semibold">
              Country
            </label>
            <select
              id="country"
              name="country"
              autoComplete="country-name"
              defaultValue={values.country ?? ""}
              className={inputClass}
            >
              <option value="">Select country</option>
              {COUNTRIES.map((country) => (
                <option key={country} value={country}>
                  {country}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="phone" className="mb-2 block font-semibold">
              Phone number
            </label>
            <input
              id="phone"
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              defaultValue={values.phone}
              className={inputClass}
              placeholder="Include your country code, e.g. +44 20 7946 0000"
            />
          </div>
        </div>
      </details>

      <label className="flex items-start gap-3 rounded-lg border border-slate-200 p-4">
        <input type="checkbox" name="acceptedTerms" value="true" required className="mt-1" />
        <span className="text-sm leading-6 text-slate-700">
          I agree to the journal&apos;s{" "}
          <Link
            href="/publication-ethics"
            target="_blank"
            className="font-semibold text-amber-700 hover:underline"
          >
            publication ethics
          </Link>{" "}
          and policies.
        </span>
      </label>

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-lg bg-amber-500 px-6 py-3 font-bold text-slate-950 transition hover:bg-amber-400 disabled:cursor-wait disabled:opacity-60"
      >
        {pending ? "Creating your account…" : "Create Free Account"}
      </button>

      <p className="text-center text-xs text-slate-500">
        We&apos;ll email you a link to activate your account.
      </p>
    </form>
  );
}

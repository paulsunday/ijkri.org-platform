import { requireAnyRole } from "@/lib/auth/permissions";
import { AUTHOR_ROLES } from "@/lib/auth/role-groups";
import { COUNTRIES } from "@/lib/constants/countries";
import { HoneypotField } from "@/components/forms/honeypot-field";
import { TurnstileWidget } from "@/components/forms/turnstile-widget";

import { displayMoney } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { pendingManuscriptPrefix } from "@/lib/storage/manuscript-direct-upload";
import { isFreePublicationOffered } from "@/lib/submissions/publication-option";

import { SubmitManuscriptForm } from "./SubmitManuscriptForm";

type SubmitManuscriptPageProps = {
  searchParams: Promise<{ ref?: string }>;
};

export default async function SubmitManuscriptPage({
  searchParams,
}: SubmitManuscriptPageProps) {
  const user = await requireAnyRole(AUTHOR_ROLES);

  const { ref } = await searchParams;

  const journal = await prisma.journal.findUnique({
    where: { slug: "IJKRI" },
    select: {
      apcEnabled: true,
      freePublicationEnabled: true,
      apcAmount: true,
      articlePrice: true,
      currency: true,
    },
  });

  const offerFreePublication = journal
    ? isFreePublicationOffered(journal)
    : false;

  return (
    <main className="container mx-auto max-w-5xl px-6 py-12">
      <h1 className="mb-4 text-4xl font-bold">
        Submit Manuscript
      </h1>

      <p className="mb-8 text-gray-600">
        Submit your manuscript to the International Journal of Knowledge,
        Research and Innovation (IJKRI).
      </p>

      <SubmitManuscriptForm uploadPrefix={pendingManuscriptPrefix(user.id)}>

        {ref && (
          <input type="hidden" name="referralCode" value={ref} />
        )}

        <HoneypotField />

        {/* ===========================
            MANUSCRIPT DETAILS
        ============================ */}

        <div>
          <label
            htmlFor="title"
            className="mb-2 block font-medium"
          >
            Manuscript Title
          </label>

          <input
            id="title"
            type="text"
            name="title"
            required
            className="w-full rounded-lg border p-3"
            placeholder="Enter manuscript title"
          />
        </div>

        <div>
          <label
            htmlFor="abstract"
            className="mb-2 block font-medium"
          >
            Abstract
          </label>

          <textarea
            id="abstract"
            name="abstract"
            rows={8}
            required
            className="w-full rounded-lg border p-3"
            placeholder="Enter abstract"
          />
        </div>

        <div>
          <label
            htmlFor="keywords"
            className="mb-2 block font-medium"
          >
            Keywords
          </label>

          <input
            id="keywords"
            type="text"
            name="keywords"
            maxLength={600}
            className="w-full rounded-lg border p-3"
            placeholder="e.g. digital transformation, SMEs, innovation"
          />

          <p className="mt-1 text-sm text-gray-500">
            4–8 keywords separated by commas. They help readers find your
            article on Google and Google Scholar.
          </p>
        </div>

        <div>
          <label
            htmlFor="manuscriptType"
            className="mb-2 block font-medium"
          >
            Manuscript Type
          </label>

          <select
            id="manuscriptType"
            name="manuscriptType"
            required
            className="w-full rounded-lg border p-3"
          >
            <option value="">
              Select manuscript type
            </option>

            <option value="Research Article">
              Research Article
            </option>

            <option value="Review Article">
              Review Article
            </option>

            <option value="Short Communication">
              Short Communication
            </option>

            <option value="Case Study">
              Case Study
            </option>
          </select>
        </div>

        {/* ===========================
            AUTHORS
        ============================ */}

        <div className="rounded-xl border p-6 bg-gray-50 space-y-6">
          <h2 className="text-2xl font-semibold">
            Authors
          </h2>

          <p className="text-sm text-gray-600">
            Enter all authors exactly as they should appear in the published article.
            The first author should be the corresponding author. Write each name as
            &quot;Surname, Given Name&quot; (e.g. &quot;Claessens, Lieve&quot;) so citations
            show the surname correctly.
          </p>

          {/* Author 1 */}

          <div className="rounded-lg border bg-white p-5 space-y-4">

            <h3 className="font-semibold">
              Author 1 (Corresponding Author)
            </h3>

            <div>
              <label className="mb-1 block font-medium">
                Full Name
              </label>

              <input
                name="authorName[]"
                required
                className="w-full rounded-lg border p-3"
                placeholder="Doe, John"
              />
            </div>

            <div>
              <label className="mb-1 block font-medium">
                Email
              </label>

              <input
                type="email"
                name="authorEmail[]"
                required
                className="w-full rounded-lg border p-3"
                placeholder="john@example.com"
              />
            </div>

            <div>
              <label className="mb-1 block font-medium">
                Affiliation
              </label>

              <input
                name="authorAffiliation[]"
                className="w-full rounded-lg border p-3"
                placeholder="Department, University"
              />
            </div>

            <div>
              <label className="mb-1 block font-medium">
                Country
              </label>

              <select
                name="authorCountry[]"
                defaultValue=""
                className="w-full rounded-lg border p-3"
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
              <label className="mb-1 block font-medium">
                ORCID
              </label>

              <input
                name="authorOrcid[]"
                className="w-full rounded-lg border p-3"
                placeholder="0000-0000-0000-0000"
              />
            </div>

          </div>

          {/* Author 2 */}

          <div className="rounded-lg border bg-white p-5 space-y-4">

            <h3 className="font-semibold">
              Author 2 (Optional)
            </h3>

            <div>
              <label className="mb-1 block font-medium">
                Full Name
              </label>

              <input
                name="authorName[]"
                className="w-full rounded-lg border p-3"
              />
            </div>

            <div>
              <label className="mb-1 block font-medium">
                Email
              </label>

              <input
                type="email"
                name="authorEmail[]"
                className="w-full rounded-lg border p-3"
              />
            </div>

            <div>
              <label className="mb-1 block font-medium">
                Affiliation
              </label>

              <input
                name="authorAffiliation[]"
                className="w-full rounded-lg border p-3"
              />
            </div>

            <div>
              <label className="mb-1 block font-medium">
                Country
              </label>

              <select
                name="authorCountry[]"
                defaultValue=""
                className="w-full rounded-lg border p-3"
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
              <label className="mb-1 block font-medium">
                ORCID
              </label>

              <input
                name="authorOrcid[]"
                className="w-full rounded-lg border p-3"
              />
            </div>

          </div>

          {/* Author 3 */}

          <div className="rounded-lg border bg-white p-5 space-y-4">

            <h3 className="font-semibold">
              Author 3 (Optional)
            </h3>

            <div>
              <label className="mb-1 block font-medium">
                Full Name
              </label>

              <input
                name="authorName[]"
                className="w-full rounded-lg border p-3"
              />
            </div>

            <div>
              <label className="mb-1 block font-medium">
                Email
              </label>

              <input
                type="email"
                name="authorEmail[]"
                className="w-full rounded-lg border p-3"
              />
            </div>

            <div>
              <label className="mb-1 block font-medium">
                Affiliation
              </label>

              <input
                name="authorAffiliation[]"
                className="w-full rounded-lg border p-3"
              />
            </div>

            <div>
              <label className="mb-1 block font-medium">
                Country
              </label>

              <select
                name="authorCountry[]"
                defaultValue=""
                className="w-full rounded-lg border p-3"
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
              <label className="mb-1 block font-medium">
                ORCID
              </label>

              <input
                name="authorOrcid[]"
                className="w-full rounded-lg border p-3"
              />
            </div>

          </div>

        </div>

        {/* ===========================
            MANUSCRIPT FILE
        ============================ */}

        <div className="space-y-2">

          <label
            htmlFor="manuscriptFile"
            className="block font-medium"
          >
            Manuscript File
          </label>

          <input
            id="manuscriptFile"
            name="manuscriptFile"
            type="file"
            accept=".pdf,.doc,.docx"
            required
            className="block w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm file:mr-4 file:rounded-md file:border-0 file:bg-black file:px-4 file:py-2 file:font-semibold file:text-white hover:file:bg-gray-800"
          />

          <p className="text-sm text-gray-500">
            Upload PDF, DOC or DOCX. Maximum size: 20 MB.
          </p>

        </div>

        {/* ===========================
            PUBLICATION OPTION
        ============================ */}

        {journal && offerFreePublication ? (
          <fieldset className="space-y-4 rounded-xl border p-6">
            <legend className="px-1 text-2xl font-semibold">
              Publication option
            </legend>

            <p className="text-sm text-gray-600">
              Choose how your article is published if it is accepted. Peer
              review is the same for both options.
            </p>

            <label className="flex cursor-pointer items-start gap-3 rounded-lg border p-4 has-[:checked]:border-amber-500 has-[:checked]:bg-amber-50">
              <input
                type="radio"
                name="publicationOption"
                value="OPEN_ACCESS"
                defaultChecked
                required
                className="mt-1"
              />
              <span>
                <span className="block font-semibold">
                  Open access: {displayMoney(journal.apcAmount, journal.currency)}{" "}
                  APC on acceptance
                </span>
                <span className="mt-1 block text-sm text-gray-600">
                  Anyone can read and download your article free, under a
                  CC BY licence. Open access articles are read and cited
                  more.
                </span>
              </span>
            </label>

            <label className="flex cursor-pointer items-start gap-3 rounded-lg border p-4 has-[:checked]:border-amber-500 has-[:checked]:bg-amber-50">
              <input
                type="radio"
                name="publicationOption"
                value="FREE_PUBLICATION"
                className="mt-1"
              />
              <span>
                <span className="block font-semibold">
                  Free publication: no APC
                </span>
                <span className="mt-1 block text-sm text-gray-600">
                  You pay nothing to publish. The abstract stays free for
                  everyone, and readers buy the full text (
                  {displayMoney(journal.articlePrice, journal.currency)} per
                  article) or read it with a subscription.
                </span>
              </span>
            </label>
          </fieldset>
        ) : null}

        {/* ===========================
            DECLARATIONS
        ============================ */}

        <div className="rounded-xl border p-6 bg-gray-50 space-y-4">
          <h2 className="text-2xl font-semibold">
            Declarations
          </h2>

          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              name="declarationOriginalWork"
              required
              className="mt-1"
            />
            <span>
              This manuscript is original work and has not
              been published elsewhere, in whole or in part.
            </span>
          </label>

          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              name="declarationNotUnderReview"
              required
              className="mt-1"
            />
            <span>
              This manuscript is not currently under review
              at another journal.
            </span>
          </label>

          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              name="declarationConflictOfInterest"
              required
              className="mt-1"
            />
            <span>
              I have disclosed any competing or conflicting
              interests relevant to this manuscript (financial,
              professional, or personal), either here or in the
              cover letter.
            </span>
          </label>

          <div className="space-y-2">
            <p className="font-medium">
              Ethics approval
            </p>

            <label className="flex items-start gap-3">
              <input
                type="radio"
                name="declarationEthicsApproval"
                value="OBTAINED"
                required
                className="mt-1"
              />
              <span>
                This study required ethics approval, and we
                obtained it.
              </span>
            </label>

            <label className="flex items-start gap-3">
              <input
                type="radio"
                name="declarationEthicsApproval"
                value="NOT_APPLICABLE"
                required
                className="mt-1"
              />
              <span>
                This study did not require ethics approval.
              </span>
            </label>
          </div>

          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              name="declarationPolicyConsent"
              required
              className="mt-1"
            />
            <span>
              I have read and agree to the journal&apos;s{" "}
              <a
                href="/author-guidelines"
                target="_blank"
                className="underline"
              >
                author guidelines
              </a>{" "}
              and{" "}
              <a
                href="/publication-ethics"
                target="_blank"
                className="underline"
              >
                publication ethics policy
              </a>
              .
            </span>
          </label>
        </div>

        <TurnstileWidget />
      </SubmitManuscriptForm>
    </main>
  );
}
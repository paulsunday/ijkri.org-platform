/*
 * DOI checks for article forms, so placeholders such as "10.xxxxxx" or
 * "DOI********" can never be saved and shown to readers.
 */

// 10.<4-9 digit registrant>/<suffix>, e.g. 10.1108/IJOEM-01-2026-0042
const DOI_PATTERN = /^10\.\d{4,9}\/\S+$/;

// Runs of x, X or * are template placeholders, not real DOIs.
const PLACEHOLDER_PATTERN = /[xX]{3,}|\*|\.\.\./;

/**
 * Returns a clean DOI ("10.xxxx/yyy" form) or null when blank. Accepts
 * pasted "https://doi.org/..." links and "doi:" prefixes. Throws with a
 * reader-friendly message if the value isn't a real DOI.
 */
export function normalizeDoi(input: string | null | undefined): string | null {
  const value = (input ?? "")
    .trim()
    .replace(/^https?:\/\/(dx\.)?doi\.org\//i, "")
    .replace(/^doi:\s*/i, "")
    .trim();

  if (!value) return null;

  if (PLACEHOLDER_PATTERN.test(value) || !DOI_PATTERN.test(value)) {
    throw new Error(
      `"${input}" is not a valid DOI. Enter the full registered DOI (for example 10.1234/ijkri.2026.0001), or leave it blank until one is assigned.`,
    );
  }

  return value;
}

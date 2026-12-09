/*
 * ORCID iDs are 16 characters (0000-0002-1825-0097); the last one is an
 * ISO 7064 11-2 check digit (0-9 or X). Users paste them in many forms,
 * including the full https://orcid.org/... link.
 */

const ORCID_SHAPE = /^(\d{4})-?(\d{4})-?(\d{4})-?(\d{3}[\dX])$/;

function checkDigit(baseDigits: string): string {
  let total = 0;

  for (const digit of baseDigits) {
    total = (total + Number(digit)) * 2;
  }

  const result = (12 - (total % 11)) % 11;

  return result === 10 ? "X" : String(result);
}

/**
 * The iD as 0000-0000-0000-000X, or null when the value is not a valid
 * ORCID iD (wrong shape or failed check digit).
 */
export function normalizeOrcidInput(value: string | null | undefined): string | null {
  const cleaned = (value ?? "")
    .trim()
    .replace(/^https?:\/\/(www\.)?orcid\.org\//i, "")
    .replace(/\s+/g, "")
    .toUpperCase();

  const match = cleaned.match(ORCID_SHAPE);

  if (!match) return null;

  const compact = match.slice(1).join("");

  if (checkDigit(compact.slice(0, 15)) !== compact[15]) return null;

  return `${match[1]}-${match[2]}-${match[3]}-${match[4]}`;
}

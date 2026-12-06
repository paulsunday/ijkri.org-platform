/*
 * Search-engine helpers for published articles. Abstracts arrive as
 * pasted text or HTML and often start with "ABSTRACT" and end with a
 * "Keywords: a; b; c" line, so these clean them up for snippets and
 * pull the keywords out when none were saved on the article.
 */

const LEADING_LABEL = /^\s*(abstract|summary)\s*[:.\-–—]?\s*/i;
const KEYWORDS_LINE = /\b(?:key\s*words?|index\s+terms)\s*[:\-–—]\s*([\s\S]+)$/i;
// Sections that can follow the keyword list in a pasted abstract.
const AFTER_KEYWORDS =
  /\b(?:jel\s+classification|jel\s+codes?|paper\s+type|article\s+type|introduction)\b[\s\S]*$/i;

function decodeEntities(value: string): string {
  return value
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">");
}

/** Plain text of an abstract (HTML removed, whitespace collapsed). */
export function abstractToText(abstract: string): string {
  return decodeEntities(abstract.replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Abstract text for search snippets and structured data: no leading
 * "ABSTRACT" label and no trailing keyword list.
 */
export function cleanAbstractText(abstract: string): string {
  return abstractToText(abstract)
    .replace(LEADING_LABEL, "")
    .replace(KEYWORDS_LINE, "")
    .trim();
}

/** Keywords listed in the abstract ("Keywords: a; b, c"), if any. */
export function extractAbstractKeywords(abstract: string): string[] {
  const match = abstractToText(abstract).match(KEYWORDS_LINE);

  if (!match) return [];

  const seen = new Set<string>();

  return match[1]
    .replace(AFTER_KEYWORDS, "")
    .split(/[;,•·|]/)
    .map((item) => item.replace(/\.$/, "").replace(/\s+/g, " ").trim())
    .filter((item) => item.length >= 2 && item.length <= 60)
    .filter((item) => {
      const key = item.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 12);
}

/** A meta description of at most `max` characters, cut at a word. */
export function articleMetaDescription(abstract: string, max = 160): string {
  const text = cleanAbstractText(abstract);

  if (text.length <= max) return text;

  const cut = text.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");

  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[\s,;:.]+$/, "")}…`;
}

/** Saved keywords, or ones found in the abstract when none are saved. */
export function articleKeywords(
  savedKeywords: string[],
  abstract: string,
): string[] {
  const saved = savedKeywords.map((item) => item.trim()).filter(Boolean);

  return saved.length > 0 ? saved : extractAbstractKeywords(abstract);
}

/** Parses a comma/semicolon separated keyword field from a form. */
export function parseKeywordInput(value: string): string[] {
  const seen = new Set<string>();

  return value
    .split(/[;,\n]/)
    .map((item) => item.replace(/\s+/g, " ").trim())
    .filter((item) => item.length >= 2 && item.length <= 60)
    .filter((item) => {
      const key = item.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 12);
}

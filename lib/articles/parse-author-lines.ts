import { normalizeOrcidInput } from "@/lib/orcid/validate";

export type ParsedAuthor = {
  fullName: string;
  affiliation: string | null;
  country: string | null;
  email: string | null;
  orcid: string | null;
  isCorresponding: boolean;
  sortOrder: number;
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Parses the "Authors" box of Admin → Upload & publish: one author per
 * line, as `Name | Affiliation | Country | email | ORCID` (only the name
 * is required; an invalid ORCID is dropped). A trailing `*` on the name marks the corresponding author;
 * with none marked, the first author is corresponding.
 */
export function parseAuthorLines(value: string): ParsedAuthor[] {
  const authors = value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, index) => {
      const [rawName = "", affiliation = "", country = "", email = "", orcid = ""] = line
        .split("|")
        .map((part) => part.trim());

      const isCorresponding = rawName.endsWith("*");
      const fullName = rawName.replace(/\*+$/, "").trim();

      return {
        fullName,
        affiliation: affiliation || null,
        country: country || null,
        email: EMAIL.test(email) ? email.toLowerCase() : null,
        orcid: normalizeOrcidInput(orcid),
        isCorresponding,
        sortOrder: index,
      };
    })
    .filter((author) => author.fullName.length >= 2);

  if (authors.length > 0 && !authors.some((author) => author.isCorresponding)) {
    authors[0].isCorresponding = true;
  }

  return authors.map((author, index) => ({ ...author, sortOrder: index }));
}

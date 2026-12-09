import { describe, expect, it } from "vitest";

import { isDirectArticlePdfUrl } from "@/lib/storage/direct-article-upload";

import { parseAuthorLines } from "./parse-author-lines";

describe("parseAuthorLines", () => {
  it("reads name, affiliation, country and email", () => {
    expect(
      parseAuthorLines(
        "Ada Obi | University of Nigeria | Nigeria | ADA@unn.edu.ng | https://orcid.org/0000-0002-1825-0097",
      ),
    ).toEqual([
      {
        fullName: "Ada Obi",
        affiliation: "University of Nigeria",
        country: "Nigeria",
        email: "ada@unn.edu.ng",
        orcid: "0000-0002-1825-0097",
        isCorresponding: true,
        sortOrder: 0,
      },
    ]);
  });

  it("uses the starred author as corresponding and skips blank lines", () => {
    const authors = parseAuthorLines("A. One\n\nB. Two*\nC. Three | | | not-an-email");

    expect(authors.map((a) => [a.fullName, a.isCorresponding, a.sortOrder])).toEqual([
      ["A. One", false, 0],
      ["B. Two", true, 1],
      ["C. Three", false, 2],
    ]);
    expect(authors[2].email).toBeNull();
  });
});

describe("isDirectArticlePdfUrl", () => {
  it("accepts only our public Blob folder", () => {
    expect(
      isDirectArticlePdfUrl(
        "https://abc.public.blob.vercel-storage.com/publications/direct/x-AbC.pdf",
      ),
    ).toBe(true);
    expect(isDirectArticlePdfUrl("https://evil.example/publications/direct/x.pdf")).toBe(false);
    expect(
      isDirectArticlePdfUrl("https://abc.public.blob.vercel-storage.com/other/x.pdf"),
    ).toBe(false);
  });
});

import { describe, expect, it } from "vitest";

import { rankRelatedArticles } from "./related-articles";

const make = (id: string, title: string, keywords: string[] = [], issueId = "i1") => ({
  id,
  title,
  keywords,
  issueId,
});

describe("rankRelatedArticles", () => {
  const current = make("a", "Employee motivation in hospitals", ["Human capital"]);

  it("puts shared keywords first, then shared topic words", () => {
    const result = rankRelatedArticles(current, [
      make("same-issue", "Betting regulation"),
      make("words", "Hospitals and supply chains", [], "i2"),
      make("keyword", "Banking outcomes", ["human capital"], "i2"),
    ]);

    expect(result.map((item) => item.id)).toEqual(["keyword", "words", "same-issue"]);
  });

  it("leaves out the article itself and respects the limit", () => {
    const result = rankRelatedArticles(current, [current, make("b", "B"), make("c", "C")], 1);

    expect(result.map((item) => item.id)).toEqual(["b"]);
  });
});

import { describe, expect, it } from "vitest";

import {
  articleKeywords,
  articleMetaDescription,
  cleanAbstractText,
  extractAbstractKeywords,
  parseKeywordInput,
} from "./article-seo";

const abstract =
  "<p>ABSTRACT This study examined the effect of business analysis on firm performance.</p>" +
  "<p><strong>Keywords:</strong> Business analysis; Organisational performance, Oil &amp; gas; Nigeria.</p>";

describe("cleanAbstractText", () => {
  it("drops the leading label and the keyword list", () => {
    expect(cleanAbstractText(abstract)).toBe(
      "This study examined the effect of business analysis on firm performance.",
    );
    expect(cleanAbstractText("Abstract. Text here")).toBe("Text here");
  });

  it("leaves abstracts without labels alone", () => {
    expect(cleanAbstractText("Universities are workplaces.")).toBe(
      "Universities are workplaces.",
    );
  });
});

describe("extractAbstractKeywords", () => {
  it("splits keywords on ; and ,", () => {
    expect(extractAbstractKeywords(abstract)).toEqual([
      "Business analysis",
      "Organisational performance",
      "Oil & gas",
      "Nigeria",
    ]);
  });

  it("stops at a following JEL section", () => {
    expect(
      extractAbstractKeywords("Text. Key words: FDI, growth JEL Classification: F21"),
    ).toEqual(["FDI", "growth"]);
  });

  it("returns nothing when there is no keyword line", () => {
    expect(extractAbstractKeywords("Plain abstract.")).toEqual([]);
  });
});

describe("articleKeywords", () => {
  it("prefers saved keywords", () => {
    expect(articleKeywords(["Saved"], abstract)).toEqual(["Saved"]);
    expect(articleKeywords([], abstract)).toHaveLength(4);
  });
});

describe("articleMetaDescription", () => {
  it("cuts long text at a word with an ellipsis", () => {
    const text = `${"word ".repeat(60)}end`;
    const result = articleMetaDescription(text);
    expect(result.length).toBeLessThanOrEqual(160);
    expect(result.endsWith("word…")).toBe(true);
  });
});

describe("parseKeywordInput", () => {
  it("dedupes and trims", () => {
    expect(parseKeywordInput("SMEs, smes; HR flexibility\nNigeria, x")).toEqual([
      "SMEs",
      "HR flexibility",
      "Nigeria",
    ]);
  });
});

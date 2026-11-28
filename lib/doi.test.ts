import { describe, expect, it } from "vitest";

import { normalizeDoi } from "./doi";

describe("normalizeDoi", () => {
  it("accepts real DOIs and strips link prefixes", () => {
    expect(normalizeDoi("10.1108/IJOEM-01-2026-0042")).toBe("10.1108/IJOEM-01-2026-0042");
    expect(normalizeDoi("https://doi.org/10.1080/23311975.2026.2644675")).toBe(
      "10.1080/23311975.2026.2644675",
    );
    expect(normalizeDoi("doi: 10.1234/abc")).toBe("10.1234/abc");
  });

  it("treats blank as no DOI", () => {
    expect(normalizeDoi("")).toBeNull();
    expect(normalizeDoi("   ")).toBeNull();
    expect(normalizeDoi(null)).toBeNull();
  });

  it("rejects placeholders and malformed values", () => {
    for (const value of ["10.xxxxxx", "10.1108xxxxxx", "10.xxxx/xxxxx", "DOI********", "pending", "10.12/abc"]) {
      expect(() => normalizeDoi(value)).toThrow("is not a valid DOI");
    }
  });
});

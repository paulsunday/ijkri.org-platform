import { describe, expect, it } from "vitest";

import { normalizeOrcidInput } from "./validate";

describe("normalizeOrcidInput", () => {
  it("accepts valid iDs in common forms", () => {
    expect(normalizeOrcidInput("0000-0002-1825-0097")).toBe("0000-0002-1825-0097");
    expect(normalizeOrcidInput("https://orcid.org/0000-0002-1694-233x")).toBe(
      "0000-0002-1694-233X",
    );
    expect(normalizeOrcidInput("0000000218250097")).toBe("0000-0002-1825-0097");
  });

  it("rejects bad check digits and shapes", () => {
    expect(normalizeOrcidInput("0000-0002-1825-0098")).toBeNull();
    expect(normalizeOrcidInput("1234")).toBeNull();
    expect(normalizeOrcidInput("")).toBeNull();
  });
});

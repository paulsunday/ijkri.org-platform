import { describe, expect, it } from "vitest";

import { parseNairaPayout } from "./payout-amount";

describe("parseNairaPayout", () => {
  it("reads plain, comma-separated and ₦-prefixed amounts", () => {
    expect(parseNairaPayout("80000")).toBe(80000);
    expect(parseNairaPayout("₦80,000.50")).toBe(80000.5);
  });

  it("rejects empty, zero, negative and malformed amounts", () => {
    for (const bad of [null, "", "0", "-5", "abc", "1.234"]) {
      expect(() => parseNairaPayout(bad)).toThrow();
    }
  });

  it("rejects implausibly large amounts", () => {
    expect(() => parseNairaPayout("60000000")).toThrow();
  });
});

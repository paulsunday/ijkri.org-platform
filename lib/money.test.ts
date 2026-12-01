import { describe, expect, it } from "vitest";

import { displayMoney } from "./money";

describe("displayMoney", () => {
  it("shows dollars with a $ sign by default", () => {
    expect(displayMoney(97)).toBe("$97.00");
    expect(displayMoney("2", "USD")).toBe("$2.00");
    expect(displayMoney(1234.5, "usd")).toBe("$1,234.50");
  });

  it("shows Naira with the ₦ sign", () => {
    expect(displayMoney(155200, "NGN")).toBe("₦155,200");
  });
});

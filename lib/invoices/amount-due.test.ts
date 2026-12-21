import { describe, expect, it } from "vitest";

import { Prisma } from "@/lib/generated/prisma";

import { invoiceAmountDue, invoiceDiscount } from "./amount-due";

const d = (value: number | string) => new Prisma.Decimal(value);

describe("invoice amount due", () => {
  it("is the full APC without a discount", () => {
    const invoice = { amount: d(97), waivedAmount: null, status: "PENDING" };

    expect(invoiceDiscount(invoice)).toBeNull();
    expect(invoiceAmountDue(invoice).toFixed(2)).toBe("97.00");
  });

  it("takes a discount off an unpaid invoice", () => {
    const invoice = { amount: d(97), waivedAmount: d(10), status: "PENDING" };

    expect(invoiceDiscount(invoice)?.toFixed(2)).toBe("10.00");
    expect(invoiceAmountDue(invoice).toFixed(2)).toBe("87.00");
  });

  it("treats a fully waived invoice as nothing due, not a discount", () => {
    const invoice = { amount: d(97), waivedAmount: d(97), status: "WAIVED" };

    expect(invoiceDiscount(invoice)).toBeNull();
    expect(invoiceAmountDue(invoice).toFixed(2)).toBe("0.00");
  });
});

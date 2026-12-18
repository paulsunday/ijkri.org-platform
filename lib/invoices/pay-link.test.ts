import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  invoicePayPath,
  invoicePayToken,
  invoicePayUrl,
  isInvoicePayable,
  isPayLinkReference,
  isValidInvoicePayToken,
} from "./pay-link";

describe("invoice pay links", () => {
  const original = process.env.AUTH_SECRET;

  beforeEach(() => {
    process.env.AUTH_SECRET = "test-secret";
  });

  afterEach(() => {
    process.env.AUTH_SECRET = original;
  });

  it("accepts the token it issued for that invoice only", () => {
    const token = invoicePayToken("inv1");

    expect(isValidInvoicePayToken("inv1", token)).toBe(true);
    expect(isValidInvoicePayToken("inv2", token)).toBe(false);
    expect(isValidInvoicePayToken("inv1", `${token}x`)).toBe(false);
    expect(isValidInvoicePayToken("inv1", "")).toBe(false);
    expect(isValidInvoicePayToken("inv1", undefined)).toBe(false);
  });

  it("rejects tokens signed with another secret", () => {
    const token = invoicePayToken("inv1");
    process.env.AUTH_SECRET = "other-secret";

    expect(isValidInvoicePayToken("inv1", token)).toBe(false);
  });

  it("builds a full URL carrying the token", () => {
    const url = new URL(invoicePayUrl("https://ijkri.org/", "inv1"));

    expect(url.pathname).toBe("/pay/invoice/inv1");
    expect(isValidInvoicePayToken("inv1", url.searchParams.get("t"))).toBe(true);
    expect(invoicePayPath("inv1")).toBe(`${url.pathname}${url.search}`);
  });

  it("only offers payment for open invoices", () => {
    expect(isInvoicePayable("PENDING")).toBe(true);
    expect(isInvoicePayable("OVERDUE")).toBe(true);
    for (const status of ["PAID", "WAIVED", "PARTIALLY_WAIVED", "VOID"]) {
      expect(isInvoicePayable(status)).toBe(false);
    }
  });

  it("tells pay-link payments apart from account payments", () => {
    expect(isPayLinkReference("APCLINK-APC-2026-1-abc")).toBe(true);
    expect(isPayLinkReference("APC-APC-2026-1-abc")).toBe(false);
  });
});

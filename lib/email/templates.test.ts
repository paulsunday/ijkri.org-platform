import { describe, expect, it } from "vitest";

import { invoiceCopyEmail, manuscriptReceivedEmail } from "./templates";

describe("manuscriptReceivedEmail", () => {
  it("includes the manuscript ID, title, and submission link in both formats", () => {
    const result = manuscriptReceivedEmail({
      authorName: "Jane Doe",
      journalName: "International Journal of Knowledge, Research and Innovation",
      manuscriptTitle: "A Study of Something Important",
      manuscriptDisplayId: "IJKRI-2026-007",
      submissionUrl: "https://ijkri.org/author/submissions/abc123",
    });

    expect(result.subject).toContain("IJKRI-2026-007");
    expect(result.text).toContain("IJKRI-2026-007");
    expect(result.text).toContain("A Study of Something Important");
    expect(result.text).toContain(
      "https://ijkri.org/author/submissions/abc123",
    );
    expect(result.html).toContain("IJKRI-2026-007");
    expect(result.html).toContain(
      "https://ijkri.org/author/submissions/abc123",
    );
  });

  it("escapes HTML-sensitive characters in the title", () => {
    const result = manuscriptReceivedEmail({
      authorName: "Jane Doe",
      journalName: "IJKRI",
      manuscriptTitle: "<script>alert(1)</script>",
      manuscriptDisplayId: "IJKRI-2026-008",
      submissionUrl: "https://ijkri.org/author/submissions/abc123",
    });

    expect(result.html).not.toContain("<script>alert(1)</script>");
    expect(result.html).toContain("&lt;script&gt;");
  });
});

describe("invoiceCopyEmail", () => {
  const input = {
    journalName: "IJKRI",
    manuscriptTitle: "Costs & <b>benefits</b>",
    invoiceNumber: "APC-2026-1216-ABC123",
    amount: "97.00",
    currency: "USD",
    dueDate: "23 December 2026",
    addresseeName: "Victor Ifeanyi Eneh",
    payUrl: "https://ijkri.org/pay/invoice/inv1?t=sig",
    contactUrl: "https://ijkri.org/contact",
    hasAttachment: true,
  };

  it("states the amount, due date and how to pay", () => {
    const result = invoiceCopyEmail(input);

    expect(result.subject).toContain("APC-2026-1216-ABC123");
    for (const body of [result.text, result.html]) {
      expect(body).toContain("$97.00");
      expect(body).toContain("23 December 2026");
      expect(body).toContain("Paystack");
      expect(body).toContain("https://ijkri.org/pay/invoice/inv1?t=sig");
      expect(body).toContain("Dear Victor Ifeanyi Eneh,");
      expect(body).toContain("attached as a PDF");
    }
    expect(result.html).not.toContain("<b>benefits</b>");
  });

  it("does not promise an attachment that is missing", () => {
    const result = invoiceCopyEmail({ ...input, hasAttachment: false });

    expect(result.text).not.toContain("attached");
    expect(result.html).not.toContain("attached");
  });

  it("falls back to contacting the journal when there is no pay link", () => {
    const result = invoiceCopyEmail({ ...input, payUrl: null });

    for (const body of [result.text, result.html]) {
      expect(body).toContain("contact the journal");
      expect(body).not.toContain("/pay/invoice/");
    }
  });

  it("adds bank transfer details when the journal offers them", () => {
    const result = invoiceCopyEmail({
      ...input,
      bankTransferDetails: "Bank: Example Bank\nAccount: 0000000000",
    });

    for (const body of [result.text, result.html]) {
      expect(body).toContain("Or pay by bank transfer");
      expect(body).toContain("Example Bank");
      expect(body).toContain("APC-2026-1216-ABC123");
    }
  });

  it("leaves bank transfer out when no details are set", () => {
    const result = invoiceCopyEmail(input);

    expect(result.text).not.toContain("bank transfer");
  });
});

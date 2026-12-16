import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Prisma } from "@/lib/generated/prisma";

import { createApcInvoice } from "./create-apc-invoice";

describe("createApcInvoice", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-28T10:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("uses the journal's due days and adds the corresponding author", async () => {
    const create = vi.fn(async ({ data }) => data);
    const tx = {
      submission: {
        findUnique: vi.fn(async () => ({
          id: "sub1",
          journalId: "j1",
          authorId: "admin1",
          invoice: null,
          author: { email: "admin@x.com" },
          submissionAuthors: [{ email: "author@x.com" }],
          journal: {
            id: "j1",
            apcAmount: new Prisma.Decimal(97),
            currency: "USD",
            isActive: true,
            invoiceCopyEmails: ["admin@x.com"],
            invoiceDueDays: 7,
          },
        })),
      },
      invoice: { create },
    } as unknown as Prisma.TransactionClient;

    await createApcInvoice(tx, "sub1");

    const data = create.mock.calls[0][0].data;
    expect(data.dueAt.toISOString()).toBe("2027-01-04T10:00:00.000Z");
    expect(data.recipientEmails).toEqual(["author@x.com"]);
  });
});

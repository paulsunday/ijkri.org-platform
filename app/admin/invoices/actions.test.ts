import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireRole: vi.fn(),
  findUnique: vi.fn(),
  update: vi.fn(),
  log: vi.fn(),
  emailInvoice: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/permissions", () => ({
  requireAnyActionRole: mocks.requireRole,
}));
vi.mock("@/lib/auth/role-groups", () => ({ ADMIN_ROLES: ["ADMIN"] }));
vi.mock("@/lib/logger", () => ({ logger: { error: vi.fn() } }));
vi.mock("@/lib/agreements/send-agreement", () => ({
  sendPublicationAgreement: vi.fn(),
}));
vi.mock("@/lib/invoices/email-invoice", () => ({
  emailInvoice: mocks.emailInvoice,
}));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    invoice: { findUnique: mocks.findUnique, update: mocks.update },
    activityLog: { create: mocks.log },
    $transaction: vi.fn((steps: Promise<unknown>[]) => Promise.all(steps)),
  },
}));

import { updateInvoiceRecipients } from "./actions";

const IDLE = { success: false, message: "" };

function form(recipientEmails: string, intent: string) {
  const data = new FormData();
  data.set("invoiceId", "inv1");
  data.set("recipientEmails", recipientEmails);
  data.set("intent", intent);
  return data;
}

describe("updateInvoiceRecipients", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireRole.mockResolvedValue({ id: "admin1" });
    mocks.findUnique.mockResolvedValue({
      id: "inv1",
      invoiceNumber: "APC-1",
      status: "PENDING",
      submissionId: "sub1",
      recipientEmails: [],
      user: { id: "admin1", email: "admin@x.com" },
    });
    mocks.emailInvoice.mockImplementation(async ({ to }) => ({
      sent: to,
      failed: [],
    }));
  });

  it("saves without emailing anyone", async () => {
    const result = await updateInvoiceRecipients(
      IDLE,
      form("author@x.com", "save"),
    );

    expect(result.success).toBe(true);
    expect(mocks.update.mock.calls[0][0].data).toEqual({
      recipientEmails: ["author@x.com"],
    });
    expect(mocks.emailInvoice).not.toHaveBeenCalled();
  });

  it("emails the submitting account and the added address once each", async () => {
    await updateInvoiceRecipients(
      IDLE,
      form("author@x.com\nADMIN@x.com", "send"),
    );

    expect(mocks.emailInvoice).toHaveBeenCalledWith({
      invoiceId: "inv1",
      to: ["admin@x.com", "author@x.com"],
      sentById: "admin1",
    });
  });

  it("changes nothing when an address is invalid", async () => {
    const result = await updateInvoiceRecipients(IDLE, form("oops", "send"));

    expect(result.success).toBe(false);
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.emailInvoice).not.toHaveBeenCalled();
  });

  it("refuses a settled invoice", async () => {
    mocks.findUnique.mockResolvedValue({
      ...(await mocks.findUnique()),
      status: "PAID",
    });

    const result = await updateInvoiceRecipients(
      IDLE,
      form("author@x.com", "send"),
    );

    expect(result.success).toBe(false);
    expect(mocks.emailInvoice).not.toHaveBeenCalled();
  });

  it("refuses a user who is not an administrator", async () => {
    mocks.requireRole.mockRejectedValue(new Error("Not allowed"));

    const result = await updateInvoiceRecipients(
      IDLE,
      form("author@x.com", "send"),
    );

    expect(result.success).toBe(false);
    expect(mocks.findUnique).not.toHaveBeenCalled();
  });
});

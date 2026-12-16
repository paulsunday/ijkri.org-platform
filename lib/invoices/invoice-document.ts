import type { Prisma } from "@/lib/generated/prisma";
import type { InvoiceDocumentData } from "@/lib/invoices/render-invoice";

/** Everything the invoice PDF needs. Shared by the download and the email. */
export const invoiceDocumentInclude = {
  journal: {
    select: {
      name: true,
      contactEmail: true,
      websiteUrl: true,
    },
  },
  submission: {
    select: {
      title: true,
    },
  },
  user: {
    select: {
      name: true,
      email: true,
      affiliation: true,
      country: true,
    },
  },
  payments: {
    orderBy: { createdAt: "desc" },
    take: 1,
  },
} satisfies Prisma.InvoiceInclude;

export type InvoiceForDocument = Prisma.InvoiceGetPayload<{
  include: typeof invoiceDocumentInclude;
}>;

export function buildInvoiceDocumentData(
  invoice: InvoiceForDocument,
): InvoiceDocumentData {
  const latestPayment = invoice.payments[0] ?? null;

  return {
    invoiceNumber: invoice.invoiceNumber,
    status: invoice.status,
    currency: invoice.currency,
    amount: invoice.amount.toNumber(),
    createdAt: invoice.createdAt,
    dueAt: invoice.dueAt,
    paidAt: invoice.paidAt,
    waivedAt: invoice.waivedAt,
    waivedAmount: invoice.waivedAmount ? invoice.waivedAmount.toNumber() : null,
    waivedReason: invoice.waivedReason,
    voidedAt: invoice.voidedAt,

    journalName: invoice.journal.name,
    journalContactEmail: invoice.journal.contactEmail,
    journalWebsiteUrl: invoice.journal.websiteUrl,

    billedToName: invoice.user.name,
    billedToEmail: invoice.user.email,
    billedToAffiliation: invoice.user.affiliation,
    billedToCountry: invoice.user.country,

    manuscriptTitle: invoice.submission?.title ?? "Article Processing Charge",

    latestPayment: latestPayment
      ? {
          reference:
            latestPayment.providerReference ?? latestPayment.internalReference,
          status: latestPayment.status,
          amount: latestPayment.amount.toNumber(),
          currency: latestPayment.currency,
          paidAt: latestPayment.paidAt,
          createdAt: latestPayment.createdAt,
          provider: latestPayment.provider,
        }
      : null,
  };
}

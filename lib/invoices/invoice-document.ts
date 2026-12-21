import type { Prisma } from "@/lib/generated/prisma";
import {
  invoicePayUrl,
  isInvoicePayable,
} from "@/lib/invoices/pay-link";
import {
  invoiceAmountDue,
  invoiceDiscount,
} from "@/lib/invoices/amount-due";
import type { InvoiceDocumentData } from "@/lib/invoices/render-invoice";

/** Everything the invoice PDF needs. Shared by the download and the email. */
export const invoiceDocumentInclude = {
  journal: {
    select: {
      name: true,
      contactEmail: true,
      websiteUrl: true,
      bankTransferDetails: true,
    },
  },
  submission: {
    select: {
      title: true,
      // The invoice is made out to the corresponding author, not to the
      // account that submitted the manuscript (often an editor or admin).
      submissionAuthors: {
        where: { isCorresponding: true },
        orderBy: { sortOrder: "asc" },
        take: 1,
        select: {
          fullName: true,
          email: true,
          affiliation: true,
          country: true,
        },
      },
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
  // Only completed payments: an abandoned or unfinished checkout isn't
  // money received and mustn't appear as "Amount Paid".
  payments: {
    where: { status: "PAID" },
    orderBy: { createdAt: "desc" },
    take: 1,
  },
} satisfies Prisma.InvoiceInclude;

export type InvoiceForDocument = Prisma.InvoiceGetPayload<{
  include: typeof invoiceDocumentInclude;
}>;

function invoicePayLink(invoiceId: string): string | null {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL;

  return appUrl ? invoicePayUrl(appUrl, invoiceId) : null;
}

export function buildInvoiceDocumentData(
  invoice: InvoiceForDocument,
): InvoiceDocumentData {
  const latestPayment = invoice.payments[0] ?? null;
  const correspondingAuthor = invoice.submission?.submissionAuthors[0];

  // Falls back to the submitting account only when the manuscript has no
  // corresponding author on record.
  const billedTo = correspondingAuthor
    ? {
        name: correspondingAuthor.fullName,
        email: correspondingAuthor.email,
        affiliation: correspondingAuthor.affiliation,
        country: correspondingAuthor.country,
      }
    : invoice.user;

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

    billedToName: billedTo.name,
    billedToEmail: billedTo.email,
    billedToAffiliation: billedTo.affiliation,
    billedToCountry: billedTo.country,

    manuscriptTitle: invoice.submission?.title ?? "Article Processing Charge",

    discountAmount: invoiceDiscount(invoice)?.toNumber() ?? null,
    amountDue: invoiceAmountDue(invoice).toNumber(),

    bankTransferDetails: isInvoicePayable(invoice.status)
      ? invoice.journal.bankTransferDetails?.trim() || null
      : null,

    payUrl: isInvoicePayable(invoice.status) ? invoicePayLink(invoice.id) : null,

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

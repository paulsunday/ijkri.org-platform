import "server-only";

import { invoiceCopyEmail } from "@/lib/email/templates";
import { sendEmail } from "@/lib/email/send-email";
import {
  buildInvoiceDocumentData,
  invoiceDocumentInclude,
} from "@/lib/invoices/invoice-document";
import {
  invoicePayUrl,
  isInvoicePayable,
} from "@/lib/invoices/pay-link";
import { invoiceAmountDue } from "@/lib/invoices/amount-due";
import { renderInvoicePdf } from "@/lib/invoices/render-invoice";
import { logger } from "@/lib/logger";
import { prisma } from "@/lib/prisma";

/**
 * Emails an invoice, with its PDF attached, to each address separately so
 * recipients don't see one another. One failed address doesn't stop the
 * rest, and the email still goes out if the PDF can't be rendered.
 */
export async function emailInvoice({
  invoiceId,
  to,
  sentById,
}: {
  invoiceId: string;
  to: string[];
  sentById: string;
}): Promise<{ sent: string[]; failed: string[] }> {
  if (to.length === 0) {
    return { sent: [], failed: [] };
  }

  const invoice = await prisma.invoice.findUniqueOrThrow({
    where: { id: invoiceId },
    include: invoiceDocumentInclude,
  });

  let attachments: { filename: string; content: Uint8Array }[] | undefined;

  try {
    attachments = [
      {
        filename: `invoice-${invoice.invoiceNumber}.pdf`,
        content: await renderInvoicePdf(buildInvoiceDocumentData(invoice)),
      },
    ];
  } catch (error) {
    logger.error("Invoice PDF could not be attached", error, {
      event: "INVOICE_EMAIL_PDF_FAILED",
      invoiceId,
    });
  }

  const appUrl = (
    process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
  ).replace(/\/+$/, "");

  const content = invoiceCopyEmail({
    journalName: invoice.journal.name,
    manuscriptTitle: invoice.submission.title,
    invoiceNumber: invoice.invoiceNumber,
    amount: invoiceAmountDue(invoice).toFixed(2),
    currency: invoice.currency,
    dueDate: invoice.dueAt
      ? invoice.dueAt.toLocaleDateString("en-GB", {
          day: "numeric",
          month: "long",
          year: "numeric",
        })
      : null,
    addresseeName:
      invoice.submission?.submissionAuthors[0]?.fullName ?? null,
    payUrl: isInvoicePayable(invoice.status)
      ? invoicePayUrl(appUrl, invoice.id)
      : null,
    bankTransferDetails: isInvoicePayable(invoice.status)
      ? invoice.journal.bankTransferDetails
      : null,
    contactUrl: `${appUrl}/contact`,
    hasAttachment: Boolean(attachments),
  });

  const sent: string[] = [];
  const failed: string[] = [];

  for (const recipient of to) {
    try {
      await sendEmail({ to: recipient, ...content, attachments });
      sent.push(recipient);
    } catch (error) {
      failed.push(recipient);
      logger.error("Invoice email failed", error, {
        event: "INVOICE_EMAIL_FAILED",
        invoiceId,
      });
    }
  }

  await prisma.activityLog.create({
    data: {
      userId: sentById,
      action: "UPDATE",
      entity: "Invoice",
      entityId: invoiceId,
      metadata: {
        event: "APC_INVOICE_EMAILED",
        invoiceNumber: invoice.invoiceNumber,
        sent,
        failed,
      },
    },
  });

  return { sent, failed };
}

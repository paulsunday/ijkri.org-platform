import { createHmac, timingSafeEqual } from "crypto";

/**
 * Signed "pay this invoice" links. An invoice is often paid by someone
 * who can't sign in to the account it belongs to (an admin may have
 * submitted the manuscript for the corresponding author), so the PDF and
 * email carry a link that opens the invoice and its Paystack checkout
 * without signing in. The signature stops anyone opening an invoice by
 * guessing its ID.
 */

/** Marks Paystack payments started from a pay link. */
export const PAY_LINK_REFERENCE_PREFIX = "APCLINK-";

function payLinkSecret(): string {
  const secret = process.env.AUTH_SECRET || process.env.BETTER_AUTH_SECRET;

  if (!secret) {
    throw new Error("AUTH_SECRET is not configured.");
  }

  return secret;
}

export function invoicePayToken(invoiceId: string): string {
  return createHmac("sha256", payLinkSecret())
    .update(`invoice-pay-link:${invoiceId}`)
    .digest("base64url");
}

export function isValidInvoicePayToken(
  invoiceId: string,
  token: string | null | undefined,
): boolean {
  if (!invoiceId || !token) {
    return false;
  }

  const expected = Buffer.from(invoicePayToken(invoiceId));
  const given = Buffer.from(token);

  return expected.length === given.length && timingSafeEqual(expected, given);
}

export function invoicePayPath(invoiceId: string): string {
  return `/pay/invoice/${encodeURIComponent(invoiceId)}?t=${invoicePayToken(invoiceId)}`;
}

export function invoicePayUrl(appUrl: string, invoiceId: string): string {
  return `${appUrl.replace(/\/+$/, "")}${invoicePayPath(invoiceId)}`;
}

export function isPayLinkReference(reference: string): boolean {
  return reference.startsWith(PAY_LINK_REFERENCE_PREFIX);
}

/** Only invoices still awaiting payment get a pay link. */
export function isInvoicePayable(status: string): boolean {
  return status === "PENDING" || status === "OVERDUE";
}

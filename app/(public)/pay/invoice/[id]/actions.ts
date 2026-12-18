"use server";

import { redirect } from "next/navigation";

import {
    PAY_LINK_REFERENCE_PREFIX,
    invoicePayPath,
    isInvoicePayable,
    isValidInvoicePayToken,
} from "@/lib/invoices/pay-link";
import { parseCheckoutCurrency } from "@/lib/payments/checkout-currency";
import { startInvoiceCheckout } from "@/lib/payments/start-invoice-checkout";
import { prisma } from "@/lib/prisma";

function getApplicationUrl() {
    const applicationUrl =
        process.env.NEXT_PUBLIC_APP_URL ??
        process.env.APP_URL ??
        process.env.NEXTAUTH_URL;

    if (!applicationUrl) {
        throw new Error(
            "Application URL is not configured. Add NEXT_PUBLIC_APP_URL to your environment variables.",
        );
    }

    return applicationUrl.replace(/\/$/, "");
}

/**
 * Starts a Paystack checkout from an invoice's signed pay link, for a
 * payer who can't sign in to the account the invoice belongs to.
 */
export async function payInvoiceFromLink(formData: FormData) {
    const invoiceId = String(formData.get("invoiceId") ?? "").trim();
    const token = String(formData.get("t") ?? "").trim();

    if (!isValidInvoicePayToken(invoiceId, token)) {
        throw new Error("This payment link is not valid.");
    }

    const invoice = await prisma.invoice.findUnique({
        where: { id: invoiceId },
        include: {
            user: { select: { email: true, isActive: true } },
            journal: { select: { ngnExchangeRate: true } },
            submission: {
                select: {
                    submissionAuthors: {
                        where: { isCorresponding: true },
                        orderBy: { sortOrder: "asc" },
                        take: 1,
                        select: { email: true },
                    },
                },
            },
        },
    });

    if (!invoice) {
        throw new Error("This payment link is not valid.");
    }

    if (!isInvoicePayable(invoice.status)) {
        redirect(invoicePayPath(invoice.id));
    }

    if (!invoice.user.isActive) {
        throw new Error(
            "This invoice can't be paid online. Contact the journal for help.",
        );
    }

    // Paystack sends its receipt to the corresponding author, who is
    // the one paying.
    const payerEmail =
        invoice.submission?.submissionAuthors[0]?.email?.trim().toLowerCase() ||
        invoice.user.email;

    const authorizationUrl = await startInvoiceCheckout({
        invoice,
        payerEmail,
        chosenCurrency: parseCheckoutCurrency(formData.get("currency")),
        referencePrefix: PAY_LINK_REFERENCE_PREFIX,
        callbackUrl: `${getApplicationUrl()}/api/paystack/callback`,
    });

    redirect(authorizationUrl);
}

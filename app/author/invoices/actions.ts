"use server";

import { redirect } from "next/navigation";

import { requireAnyRole } from "@/lib/auth/permissions";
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

export async function initializeInvoicePayment(
    formData: FormData,
) {
    const user = await requireAnyRole(["AUTHOR"]);

    const invoiceId = String(
        formData.get("invoiceId") ?? "",
    ).trim();

    if (!invoiceId) {
        throw new Error("Invoice ID is required.");
    }

    const invoice = await prisma.invoice.findFirst({
        where: {
            id: invoiceId,
            userId: user.id,
        },
        include: {
            user: {
                select: {
                    id: true,
                    email: true,
                    isActive: true,
                },
            },
            journal: {
                select: {
                    id: true,
                    name: true,
                    ngnExchangeRate: true,
                },
            },
            submission: {
                select: {
                    id: true,
                    title: true,
                },
            },
        },
    });

    if (!invoice) {
        throw new Error(
            "Invoice not found or you do not have permission to pay it.",
        );
    }

    if (!invoice.user.isActive) {
        throw new Error(
            "Your account is inactive. Contact the journal administrator.",
        );
    }

    if (invoice.status === "PAID") {
        redirect(`/author/invoices/${invoice.id}`);
    }

    if (
        invoice.status === "WAIVED" ||
        invoice.status === "VOID"
    ) {
        throw new Error(
            "This invoice is no longer payable.",
        );
    }

    if (invoice.status === "PARTIALLY_WAIVED") {
        throw new Error(
            "This invoice has been partially waived. Contact the journal administrator before making payment.",
        );
    }

    const authorizationUrl = await startInvoiceCheckout({
        invoice,
        payerEmail: invoice.user.email,
        chosenCurrency: parseCheckoutCurrency(formData.get("currency")),
        referencePrefix: "APC-",
        callbackUrl: `${getApplicationUrl()}/api/paystack/callback`,
    });

    redirect(authorizationUrl);
}
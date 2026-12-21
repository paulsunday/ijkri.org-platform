import { randomUUID } from "crypto";

import type { Prisma } from "@/lib/generated/prisma";
import {
    resolveCheckoutPrice,
    type CheckoutCurrency,
} from "@/lib/payments/checkout-currency";
import { initializePaystackPayment } from "@/lib/payments/initialize-payment";
import { prisma } from "@/lib/prisma";

export type CheckoutInvoice = {
    id: string;
    journalId: string;
    userId: string;
    invoiceNumber: string;
    amount: Prisma.Decimal;
    currency: Parameters<typeof resolveCheckoutPrice>[0]["baseCurrency"];
    journal: {
        ngnExchangeRate: Prisma.Decimal | null;
    };
};

function generatePaymentReference(
    prefix: string,
    invoiceNumber: string,
) {
    const safeInvoiceNumber = invoiceNumber.replace(
        /[^a-zA-Z0-9.-]/g,
        "-",
    );

    const uniquePart = randomUUID().replaceAll("-", "");

    return `${prefix}${safeInvoiceNumber}-${uniquePart}`;
}

/**
 * Starts (or reuses) a Paystack checkout for an APC invoice and returns
 * the Paystack URL to send the payer to. The caller checks who may pay
 * and that the invoice is payable.
 *
 * The payment always belongs to the invoice's own account, whoever pays,
 * so it completes the invoice like any other payment. `referencePrefix`
 * tells the Paystack callback where to send the payer afterwards.
 */
export async function startInvoiceCheckout({
    invoice,
    payerEmail,
    chosenCurrency,
    referencePrefix,
    callbackUrl,
}: {
    invoice: CheckoutInvoice;
    payerEmail: string;
    chosenCurrency: CheckoutCurrency | null;
    referencePrefix: string;
    callbackUrl: string;
}): Promise<string> {
    if (
        !Number.isFinite(invoice.amount.toNumber()) ||
        invoice.amount.toNumber() <= 0
    ) {
        throw new Error("The invoice amount is invalid.");
    }

    const price = resolveCheckoutPrice({
        baseAmount: invoice.amount,
        baseCurrency: invoice.currency,
        chosenCurrency,
        ngnExchangeRate: invoice.journal.ngnExchangeRate,
        // Authors pay the invoice amount only, never processing fees.
        addCardFee: false,
    });

    /*
     * Reuse a recently initialised Paystack checkout session
     * instead of creating several payment attempts when the
     * payer clicks the button repeatedly.
     */
    const recentPaymentThreshold = new Date(
        Date.now() - 30 * 60 * 1000,
    );

    const existingPayment = await prisma.payment.findFirst({
        where: {
            invoiceId: invoice.id,
            userId: invoice.userId,
            provider: "PAYSTACK",
            currency: price.currency,
            amount: price.amount,
            customerEmail: payerEmail,
            internalReference: {
                startsWith: referencePrefix,
            },
            status: {
                in: ["PENDING", "PROCESSING"],
            },
            authorizationUrl: {
                not: null,
            },
            initiatedAt: {
                gte: recentPaymentThreshold,
            },
        },
        orderBy: {
            initiatedAt: "desc",
        },
    });

    if (existingPayment?.authorizationUrl) {
        return existingPayment.authorizationUrl;
    }

    /*
     * Cancel older incomplete payment attempts before creating
     * a fresh Paystack checkout session.
     */
    await prisma.payment.updateMany({
        where: {
            invoiceId: invoice.id,
            userId: invoice.userId,
            provider: "PAYSTACK",
            status: {
                in: ["PENDING", "PROCESSING"],
            },
        },
        data: {
            status: "CANCELLED",
            cancelledAt: new Date(),
            providerStatus: "superseded",
            failureReason:
                "Replaced by a newer payment attempt.",
        },
    });

    const internalReference = generatePaymentReference(
        referencePrefix,
        invoice.invoiceNumber,
    );

    const payment = await prisma.payment.create({
        data: {
            journalId: invoice.journalId,
            userId: invoice.userId,
            invoiceId: invoice.id,

            purpose: "APC",
            provider: "PAYSTACK",
            status: "PENDING",

            amount: price.amount,
            currency: price.currency,
            exchangeRate: price.exchangeRate,

            customerEmail: payerEmail,
            internalReference,
            initiatedAt: new Date(),
        },
    });

    try {
        const paystackResponse =
            await initializePaystackPayment({
                email: payerEmail,
                amount: price.amount.toNumber(),
                currency: price.currency,
                reference: internalReference,
                callbackUrl,
                invoiceId: invoice.id,
                userId: invoice.userId,
                purpose: "APC",
            });

        if (
            !paystackResponse.status ||
            !paystackResponse.data.authorization_url
        ) {
            throw new Error(
                paystackResponse.message ||
                "Paystack did not return a checkout URL.",
            );
        }

        const updatedPayment =
            await prisma.payment.update({
                where: {
                    id: payment.id,
                },
                data: {
                    status: "PROCESSING",
                    providerStatus: "initialized",
                    providerReference:
                        paystackResponse.data.reference,
                    authorizationUrl:
                        paystackResponse.data
                            .authorization_url,
                    providerResponse:
                        paystackResponse,
                },
            });

        if (!updatedPayment.authorizationUrl) {
            throw new Error(
                "The Paystack checkout URL was not saved.",
            );
        }

        return updatedPayment.authorizationUrl;
    } catch (error) {
        const failureReason =
            error instanceof Error
                ? error.message
                : "An unknown payment initialization error occurred.";

        await prisma.payment.update({
            where: {
                id: payment.id,
            },
            data: {
                status: "FAILED",
                providerStatus:
                    "initialization_failed",
                failureReason,
                failedAt: new Date(),
            },
        });

        throw new Error(
            `Unable to initialise payment: ${failureReason}`,
        );
    }
}

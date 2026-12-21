"use server";

import { revalidatePath } from "next/cache";

import { requireAnyActionRole } from "@/lib/auth/permissions";
import { ADMIN_ROLES } from "@/lib/auth/role-groups";
import { Prisma } from "@/lib/generated/prisma";
import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";
import { emailInvoice } from "@/lib/invoices/email-invoice";
import { parseEmailList, uniqueEmails } from "@/lib/invoices/recipients";
import { sendPublicationAgreement } from "@/lib/agreements/send-agreement";

async function sendAgreementSafely(submissionId: string) {
    try {
        await sendPublicationAgreement(submissionId);
    } catch (error) {
        logger.error(
            "Failed to send publication agreement after invoice settled",
            error,
            { event: "AGREEMENT_SEND_FAILED", submissionId },
        );
    }
}

export type InvoiceActionState = {
    success: boolean;
    message: string;
};

async function runInvoiceAction(
    fn: () => Promise<string>,
): Promise<InvoiceActionState> {
    try {
        const message = await fn();

        return { success: true, message };
    } catch (error) {
        logger.error("Invoice admin action failed", error, {
            event: "INVOICE_ADMIN_ACTION_FAILED",
        });

        return {
            success: false,
            message:
                error instanceof Error
                    ? error.message
                    : "Something went wrong. Please try again.",
        };
    }
}

function refreshInvoicePages(invoiceId: string, submissionId: string | null) {
    revalidatePath("/admin/invoices");
    revalidatePath("/admin/articles");
    revalidatePath(`/author/invoices/${invoiceId}`);
    revalidatePath("/author/invoices");

    if (submissionId) {
        revalidatePath(`/author/submissions/${submissionId}`);
        revalidatePath(`/admin/submissions/${submissionId}`);
        revalidatePath(`/editor/submissions/${submissionId}/publication`);
    }
}

async function loadInvoiceForAction(invoiceId: string) {
    if (!invoiceId) {
        throw new Error("Invoice ID is missing.");
    }

    const invoice = await prisma.invoice.findUnique({
        where: {
            id: invoiceId,
        },
        include: {
            submission: {
                select: {
                    id: true,
                    title: true,
                },
            },
            user: {
                select: {
                    id: true,
                    email: true,
                },
            },
        },
    });

    if (!invoice) {
        throw new Error("Invoice not found.");
    }

    return invoice;
}

export async function waiveInvoice(
    _previousState: InvoiceActionState,
    formData: FormData,
): Promise<InvoiceActionState> {
    return runInvoiceAction(async () => {
    const administrator = await requireAnyActionRole(ADMIN_ROLES);

    const invoiceId = String(formData.get("invoiceId") || "").trim();
    const waiverReason = String(formData.get("waiverReason") || "").trim();

    if (!waiverReason) {
        throw new Error("A waiver reason is required.");
    }

    const invoice = await loadInvoiceForAction(invoiceId);

    if (invoice.status === "PAID") {
        throw new Error(
            "This invoice has already been paid and cannot be waived.",
        );
    }

    if (invoice.status === "WAIVED") {
        throw new Error("This invoice has already been waived.");
    }

    if (invoice.status === "VOID") {
        throw new Error("This invoice has been voided and cannot be waived.");
    }

    const waivedAt = new Date();

    await prisma.$transaction(async (tx) => {
        await tx.invoice.update({
            where: {
                id: invoice.id,
            },
            data: {
                status: "WAIVED",
                waivedAt,
                waivedAmount: invoice.amount,
                waivedReason: waiverReason,
                waivedById: administrator.id,
            },
        });

        await tx.notification.create({
            data: {
                userId: invoice.userId,
                type: "PAYMENT",
                title: "APC Waived",
                message:
                    `The Article Processing Charge for "${invoice.submission?.title ?? "your manuscript"
                    }" (Invoice ${invoice.invoiceNumber}) has been waived. ` +
                    "No payment is required.",
                link: `/author/invoices/${invoice.id}`,
            },
        });

        await tx.activityLog.create({
            data: {
                userId: administrator.id,
                action: "UPDATE",
                entity: "Invoice",
                entityId: invoice.id,
                metadata: {
                    event: "APC_INVOICE_WAIVED",
                    invoiceNumber: invoice.invoiceNumber,
                    submissionId: invoice.submissionId,
                    previousStatus: invoice.status,
                    waivedAmount: invoice.amount.toFixed(2),
                    waiverReason,
                },
            },
        });
    });

    refreshInvoicePages(invoice.id, invoice.submissionId);

    await sendAgreementSafely(invoice.submissionId);

    return `Invoice ${invoice.invoiceNumber} waived.`;
    });
}

/**
 * Takes an amount off an unpaid APC invoice, for example for an author
 * from a low-income country. The invoice stays payable for the rest: the
 * discount is kept as its waived amount.
 */
export async function applyInvoiceDiscount(
    _previousState: InvoiceActionState,
    formData: FormData,
): Promise<InvoiceActionState> {
    return runInvoiceAction(async () => {
    const administrator = await requireAnyActionRole(ADMIN_ROLES);

    const invoiceId = String(formData.get("invoiceId") || "").trim();
    const discountReason = String(formData.get("discountReason") || "").trim();
    const discountValue = String(formData.get("discountAmount") || "").trim();

    if (!/^\d+(\.\d{1,2})?$/.test(discountValue)) {
        throw new Error("Enter the discount as an amount, such as 10 or 10.50.");
    }

    if (!discountReason) {
        throw new Error("A reason for the discount is required.");
    }

    const discount = new Prisma.Decimal(discountValue);
    const invoice = await loadInvoiceForAction(invoiceId);

    if (invoice.status !== "PENDING" && invoice.status !== "OVERDUE") {
        throw new Error("Only an unpaid invoice can be discounted.");
    }

    if (discount.lessThanOrEqualTo(0) || discount.greaterThanOrEqualTo(invoice.amount)) {
        throw new Error(
            `The discount must be more than 0 and less than ${invoice.amount.toFixed(2)}. To remove the whole charge, waive the invoice instead.`,
        );
    }

    await prisma.$transaction(async (tx) => {
        await tx.invoice.update({
            where: { id: invoice.id },
            data: {
                waivedAmount: discount,
                waivedReason: discountReason,
                waivedAt: new Date(),
                waivedById: administrator.id,
            },
        });

        // Checkouts already started were priced without the discount.
        await tx.payment.updateMany({
            where: {
                invoiceId: invoice.id,
                status: { in: ["PENDING", "PROCESSING"] },
            },
            data: {
                status: "CANCELLED",
                cancelledAt: new Date(),
                providerStatus: "superseded",
                failureReason: "The invoice was discounted.",
            },
        });

        await tx.activityLog.create({
            data: {
                userId: administrator.id,
                action: "UPDATE",
                entity: "Invoice",
                entityId: invoice.id,
                metadata: {
                    event: "APC_INVOICE_DISCOUNTED",
                    invoiceNumber: invoice.invoiceNumber,
                    submissionId: invoice.submissionId,
                    previousDiscount: invoice.waivedAmount?.toFixed(2) ?? null,
                    discount: discount.toFixed(2),
                    amountDue: invoice.amount.minus(discount).toFixed(2),
                    discountReason,
                },
            },
        });
    });

    refreshInvoicePages(invoice.id, invoice.submissionId);

    return `Invoice ${invoice.invoiceNumber} discounted by ${discount.toFixed(2)}; ${invoice.amount.minus(discount).toFixed(2)} is now due.`;
    });
}

export async function recordManualPayment(
    _previousState: InvoiceActionState,
    formData: FormData,
): Promise<InvoiceActionState> {
    return runInvoiceAction(async () => {
    const administrator = await requireAnyActionRole(ADMIN_ROLES);

    const invoiceId = String(formData.get("invoiceId") || "").trim();
    const paymentMethod = String(formData.get("paymentMethod") || "").trim();
    const paymentReference = String(
        formData.get("paymentReference") || "",
    ).trim();
    const notes = String(formData.get("notes") || "").trim();

    if (!paymentMethod) {
        throw new Error(
            "Describe how the payment was received (e.g. bank transfer).",
        );
    }

    const invoice = await loadInvoiceForAction(invoiceId);

    if (invoice.status === "PAID") {
        throw new Error("This invoice has already been paid.");
    }

    if (
        invoice.status === "WAIVED" ||
        invoice.status === "PARTIALLY_WAIVED" ||
        invoice.status === "VOID"
    ) {
        throw new Error(
            `A manual payment cannot be recorded because this invoice's status is ${invoice.status
                .replaceAll("_", " ")
                .toLowerCase()}.`,
        );
    }

    const paidAt = new Date();

    await prisma.$transaction(async (tx) => {
        await tx.invoice.update({
            where: {
                id: invoice.id,
            },
            data: {
                status: "PAID",
                paidAt,
            },
        });

        await tx.notification.create({
            data: {
                userId: invoice.userId,
                type: "PAYMENT",
                title: "Payment Confirmed",
                message:
                    `Invoice ${invoice.invoiceNumber} for "${invoice.submission?.title ?? "your manuscript"
                    }" has been marked paid (${paymentMethod}).`,
                link: `/author/invoices/${invoice.id}`,
            },
        });

        await tx.activityLog.create({
            data: {
                userId: administrator.id,
                action: "UPDATE",
                entity: "Invoice",
                entityId: invoice.id,
                metadata: {
                    event: "APC_MANUAL_PAYMENT_RECORDED",
                    invoiceNumber: invoice.invoiceNumber,
                    submissionId: invoice.submissionId,
                    amount: invoice.amount.toFixed(2),
                    currency: invoice.currency,
                    paymentMethod,
                    paymentReference: paymentReference || null,
                    notes: notes || null,
                    recordedById: administrator.id,
                },
            },
        });
    });

    refreshInvoicePages(invoice.id, invoice.submissionId);

    await sendAgreementSafely(invoice.submissionId);

    return `Invoice ${invoice.invoiceNumber} marked as paid.`;
    });
}

/**
 * Saves who else an unpaid invoice goes to. With intent "send", also emails
 * it to them and to the submitting account.
 */
export async function updateInvoiceRecipients(
    _previousState: InvoiceActionState,
    formData: FormData,
): Promise<InvoiceActionState> {
    return runInvoiceAction(async () => {
    const administrator = await requireAnyActionRole(ADMIN_ROLES);

    const invoice = await loadInvoiceForAction(
        String(formData.get("invoiceId") || "").trim(),
    );

    if (invoice.status !== "PENDING" && invoice.status !== "OVERDUE") {
        throw new Error("Only an unpaid invoice can be emailed.");
    }

    const [ownerEmail] = uniqueEmails([invoice.user.email]);

    const recipientEmails = parseEmailList(
        String(formData.get("recipientEmails") || ""),
    ).filter((email) => email !== ownerEmail);

    await prisma.$transaction([
        prisma.invoice.update({
            where: {
                id: invoice.id,
            },
            data: {
                recipientEmails,
            },
        }),
        prisma.activityLog.create({
            data: {
                userId: administrator.id,
                action: "UPDATE",
                entity: "Invoice",
                entityId: invoice.id,
                metadata: {
                    event: "APC_INVOICE_RECIPIENTS_UPDATED",
                    invoiceNumber: invoice.invoiceNumber,
                    previousRecipients: invoice.recipientEmails,
                    recipients: recipientEmails,
                },
            },
        }),
    ]);

    refreshInvoicePages(invoice.id, invoice.submissionId);

    if (formData.get("intent") !== "send") {
        return "Recipients saved. Nothing has been emailed.";
    }

    const { sent, failed } = await emailInvoice({
        invoiceId: invoice.id,
        to: uniqueEmails([invoice.user.email, ...recipientEmails]),
        sentById: administrator.id,
    });

    if (failed.length > 0) {
        throw new Error(
            `Recipients saved, but the invoice could not be emailed to ${failed.join(", ")}.` +
            (sent.length > 0 ? ` Sent to ${sent.join(", ")}.` : ""),
        );
    }

    return `Invoice emailed to ${sent.join(", ")}.`;
    });
}

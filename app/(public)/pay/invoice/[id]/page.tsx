import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import BankTransferDetails from "@/components/payments/BankTransferDetails";
import CurrencyChoice from "@/components/payments/CurrencyChoice";
import {
    isInvoicePayable,
    isValidInvoicePayToken,
} from "@/lib/invoices/pay-link";
import { invoiceAmountDue, invoiceDiscount } from "@/lib/invoices/amount-due";
import { displayMoney } from "@/lib/money";
import { autoReconcilePaystackPayments } from "@/lib/payments/auto-reconcile";
import { prisma } from "@/lib/prisma";

import { payInvoiceFromLink } from "./actions";

export const metadata: Metadata = {
    title: "Pay Invoice",
    robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

type PageProps = {
    params: Promise<{ id: string }>;
    searchParams: Promise<{ t?: string; payment?: string }>;
};

function formatDate(date: Date | null) {
    return date
        ? date.toLocaleDateString("en-GB", {
            day: "numeric",
            month: "long",
            year: "numeric",
        })
        : "—";
}

function loadInvoice(id: string) {
    return prisma.invoice.findUnique({
        where: { id },
        select: {
            id: true,
            invoiceNumber: true,
            status: true,
            amount: true,
            waivedAmount: true,
            currency: true,
            dueAt: true,
            paidAt: true,
            journal: { select: { name: true, ngnExchangeRate: true, bankTransferDetails: true } },
            submission: {
                select: {
                    title: true,
                    submissionAuthors: {
                        where: { isCorresponding: true },
                        orderBy: { sortOrder: "asc" },
                        take: 1,
                        select: { fullName: true },
                    },
                },
            },
        },
    });
}

/**
 * The page an invoice's pay link opens: anyone holding the signed link
 * can see the invoice and pay it through Paystack without signing in.
 */
export default async function PayInvoicePage({
    params,
    searchParams,
}: PageProps) {
    const { id } = await params;
    const { t, payment } = await searchParams;

    if (!isValidInvoicePayToken(id, t)) {
        notFound();
    }

    let invoice = await loadInvoice(id);

    if (!invoice) {
        notFound();
    }

    // Back from Paystack but not confirmed yet? Ask Paystack now.
    if (payment && invoice.status !== "PAID") {
        await autoReconcilePaystackPayments({
            where: { invoiceId: invoice.id },
            sinceDays: 60,
            limit: 3,
        });

        invoice = (await loadInvoice(id)) ?? invoice;
    }

    const billedTo =
        invoice.submission?.submissionAuthors[0]?.fullName ?? null;
    const payable = isInvoicePayable(invoice.status);
    const discount = invoiceDiscount(invoice);
    const amountDue = invoiceAmountDue(invoice);

    return (
        <main className="mx-auto max-w-3xl px-6 py-12">
            <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
                <p className="text-sm font-medium uppercase tracking-wide text-slate-500">
                    {invoice.journal.name}
                </p>

                <h1 className="mt-2 text-3xl font-bold text-slate-950">
                    Invoice {invoice.invoiceNumber}
                </h1>

                {invoice.status === "PAID" && (
                    <p className="mt-6 rounded-lg bg-green-50 p-4 font-medium text-green-800">
                        This invoice has been paid
                        {invoice.paidAt ? ` (${formatDate(invoice.paidAt)})` : ""}.
                        Thank you.
                    </p>
                )}

                {payable && payment && payment !== "success" && (
                    <p className="mt-6 rounded-lg bg-amber-50 p-4 text-amber-900">
                        {payment === "pending"
                            ? "We haven't received confirmation of your payment yet. If you completed it, refresh this page in a few minutes."
                            : "The payment was not completed. You can try again below."}
                    </p>
                )}

                {payable && payment === "success" && (
                    <p className="mt-6 rounded-lg bg-amber-50 p-4 text-amber-900">
                        {"We're confirming your payment with Paystack. Refresh this page in a few minutes."}
                    </p>
                )}

                {!payable && invoice.status !== "PAID" && (
                    <p className="mt-6 rounded-lg bg-slate-100 p-4 text-slate-800">
                        {"This invoice can't be paid online. Please "}
                        <Link href="/contact" className="font-medium underline">
                            contact the journal
                        </Link>
                        .
                    </p>
                )}

                <dl className="mt-8 grid gap-6 sm:grid-cols-2">
                    {billedTo && (
                        <div>
                            <dt className="text-sm text-slate-500">Billed to</dt>
                            <dd className="font-medium">{billedTo}</dd>
                        </div>
                    )}

                    <div>
                        <dt className="text-sm text-slate-500">Amount</dt>
                        <dd className="text-2xl font-bold">
                            {displayMoney(discount ? amountDue : invoice.amount, invoice.currency)}
                        </dd>
                        {discount && (
                            <dd className="text-sm text-green-700">
                                {displayMoney(invoice.amount, invoice.currency)} less a{" "}
                                {displayMoney(discount, invoice.currency)} discount
                            </dd>
                        )}
                    </div>

                    <div className="sm:col-span-2">
                        <dt className="text-sm text-slate-500">Manuscript</dt>
                        <dd className="font-medium">
                            {invoice.submission?.title ?? "Article Processing Charge"}
                        </dd>
                    </div>

                    <div>
                        <dt className="text-sm text-slate-500">Due date</dt>
                        <dd className="font-medium">{formatDate(invoice.dueAt)}</dd>
                    </div>
                </dl>

                {payable && (
                    <form action={payInvoiceFromLink} className="mt-10">
                        <input type="hidden" name="invoiceId" value={invoice.id} />
                        <input type="hidden" name="t" value={t} />

                        <CurrencyChoice
                            baseAmount={amountDue}
                            baseCurrency={invoice.currency}
                            ngnExchangeRate={invoice.journal.ngnExchangeRate}
                        />

                        <button
                            type="submit"
                            className="rounded-lg bg-green-700 px-6 py-3 font-semibold text-white hover:bg-green-800"
                        >
                            Pay with Paystack
                        </button>
                    </form>
                )}

                {payable && (
                    <BankTransferDetails
                        details={invoice.journal.bankTransferDetails}
                        invoiceNumber={invoice.invoiceNumber}
                    />
                )}

                <p className="mt-8 text-sm text-slate-500">
                    Questions about this invoice?{" "}
                    <Link href="/contact" className="underline">
                        Contact the journal
                    </Link>
                    .
                </p>
            </div>
        </main>
    );
}

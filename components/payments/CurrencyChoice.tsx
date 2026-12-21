import type { Prisma } from "@/lib/generated/prisma";
import {
    formatCheckoutMoney,
    getOfferedCheckoutCurrencies,
    PAYMENTS_UNAVAILABLE_MESSAGE,
    withCardFee,
    type CheckoutCurrency,
} from "@/lib/payments/checkout-currency";

type CurrencyChoiceProps = {
    baseAmount: Prisma.Decimal;
    baseCurrency: CheckoutCurrency;
    // Kept for existing callers; payments are taken in US dollars only.
    ngnExchangeRate?: Prisma.Decimal | null;
    tone?: "light" | "dark";
    /** False when the payer is charged the amount alone (APC invoices). */
    includeCardFee?: boolean;
};

/**
 * Shows the price inside a checkout <form>. All payments are taken in
 * US dollars through Paystack, so there is no currency choice.
 */
export default function CurrencyChoice({
    baseAmount,
    baseCurrency,
    tone = "light",
    includeCardFee = true,
}: CurrencyChoiceProps) {
    const dark = tone === "dark";

    const offered = getOfferedCheckoutCurrencies({
        baseCurrency,
        ngnExchangeRate: null,
    });

    if (!offered.includes("USD")) {
        return (
            <p
                className={`mb-4 rounded-lg p-3 text-sm ${
                    dark
                        ? "bg-slate-800 text-amber-300"
                        : "bg-amber-50 text-amber-900"
                }`}
            >
                {PAYMENTS_UNAVAILABLE_MESSAGE}
            </p>
        );
    }

    return (
        <div className="mb-4">
            <input type="hidden" name="currency" value="USD" />

            <p
                className={`text-2xl font-bold ${
                    dark ? "text-white" : "text-slate-900"
                }`}
            >
                {formatCheckoutMoney(
                    includeCardFee ? withCardFee(baseAmount) : baseAmount,
                    "USD",
                )}
            </p>

            <p
                className={`mt-1 text-xs ${
                    dark ? "text-slate-400" : "text-slate-500"
                }`}
            >
                {includeCardFee
                    ? "Includes the card processing fee. Pay by card."
                    : "No processing fees. Pay by card."}
            </p>
        </div>
    );
}

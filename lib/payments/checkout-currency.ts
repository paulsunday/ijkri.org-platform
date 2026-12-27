import type { Prisma } from "@/lib/generated/prisma";
import { displayMoney } from "@/lib/money";

/** The journal takes payments in US dollars only. */
export type CheckoutCurrency = "USD";

/** Reads the currency from a checkout form: "USD", or null for anything else. */
export function parseCheckoutCurrency(
    value: FormDataEntryValue | null,
): CheckoutCurrency | null {
    return String(value ?? "").trim().toUpperCase() === "USD" ? "USD" : null;
}

export type CheckoutPrice = {
    amount: Prisma.Decimal;
    currency: CheckoutCurrency;
};

export const PAYMENTS_UNAVAILABLE_MESSAGE =
    "Online payment isn't available yet. Please try again later or contact the journal.";

/** Currencies payers are charged in: US dollars only. */
export function getSupportedCheckoutCurrencies(): CheckoutCurrency[] {
    return ["USD"];
}

/** The currencies a payer can be offered: USD, when the journal is priced in USD. */
export function getOfferedCheckoutCurrencies({
    baseCurrency,
}: {
    baseCurrency: string;
}): CheckoutCurrency[] {
    return baseCurrency.toUpperCase() === "USD" ? ["USD"] : [];
}

/**
 * The amount to charge, in US dollars. Payers are charged the price
 * alone; the journal bears Paystack's processing fees.
 */
export function resolveCheckoutPrice({
    baseAmount,
    baseCurrency,
}: {
    baseAmount: Prisma.Decimal;
    baseCurrency: string;
    chosenCurrency?: CheckoutCurrency | null;
}): CheckoutPrice {
    if (getOfferedCheckoutCurrencies({ baseCurrency }).length === 0) {
        throw new Error(PAYMENTS_UNAVAILABLE_MESSAGE);
    }

    return { amount: baseAmount, currency: "USD" };
}

export function formatCheckoutMoney(
    amount: Prisma.Decimal | number,
    currency: string,
) {
    return displayMoney(amount, currency);
}

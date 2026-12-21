import type { Prisma } from "@/lib/generated/prisma";
import { displayMoney } from "@/lib/money";

export type CheckoutCurrency = "USD" | "NGN";

/**
 * Reads the payer's chosen currency from a checkout form. Anything
 * other than "NGN" falls back to the journal's own currency.
 */
export function parseCheckoutCurrency(
    value: FormDataEntryValue | null,
): CheckoutCurrency | null {
    const normalized = String(value ?? "").trim().toUpperCase();

    if (normalized === "NGN" || normalized === "USD") {
        return normalized;
    }

    return null;
}

/**
 * Paystack's fee on USD card payments (3.9%) plus 7.5% VAT on that fee.
 * Prices are grossed up by this so the journal still receives the full
 * price; Paystack must not also pass its fees to the customer.
 */
export const USD_CARD_FEE_RATE = 0.039 * 1.075;

/**
 * The price a payer is charged in USD: the item's price with Paystack's
 * card fee built in, rounded up to the cent so the journal never
 * receives less than the price.
 */
export function withCardFee(amount: Prisma.Decimal): Prisma.Decimal {
    return amount
        .div(1 - USD_CARD_FEE_RATE)
        .toDecimalPlaces(2, 0 /* ROUND_UP */);
}

/** What a payer is charged for an item priced in `currency`. */
export function checkoutTotal(
    amount: Prisma.Decimal,
    currency: string,
): Prisma.Decimal {
    return currency === "USD" ? withCardFee(amount) : amount;
}

export type CheckoutPrice = {
    amount: Prisma.Decimal;
    currency: CheckoutCurrency;
    exchangeRate: Prisma.Decimal | null;
};

export const PAYMENTS_UNAVAILABLE_MESSAGE =
    "Online payment isn't available yet. Please try again later or contact the journal.";

/**
 * Currencies payers are charged in. The journal takes payments in US
 * Dollars only, so Paystack always charges USD (no Naira conversion).
 */
export function getSupportedCheckoutCurrencies(): CheckoutCurrency[] {
    return ["USD"];
}

/**
 * The currencies a payer can actually be offered for this journal:
 * supported by the merchant AND priceable (Naira needs a rate unless
 * the journal is priced in Naira).
 */
export function getOfferedCheckoutCurrencies({
    baseCurrency,
    ngnExchangeRate,
    supportedCurrencies = getSupportedCheckoutCurrencies(),
}: {
    baseCurrency: CheckoutCurrency;
    ngnExchangeRate: Prisma.Decimal | null;
    supportedCurrencies?: CheckoutCurrency[];
}): CheckoutCurrency[] {
    const hasRate = Boolean(ngnExchangeRate && ngnExchangeRate.greaterThan(0));

    return (["USD", "NGN"] as const).filter((currency) => {
        if (!supportedCurrencies.includes(currency)) return false;
        if (currency === baseCurrency) return true;

        return currency === "NGN" && hasRate;
    });
}

/**
 * Converts a journal price into the currency the payer picked.
 * Paying in the journal's own currency needs no conversion; paying in
 * Naira multiplies by the journal's admin-set NGN exchange rate. If the
 * chosen currency can't be offered, falls back to one that can.
 */
export function resolveCheckoutPrice({
    baseAmount,
    baseCurrency,
    chosenCurrency,
    ngnExchangeRate,
    supportedCurrencies,
    addCardFee = true,
}: {
    baseAmount: Prisma.Decimal;
    baseCurrency: CheckoutCurrency;
    chosenCurrency: CheckoutCurrency | null;
    ngnExchangeRate: Prisma.Decimal | null;
    supportedCurrencies?: CheckoutCurrency[];
    /**
     * Whether the payer covers Paystack's USD card fee. Authors don't:
     * APC invoices are charged at exactly their amount.
     */
    addCardFee?: boolean;
}): CheckoutPrice {
    const offered = getOfferedCheckoutCurrencies({
        baseCurrency,
        ngnExchangeRate,
        supportedCurrencies,
    });

    if (offered.length === 0) {
        throw new Error(PAYMENTS_UNAVAILABLE_MESSAGE);
    }

    const currency =
        chosenCurrency && offered.includes(chosenCurrency)
            ? chosenCurrency
            : offered.includes(baseCurrency)
              ? baseCurrency
              : offered[0];

    if (currency === baseCurrency) {
        return {
            amount:
                currency === "USD" && addCardFee
                    ? withCardFee(baseAmount)
                    : baseAmount,
            currency,
            exchangeRate: null,
        };
    }

    // Only NGN conversion is offered, and only with a rate (checked above).
    const rate = ngnExchangeRate as Prisma.Decimal;

    return {
        // Round up to the next whole Naira so we never undercharge.
        amount: baseAmount.mul(rate).ceil(),
        currency: "NGN",
        exchangeRate: rate,
    };
}

export function formatCheckoutMoney(
    amount: Prisma.Decimal | number,
    currency: string,
) {
    return displayMoney(amount, currency);
}

import { describe, expect, it } from "vitest";

import { Prisma } from "@/lib/generated/prisma";

import {
    getOfferedCheckoutCurrencies,
    getSupportedCheckoutCurrencies,
    parseCheckoutCurrency,
    PAYMENTS_UNAVAILABLE_MESSAGE,
    resolveCheckoutPrice,
} from "./checkout-currency";

const d = (value: number | string) => new Prisma.Decimal(value);

describe("parseCheckoutCurrency", () => {
    it("accepts USD in any case", () => {
        expect(parseCheckoutCurrency(" usd ")).toBe("USD");
    });

    it("rejects Naira and anything else", () => {
        expect(parseCheckoutCurrency("NGN")).toBeNull();
        expect(parseCheckoutCurrency("EUR")).toBeNull();
        expect(parseCheckoutCurrency(null)).toBeNull();
    });
});

describe("checkout currencies", () => {
    it("charges US dollars only", () => {
        expect(getSupportedCheckoutCurrencies()).toEqual(["USD"]);
        expect(getOfferedCheckoutCurrencies({ baseCurrency: "USD" })).toEqual(["USD"]);
        expect(getOfferedCheckoutCurrencies({ baseCurrency: "NGN" })).toEqual([]);
    });
});

describe("resolveCheckoutPrice", () => {
    it("charges the dollar price unchanged", () => {
        const price = resolveCheckoutPrice({ baseAmount: d("97"), baseCurrency: "USD", chosenCurrency: null });
        expect(price.currency).toBe("USD");
        expect(price.amount.toString()).toBe("97");
    });

    it("refuses a journal priced in another currency", () => {
        expect(() => resolveCheckoutPrice({ baseAmount: d("97"), baseCurrency: "NGN" })).toThrow(
            PAYMENTS_UNAVAILABLE_MESSAGE,
        );
    });
});

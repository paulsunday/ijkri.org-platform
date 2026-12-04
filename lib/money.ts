import type { Prisma } from "@/lib/generated/prisma";

/**
 * The journal is priced and paid in US dollars only. A few early
 * payments were charged in Naira at this fixed rate; they are shown
 * as their dollar value so no Naira figures appear on the site.
 */
export const LEGACY_NGN_PER_USD = 1600;

/** Converts a stored amount to US dollars (legacy Naira records only). */
export function toUsdAmount(
  amount: Prisma.Decimal | number | string,
  currency: string = "USD",
): number {
  const value =
    typeof amount === "number"
      ? amount
      : typeof amount === "string"
        ? Number(amount)
        : amount.toNumber();

  return (currency || "USD").toUpperCase() === "NGN"
    ? Math.round((value / LEGACY_NGN_PER_USD) * 100) / 100
    : value;
}

/** Formats a price for display in US dollars, e.g. "$97.00". */
export function displayMoney(
  amount: Prisma.Decimal | number | string,
  currency: string = "USD",
): string {
  const upper = (currency || "USD").toUpperCase();
  const value = toUsdAmount(amount, upper);
  const code = upper === "NGN" ? "USD" : upper;

  return new Intl.NumberFormat(code === "USD" ? "en-US" : "en-GB", {
    style: "currency",
    currency: code,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

import type { Prisma } from "@/lib/generated/prisma";

/**
 * Formats a price for display. US dollars (the journal's default
 * currency) show as "$97.00"; Naira as "₦155,200".
 */
export function displayMoney(
  amount: Prisma.Decimal | number | string,
  currency: string = "USD",
): string {
  const value =
    typeof amount === "number"
      ? amount
      : typeof amount === "string"
        ? Number(amount)
        : amount.toNumber();

  const code = (currency || "USD").toUpperCase();

  if (code === "NGN") {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency: "NGN",
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(value);
  }

  return new Intl.NumberFormat(code === "USD" ? "en-US" : "en-GB", {
    style: "currency",
    currency: code,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

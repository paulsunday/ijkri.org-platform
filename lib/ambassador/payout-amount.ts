/**
 * Reviewer wallets are kept in US dollars, but Paystack pays reviewers
 * into Nigerian bank accounts in Naira. The admin enters the Naira
 * amount to send when approving a withdrawal; this reads and checks it.
 */
export const MAX_NAIRA_PAYOUT = 50_000_000;

export function parseNairaPayout(value: FormDataEntryValue | null): number {
  const text = String(value ?? "").replace(/[,\s₦]/g, "");

  if (!/^\d+(\.\d{1,2})?$/.test(text)) {
    throw new Error("Enter the Naira amount to send, e.g. 80000 or 80000.50.");
  }

  const amount = Number(text);

  if (!(amount > 0)) {
    throw new Error("The Naira amount to send must be greater than zero.");
  }

  if (amount > MAX_NAIRA_PAYOUT) {
    throw new Error("That Naira amount is too large. Check it and try again.");
  }

  return amount;
}

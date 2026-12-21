import { Prisma } from "@/lib/generated/prisma";

type InvoiceAmounts = {
  amount: Prisma.Decimal;
  waivedAmount: Prisma.Decimal | null;
  status: string;
};

/**
 * The discount on an invoice that is still to be paid: part of the APC
 * an administrator has waived (stored as waivedAmount while the invoice
 * stays payable). A fully waived invoice has no discount, it's waived.
 */
export function invoiceDiscount(invoice: InvoiceAmounts): Prisma.Decimal | null {
  if (invoice.status === "WAIVED" || !invoice.waivedAmount) {
    return null;
  }

  return invoice.waivedAmount.greaterThan(0) ? invoice.waivedAmount : null;
}

/** What the author still has to pay: the APC less any discount. */
export function invoiceAmountDue(invoice: InvoiceAmounts): Prisma.Decimal {
  if (invoice.status === "WAIVED") {
    return new Prisma.Decimal(0);
  }

  const discount = invoiceDiscount(invoice);
  const due = discount ? invoice.amount.minus(discount) : invoice.amount;

  return due.lessThan(0) ? new Prisma.Decimal(0) : due;
}

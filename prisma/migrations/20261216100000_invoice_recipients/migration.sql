-- Journal-wide addresses copied on every new APC invoice, and how long
-- authors have to pay. Invoices already issued keep their due date.
ALTER TABLE "Journal" ADD COLUMN "invoiceCopyEmails" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "invoiceDueDays" INTEGER NOT NULL DEFAULT 7;

-- Everyone an invoice is emailed to besides the submitting account.
ALTER TABLE "Invoice" ADD COLUMN "recipientEmails" TEXT[] DEFAULT ARRAY[]::TEXT[];

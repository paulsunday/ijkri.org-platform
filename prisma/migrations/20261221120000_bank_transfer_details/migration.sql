-- Bank account details shown on APC invoices so authors abroad can pay
-- by bank transfer. Empty means bank transfer isn't offered.
ALTER TABLE "Journal" ADD COLUMN "bankTransferDetails" TEXT;

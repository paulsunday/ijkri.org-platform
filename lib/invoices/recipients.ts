const EMAIL_PATTERN = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/;

export const MAX_INVOICE_RECIPIENTS = 10;

/** Trims, lowercases, and removes blanks and duplicates. */
export function uniqueEmails(
  emails: (string | null | undefined)[],
): string[] {
  return [
    ...new Set(
      emails
        .map((email) => email?.trim().toLowerCase() ?? "")
        .filter(Boolean),
    ),
  ];
}

/**
 * Reads the addresses an administrator typed, separated by commas,
 * semicolons, spaces or new lines. Throws on an invalid address so a
 * typo is reported instead of being dropped silently.
 */
export function parseEmailList(value: string): string[] {
  const emails = uniqueEmails(value.split(/[\s,;]+/));

  const invalid = emails.filter((email) => !EMAIL_PATTERN.test(email));

  if (invalid.length > 0) {
    throw new Error(`Not a valid email address: ${invalid.join(", ")}.`);
  }

  if (emails.length > MAX_INVOICE_RECIPIENTS) {
    throw new Error(
      `Enter no more than ${MAX_INVOICE_RECIPIENTS} email addresses.`,
    );
  }

  return emails;
}

/**
 * Who a new invoice goes to besides the submitting account: the
 * corresponding author(s), then the journal's standing copy addresses.
 * The submitting account is left out because it always gets the invoice.
 */
export function defaultInvoiceRecipients({
  ownerEmail,
  correspondingEmails,
  copyEmails,
}: {
  ownerEmail: string;
  correspondingEmails: (string | null)[];
  copyEmails: string[];
}): string[] {
  const [owner] = uniqueEmails([ownerEmail]);

  return uniqueEmails([...correspondingEmails, ...copyEmails]).filter(
    (email) => email !== owner && EMAIL_PATTERN.test(email),
  );
}

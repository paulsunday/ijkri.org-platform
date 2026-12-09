import "server-only";

import { createAccountActivationLink } from "@/lib/auth/account-activation";
import { sendEmail } from "@/lib/email/send-email";
import { accountActivationEmail } from "@/lib/email/templates";
import { logger } from "@/lib/logger";
import { prisma } from "@/lib/prisma";

/**
 * Creates a fresh activation link (older unused links stop working) and
 * emails it. Never throws: a mail failure is logged, not shown.
 */
export async function sendActivationEmail(user: {
  id: string;
  name: string;
  email: string;
}): Promise<boolean> {
  try {
    const journal = await prisma.journal.findFirst({
      where: { isActive: true },
      orderBy: { createdAt: "asc" },
      select: { name: true },
    });

    const { activationUrl, expiresInHours } = await createAccountActivationLink(user.id);

    const content = accountActivationEmail({
      name: user.name,
      journalName:
        journal?.name ?? "International Journal of Knowledge, Research and Innovation",
      assignedRole: "AUTHOR",
      activationUrl,
      expiresInHours,
    });

    await sendEmail({
      to: user.email,
      subject: content.subject,
      html: content.html,
      text: content.text,
    });

    return true;
  } catch (error) {
    logger.error("Activation email failed", {
      event: "ACTIVATION_EMAIL_FAILED",
      userId: user.id,
      error: error instanceof Error ? error.message : String(error),
    });

    return false;
  }
}

/**
 * True when the account was registered but its email was never
 * confirmed. Accounts an admin deactivated keep emailVerified, so they
 * are not reopened by a new activation link.
 */
export function needsActivation(user: { emailVerified: Date | null }): boolean {
  return !user.emailVerified;
}

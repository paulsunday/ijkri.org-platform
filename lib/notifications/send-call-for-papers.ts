import "server-only";

import { sendEmail } from "@/lib/email/send-email";
import { callForPapersEmail } from "@/lib/email/templates";
import { logger } from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { SITE_URL } from "@/lib/seo/page-metadata";

const LOG_ENTITY = "CallForPapersEmail";

// Resend allows a few requests a second; stay under it.
const DELAY_BETWEEN_EMAILS_MS = 600;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Activated, active accounts holding the AUTHOR role in this journal. */
export function callForPapersRecipientsWhere(journalId: string) {
  return {
    isActive: true,
    emailVerified: { not: null },
    roles: { some: { role: "AUTHOR" as const, journalId } },
  };
}

export async function countCallForPapersRecipients(journalId: string) {
  return prisma.user.count({ where: callForPapersRecipientsWhere(journalId) });
}

/** When the call for papers was last emailed for this journal, if ever. */
export async function lastCallForPapersEmail(journalId: string) {
  const entry = await prisma.activityLog.findFirst({
    where: { entity: LOG_ENTITY, entityId: journalId },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true, metadata: true },
  });

  if (!entry) return null;

  const metadata = (entry.metadata ?? {}) as { sent?: number };

  return { sentAt: entry.createdAt, sent: metadata.sent ?? 0 };
}

function formatDeadline(value: Date | null) {
  return value
    ? new Intl.DateTimeFormat("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(value)
    : null;
}

/**
 * Emails the journal's saved call for papers (Admin → Settings) to every
 * active author, one message each so no address sees another.
 */
export async function sendCallForPapersToAuthors({
  journalId,
  sentById,
}: {
  journalId: string;
  sentById: string;
}): Promise<{ sent: number; failed: number }> {
  const settings = await prisma.journalSettings.findUnique({
    where: { journalId },
    select: {
      cfpTitle: true,
      cfpMessage: true,
      cfpButtonText: true,
      cfpButtonUrl: true,
      cfpDeadline: true,
    },
  });

  if (!settings?.cfpTitle?.trim() || !settings.cfpMessage?.trim()) {
    throw new Error(
      "Save a call-for-papers title and message in Settings before emailing authors.",
    );
  }

  const recipients = await prisma.user.findMany({
    where: callForPapersRecipientsWhere(journalId),
    select: { id: true, name: true, email: true },
    orderBy: { createdAt: "asc" },
  });

  if (recipients.length === 0) {
    throw new Error("There are no active author accounts to email.");
  }

  const submitUrl = settings.cfpButtonUrl?.trim() || `${SITE_URL}/author/submit`;
  const deadline = formatDeadline(settings.cfpDeadline);

  let sent = 0;
  let failed = 0;

  for (const [index, recipient] of recipients.entries()) {
    if (index > 0) await wait(DELAY_BETWEEN_EMAILS_MS);

    const content = callForPapersEmail({
      name: recipient.name || "Author",
      title: settings.cfpTitle.trim(),
      message: settings.cfpMessage.trim(),
      deadline,
      submitUrl,
      buttonText: settings.cfpButtonText?.trim() || "Submit Your Manuscript",
      detailsUrl: `${SITE_URL}/call-for-papers`,
    });

    try {
      await sendEmail({
        to: recipient.email,
        subject: content.subject,
        html: content.html,
        text: content.text,
      });
      sent += 1;
    } catch (error) {
      failed += 1;
      logger.error("Call-for-papers email failed", {
        event: "CALL_FOR_PAPERS_EMAIL_FAILED",
        userId: recipient.id,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  await prisma.activityLog.create({
    data: {
      userId: sentById,
      action: "CREATE",
      entity: LOG_ENTITY,
      entityId: journalId,
      metadata: {
        event: "CALL_FOR_PAPERS_EMAILED",
        title: settings.cfpTitle,
        sent,
        failed,
      },
    },
  });

  return { sent, failed };
}

import { after } from "next/server";

import { sendEmail } from "@/lib/email/send-email";
import { adminActivityAlertEmail } from "@/lib/email/templates";
import { logger } from "@/lib/logger";
import { prisma } from "@/lib/prisma";

/*
 * Emails the site administrator about every activity-log entry, so any
 * activity on the site reaches one inbox. Runs after the response is sent
 * and re-reads the entry first, so an action whose transaction was rolled
 * back never produces an alert. Never throws.
 */

const DEFAULT_RECIPIENT = "admin@ijkri.org";

// Entries that only record that an email went out (or failed): the
// activity they belong to already produced its own alert.
const SKIPPED_EVENT = /_EMAIL_(SENT|FAILED|RESENT)$/;

const HIDDEN_KEYS = /pass|token|secret|hash|otp|code|signature|ip(address)?$|useragent|bank|account(number)?$/i;

const MAX_DETAILS = 14;
const MAX_VALUE_LENGTH = 300;

function humanise(value: string): string {
  return value
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/^\w/, (character) => character.toUpperCase());
}

function formatValue(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null;

  const text =
    typeof value === "string" || typeof value === "number" || typeof value === "boolean"
      ? String(value)
      : JSON.stringify(value);

  return text.length > MAX_VALUE_LENGTH ? `${text.slice(0, MAX_VALUE_LENGTH)}…` : text;
}

function adminLink(entity: string | null, entityId: string | null, appUrl: string): string | null {
  switch (entity) {
    case "Submission":
      return entityId ? `${appUrl}/admin/submissions/${entityId}` : `${appUrl}/admin/submissions`;
    case "Article":
      return `${appUrl}/admin/articles`;
    case "User":
      return `${appUrl}/admin/users`;
    case "CareerApplication":
      return `${appUrl}/admin/career-applications`;
    case "ReviewerApplication":
      return `${appUrl}/admin/reviewer-applications`;
    case "Invoice":
    case "Payment":
      return `${appUrl}/admin/invoices`;
    default:
      return `${appUrl}/admin`;
  }
}

async function sendAdminActivityEmail(activityLogId: string): Promise<void> {
  try {
    const entry = await prisma.activityLog.findUnique({
      where: { id: activityLogId },
    });

    // Missing means the surrounding transaction rolled back.
    if (!entry) return;

    const user = entry.userId
      ? await prisma.user.findUnique({
          where: { id: entry.userId },
          select: { name: true, email: true },
        })
      : null;

    const metadata =
      entry.metadata && typeof entry.metadata === "object" && !Array.isArray(entry.metadata)
        ? (entry.metadata as Record<string, unknown>)
        : {};

    const event = typeof metadata.event === "string" ? metadata.event : "";

    if (event && SKIPPED_EVENT.test(event)) return;

    const recipient = process.env.ADMIN_ACTIVITY_EMAIL?.trim() || DEFAULT_RECIPIENT;

    const appUrl = (
      process.env.NEXT_PUBLIC_APP_URL || process.env.NEXT_PUBLIC_SITE_URL || "https://www.ijkri.org"
    ).replace(/\/+$/, "");

    const details = Object.entries(metadata)
      .filter(([key]) => key !== "event" && !HIDDEN_KEYS.test(key))
      .map(([key, value]) => [humanise(key), formatValue(value)] as const)
      .filter((pair): pair is readonly [string, string] => pair[1] !== null)
      .slice(0, MAX_DETAILS)
      .map(([key, value]) => [key, value] as [string, string]);

    const email = adminActivityAlertEmail({
      eventLabel: humanise(event || `${entry.action} ${entry.entity ?? ""}`.trim()),
      actor: user ? `${user.name} (${user.email})` : "System",
      entity: [entry.entity, entry.entityId].filter(Boolean).join(" ") || "—",
      occurredAt: `${entry.createdAt.toUTCString()}`,
      details,
      adminUrl: adminLink(entry.entity, entry.entityId, appUrl),
    });

    await sendEmail({ to: recipient, ...email });
  } catch (error) {
    logger.error("Admin activity email failed", error, {
      event: "ADMIN_ACTIVITY_EMAIL_FAILED",
      activityLogId,
    });
  }
}

export function queueAdminActivityEmail(activityLogId: string): void {
  try {
    // Inside a request: run once the response has been sent.
    after(() => sendAdminActivityEmail(activityLogId));
  } catch {
    // Outside a request (scripts): send without blocking the caller.
    void sendAdminActivityEmail(activityLogId);
  }
}

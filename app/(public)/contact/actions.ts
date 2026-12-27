"use server";

import { z } from "zod";

import { sendEmail } from "@/lib/email/send-email";
import { runFormAction, type FormActionState } from "@/lib/forms/run-form-action";
import { logger } from "@/lib/logger";
import { notifyStaffActionNeeded } from "@/lib/notifications/notify-staff";
import { prisma } from "@/lib/prisma";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/security/client-request-info";
import { assertHoneypotEmpty } from "@/lib/security/honeypot";
import { verifyTurnstileToken } from "@/lib/security/verify-turnstile";

import { ENQUIRY_CATEGORIES } from "./categories";

const ContactSchema = z.object({
    fullName: z.string().trim().min(2, "Enter your full name.").max(150),
    email: z.string().trim().email("Enter a valid email address.").max(200),
    institution: z.string().trim().max(200).optional(),
    country: z.string().trim().max(100).optional(),
    category: z.enum(ENQUIRY_CATEGORIES, { message: "Choose an enquiry category." }),
    subject: z.string().trim().min(3, "Enter a subject.").max(200),
    message: z.string().trim().min(10, "Your message is too short.").max(5000),
    attachmentUrl: z
        .string()
        .trim()
        .url("The supporting file link must be a full web address.")
        .max(500)
        .optional(),
    consent: z.literal("true", { message: "Please tick the confirmation box." }),
});

function escapeHtml(value: string) {
    return value
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;");
}

/**
 * Contact form: emails the editorial office (reply goes straight to the
 * sender), notifies staff in the dashboard and keeps a copy in the
 * activity log.
 */
export async function sendContactEnquiry(
    _previousState: FormActionState,
    formData: FormData,
): Promise<FormActionState> {
    return runFormAction(async () => {
        assertHoneypotEmpty(formData, { event: "CONTACT_FORM" });

        await enforceRateLimit("contact-form", (await getClientIp()) ?? "unknown");
        await verifyTurnstileToken(formData);

        const optional = (key: string) => {
            const value = String(formData.get(key) ?? "").trim();
            return value ? value : undefined;
        };

        const parsed = ContactSchema.safeParse({
            fullName: formData.get("fullName"),
            email: formData.get("email"),
            institution: optional("institution"),
            country: optional("country"),
            category: formData.get("category"),
            subject: formData.get("subject"),
            message: formData.get("message"),
            attachmentUrl: optional("attachmentUrl"),
            consent: formData.get("consent"),
        });

        if (!parsed.success) {
            throw new Error(parsed.error.issues[0]?.message ?? "Check the form and try again.");
        }

        const data = parsed.data;

        const journal = await prisma.journal.findFirst({
            where: { isActive: true },
            orderBy: { createdAt: "asc" },
            select: { id: true, contactEmail: true },
        });

        const to = journal?.contactEmail || process.env.EMAIL_REPLY_TO;

        if (!journal || !to) {
            logger.error("Contact form has no destination address", { event: "CONTACT_FORM_NO_ADDRESS" });
            throw new Error("The contact form is unavailable right now. Please email the editorial office directly.");
        }

        const rows: [string, string | undefined][] = [
            ["Name", data.fullName],
            ["Email", data.email],
            ["Institution", data.institution],
            ["Country", data.country],
            ["Category", data.category],
            ["Supporting file", data.attachmentUrl],
        ];

        await sendEmail({
            to,
            replyTo: data.email,
            subject: `[Contact] ${data.category}: ${data.subject}`,
            text: [
                ...rows.filter(([, value]) => value).map(([label, value]) => `${label}: ${value}`),
                "",
                data.message,
            ].join("\n"),
            html: `
                <table cellpadding="4" style="font-family:Arial,sans-serif;font-size:14px">
                    ${rows
                        .filter(([, value]) => value)
                        .map(([label, value]) => `<tr><td><strong>${label}</strong></td><td>${escapeHtml(value ?? "")}</td></tr>`)
                        .join("")}
                </table>
                <p style="font-family:Arial,sans-serif;font-size:14px;white-space:pre-wrap">${escapeHtml(data.message)}</p>
            `,
        });

        await prisma.$transaction(async (tx) => {
            await tx.activityLog.create({
                data: {
                    action: "CREATE",
                    entity: "ContactEnquiry",
                    metadata: { event: "CONTACT_ENQUIRY", ...data },
                },
            });

            await notifyStaffActionNeeded(tx, {
                journalId: journal.id,
                type: "GENERAL",
                title: `Contact enquiry: ${data.category}`,
                message: `${data.fullName} (${data.email}): ${data.subject}`.slice(0, 500),
                link: "/admin/activity-log",
            });
        });

        return "Thank you. Your enquiry has been sent to the editorial office, and we will reply to the email address you gave.";
    }, { action: "sendContactEnquiry" });
}

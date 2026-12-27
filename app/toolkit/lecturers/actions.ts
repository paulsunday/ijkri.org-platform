"use server";

import { z } from "zod";

import { requireActionUser } from "@/lib/auth/current-user";
import { runFormAction, type FormActionState } from "@/lib/forms/run-form-action";
import { notifyStaffActionNeeded } from "@/lib/notifications/notify-staff";
import { prisma } from "@/lib/prisma";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getToolkitJournalId } from "@/lib/research-toolkit/topics";

const LecturerRequestSchema = z.object({
    institution: z.string().trim().min(2, "Enter your institution.").max(200),
    department: z.string().trim().min(2, "Enter your department.").max(200),
    position: z.string().trim().min(2, "Enter your position.").max(120),
    studentCount: z.coerce
        .number()
        .int()
        .min(1, "How many people do you supervise or teach?")
        .max(5000),
    note: z.string().trim().max(1000).optional(),
});

/**
 * A lecturer or supervisor asks for free full access. Staff are notified
 * and grant it from Admin → Research Toolkit ("Grant access").
 */
export async function requestLecturerAccess(
    _previousState: FormActionState,
    formData: FormData,
): Promise<FormActionState> {
    return runFormAction(async () => {
        const user = await requireActionUser();

        await enforceRateLimit("lecturer-access", user.id);

        const parsed = LecturerRequestSchema.safeParse({
            institution: formData.get("institution"),
            department: formData.get("department"),
            position: formData.get("position"),
            studentCount: formData.get("studentCount"),
            note: formData.get("note") || undefined,
        });

        if (!parsed.success) {
            throw new Error(
                parsed.error.issues[0]?.message ?? "Check the form and try again.",
            );
        }

        const data = parsed.data;

        const journalId = await getToolkitJournalId();

        await prisma.$transaction(async (tx) => {
            await tx.activityLog.create({
                data: {
                    userId: user.id,
                    action: "CREATE",
                    entity: "LecturerAccessRequest",
                    entityId: user.id,
                    metadata: {
                        event: "LECTURER_ACCESS_REQUESTED",
                        name: user.name,
                        email: user.email,
                        ...data,
                    },
                },
            });

            await notifyStaffActionNeeded(tx, {
                journalId,
                type: "RESEARCH_TOOLKIT",
                title: "Lecturer toolkit access requested",
                message: `${user.name} (${data.position}, ${data.department}, ${data.institution}) asks for free toolkit access for about ${data.studentCount} students or researchers. Grant it with their email: ${user.email}.`,
                link: "/admin/research-toolkit",
            });
        });

        return "Thank you. We'll review your request and unlock the full workbench on your account, usually within two working days.";
    }, { action: "requestLecturerAccess" });
}

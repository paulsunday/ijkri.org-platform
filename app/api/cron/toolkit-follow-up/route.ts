import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

import { sendEmail } from "@/lib/email/send-email";
import { toolkitFollowUpEmail } from "@/lib/email/templates";
import { logger } from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import {
    dueFollowUpStage,
    FOLLOW_UP_DAYS,
    toolkitUnsubscribeUrl,
} from "@/lib/research-toolkit/follow-up";
import { isFreePublicationOffered } from "@/lib/submissions/publication-option";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Keeps each run well inside the time limit and the email provider's rate.
const BATCH_SIZE = 40;

function isAuthorized(request: NextRequest): boolean {
    const cronSecret = process.env.CRON_SECRET;

    if (!cronSecret) {
        logger.error("CRON_SECRET is not configured");

        return false;
    }

    const authorization = request.headers.get("authorization") ?? "";
    const supplied = Buffer.from(authorization.replace(/^Bearer\s+/i, "").trim());
    const expected = Buffer.from(cronSecret);

    return (
        authorization.startsWith("Bearer ") &&
        supplied.length === expected.length &&
        timingSafeEqual(supplied, expected)
    );
}

export async function GET(request: NextRequest) {
    if (!isAuthorized(request)) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const journal = await prisma.journal.findFirst({
        where: { isActive: true },
        orderBy: { createdAt: "asc" },
        select: {
            id: true,
            apcEnabled: true,
            freePublicationEnabled: true,
            toolkitFollowUpEmailsEnabled: true,
        },
    });

    if (!journal?.toolkitFollowUpEmailsEnabled) {
        return NextResponse.json({ skipped: "Follow-up emails are switched off." });
    }

    const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://www.ijkri.org").replace(/\/+$/, "");
    const earliestFirstTopic = new Date(Date.now() - FOLLOW_UP_DAYS[1] * 24 * 60 * 60 * 1000);

    const candidates = await prisma.user.findMany({
        where: {
            isActive: true,
            emailVerified: { not: null },
            toolkitEmailsOptOut: false,
            toolkitFollowUpStage: { lt: 3 },
            researchTopics: {
                some: { journalId: journal.id, createdAt: { lte: earliestFirstTopic } },
            },
            // Already publishing with us: nothing to nudge.
            submissions: { none: {} },
        },
        select: {
            id: true,
            name: true,
            email: true,
            toolkitFollowUpStage: true,
            toolkitFollowUpSentAt: true,
            researchTopics: {
                where: { journalId: journal.id },
                orderBy: { createdAt: "asc" },
                take: 1,
                select: { createdAt: true },
            },
        },
        orderBy: { createdAt: "asc" },
        take: BATCH_SIZE * 3,
    });

    let sent = 0;
    let failed = 0;

    for (const user of candidates) {
        if (sent >= BATCH_SIZE) {
            break;
        }

        const firstTopicAt = user.researchTopics[0]?.createdAt;

        if (!firstTopicAt) {
            continue;
        }

        const stage = dueFollowUpStage({
            firstTopicAt,
            currentStage: user.toolkitFollowUpStage,
            lastSentAt: user.toolkitFollowUpSentAt,
        });

        if (!stage) {
            continue;
        }

        // Claim the stage first so an overlapping run can't send it twice.
        const claimed = await prisma.user.updateMany({
            where: { id: user.id, toolkitFollowUpStage: user.toolkitFollowUpStage },
            data: { toolkitFollowUpStage: stage, toolkitFollowUpSentAt: new Date() },
        });

        if (claimed.count !== 1) {
            continue;
        }

        const email = toolkitFollowUpEmail({
            name: user.name,
            appUrl,
            stage,
            freePublication: isFreePublicationOffered(journal),
            unsubscribeUrl: toolkitUnsubscribeUrl(appUrl, user.id),
        });

        try {
            await sendEmail({
                to: user.email,
                subject: email.subject,
                html: email.html,
                text: email.text,
            });
            sent += 1;
        } catch (error) {
            failed += 1;
            logger.error("Toolkit follow-up email failed", error, {
                event: "TOOLKIT_FOLLOW_UP_FAILED",
                userId: user.id,
                stage,
            });
        }
    }

    return NextResponse.json({ sent, failed });
}

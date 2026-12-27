import { createHmac, timingSafeEqual } from "node:crypto";

import type { ToolkitFollowUpStage } from "@/lib/email/templates";

/*
 * "Publish your finished project" emails to toolkit users, 3, 6 and 12
 * months after their first topic. Each user gets each stage at most once,
 * never more than one email a month, and none after they submit a
 * manuscript or opt out.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

export const FOLLOW_UP_DAYS: Record<ToolkitFollowUpStage, number> = {
    1: 90,
    2: 180,
    3: 365,
};

const MIN_GAP_DAYS = 30;

/** The stage due now, or null when nothing should be sent. */
export function dueFollowUpStage({
    firstTopicAt,
    currentStage,
    lastSentAt,
    now = new Date(),
}: {
    firstTopicAt: Date;
    currentStage: number;
    lastSentAt: Date | null;
    now?: Date;
}): ToolkitFollowUpStage | null {
    if (lastSentAt && now.getTime() - lastSentAt.getTime() < MIN_GAP_DAYS * DAY_MS) {
        return null;
    }

    const ageDays = (now.getTime() - firstTopicAt.getTime()) / DAY_MS;

    // Latest stage reached; earlier missed stages are skipped, not sent late.
    const reached = ([3, 2, 1] as const).find(
        (stage) => ageDays >= FOLLOW_UP_DAYS[stage],
    );

    return reached && reached > currentStage ? reached : null;
}

function secret() {
    const value = process.env.AUTH_SECRET || process.env.BETTER_AUTH_SECRET;

    if (!value) {
        throw new Error("AUTH_SECRET is not configured.");
    }

    return value;
}

export function toolkitUnsubscribeToken(userId: string) {
    return createHmac("sha256", secret())
        .update(`toolkit-follow-up-unsubscribe:${userId}`)
        .digest("base64url");
}

export function isValidToolkitUnsubscribeToken(userId: string, token: string) {
    if (!userId || !token) {
        return false;
    }

    const expected = Buffer.from(toolkitUnsubscribeToken(userId));
    const given = Buffer.from(token);

    return expected.length === given.length && timingSafeEqual(expected, given);
}

export function toolkitUnsubscribeUrl(appUrl: string, userId: string) {
    return `${appUrl.replace(/\/+$/, "")}/unsubscribe/toolkit?u=${encodeURIComponent(userId)}&t=${toolkitUnsubscribeToken(userId)}`;
}

import "server-only";

import { logger } from "@/lib/logger";
import { prisma } from "@/lib/prisma";

/*
 * Toolkit share links: a student shares /toolkit?tref=<their user id>.
 * Each friend who signs up through it and activates their account counts
 * towards a free toolkit unlock for the student (the journal's
 * toolkitReferralsForUnlock, 0 = off). Only activated accounts count, so
 * unverified throwaway sign-ups earn nothing.
 */

const REF_PATTERN = /^[a-z0-9]{20,40}$/i;

/** The share link a student gives to friends. */
export function toolkitShareUrl(appUrl: string, userId: string) {
    return `${appUrl.replace(/\/+$/, "")}/toolkit?tref=${encodeURIComponent(userId)}`;
}

/** A well-formed referrer id from a query string, or null. */
export function parseToolkitRef(value: unknown): string | null {
    const ref = Array.isArray(value) ? value[0] : value;

    return typeof ref === "string" && REF_PATTERN.test(ref.trim())
        ? ref.trim()
        : null;
}

/** Resolves a submitted ref to an existing, active referrer's id. */
export async function resolveToolkitReferrer(
    value: unknown,
): Promise<string | null> {
    const ref = parseToolkitRef(value);

    if (!ref) {
        return null;
    }

    const referrer = await prisma.user.findUnique({
        where: { id: ref },
        select: { id: true, isActive: true },
    });

    return referrer?.isActive ? referrer.id : null;
}

export function referralsStillNeeded(activated: number, threshold: number) {
    return threshold > 0 ? Math.max(0, threshold - activated) : null;
}

export async function getToolkitReferralProgress(
    userId: string,
    journalId: string,
) {
    const [journal, activated] = await Promise.all([
        prisma.journal.findUnique({
            where: { id: journalId },
            select: { toolkitReferralsForUnlock: true },
        }),
        prisma.user.count({
            where: { toolkitReferredById: userId, emailVerified: { not: null } },
        }),
    ]);

    const threshold = journal?.toolkitReferralsForUnlock ?? 0;

    return {
        activated,
        threshold,
        remaining: referralsStillNeeded(activated, threshold),
    };
}

/**
 * Called when a referred account is activated. Grants the referrer a free
 * unlock once enough of their referrals are active. Never throws: a
 * failure here must not break account activation.
 */
export async function rewardToolkitReferrer(referredUserId: string) {
    try {
        const referred = await prisma.user.findUnique({
            where: { id: referredUserId },
            select: { toolkitReferredById: true },
        });

        const referrerId = referred?.toolkitReferredById;

        if (!referrerId) {
            return;
        }

        const journal = await prisma.journal.findFirst({
            where: { isActive: true },
            orderBy: { createdAt: "asc" },
            select: {
                id: true,
                currency: true,
                toolkitReferralsForUnlock: true,
            },
        });

        if (!journal || journal.toolkitReferralsForUnlock <= 0) {
            return;
        }

        const { activated } = await getToolkitReferralProgress(
            referrerId,
            journal.id,
        );

        if (activated < journal.toolkitReferralsForUnlock) {
            return;
        }

        const existing = await prisma.toolkitAccess.findUnique({
            where: {
                userId_journalId: { userId: referrerId, journalId: journal.id },
            },
            select: { grantedAt: true, revokedAt: true },
        });

        // Already unlocked, or an admin revoked it: leave it alone.
        if (existing?.grantedAt || existing?.revokedAt) {
            return;
        }

        const now = new Date();

        await prisma.$transaction(async (tx) => {
            await tx.toolkitAccess.upsert({
                where: {
                    userId_journalId: {
                        userId: referrerId,
                        journalId: journal.id,
                    },
                },
                create: {
                    userId: referrerId,
                    journalId: journal.id,
                    amount: 0,
                    currency: journal.currency,
                    grantedAt: now,
                },
                update: { grantedAt: now, amount: 0 },
            });

            await tx.notification.create({
                data: {
                    userId: referrerId,
                    type: "RESEARCH_TOOLKIT",
                    title: "Your full toolkit is unlocked",
                    message: `${activated} friends joined through your share link, so the full Topic Workbench is now free for you.`,
                    link: "/toolkit",
                },
            });

            await tx.activityLog.create({
                data: {
                    userId: referrerId,
                    action: "UPDATE",
                    entity: "ToolkitAccess",
                    entityId: referrerId,
                    metadata: {
                        event: "TOOLKIT_REFERRAL_UNLOCK",
                        activatedReferrals: activated,
                        threshold: journal.toolkitReferralsForUnlock,
                    },
                },
            });
        });
    } catch (error) {
        logger.error("Toolkit referral reward failed", error, {
            event: "TOOLKIT_REFERRAL_REWARD_FAILED",
            referredUserId,
        });
    }
}

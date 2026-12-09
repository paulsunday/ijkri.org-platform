import { sendEmail } from "@/lib/email/send-email";
import { articlePublishedEmail } from "@/lib/email/templates";
import { logger } from "@/lib/logger";
import { readArticlePdf } from "@/lib/pdf/read-article-pdf";
import { prisma } from "@/lib/prisma";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Tells the authors their article is live: an in-app notification for
 * the submitting account (unless the caller already created one) and an
 * email, with the published PDF attached, to the submitting author and
 * every listed co-author who has an email address. Never throws, so it
 * can't undo a publication that already committed.
 */
export async function notifyArticlePublished({
    articleId,
    createInAppNotification = true,
}: {
    articleId: string;
    createInAppNotification?: boolean;
}) {
    try {
        const article = await prisma.article.findUnique({
            where: { id: articleId },
            select: {
                id: true,
                title: true,
                slug: true,
                doi: true,
                status: true,
                pdfUrl: true,
                submissionId: true,
                journal: { select: { name: true } },
                authors: {
                    select: { fullName: true, email: true },
                    orderBy: { sortOrder: "asc" },
                },
                submission: {
                    select: {
                        authorId: true,
                        author: { select: { name: true, email: true } },
                    },
                },
            },
        });

        if (!article || article.status !== "PUBLISHED") {
            return;
        }

        if (createInAppNotification && article.submission) {
            await prisma.notification.create({
                data: {
                    userId: article.submission.authorId,
                    type: "PUBLICATION",
                    title: "Article Published",
                    message: `Your article "${article.title}" has been published.`,
                    link: `/author/submissions/${article.submissionId}`,
                },
            });
        }

        // Submitting author first, then co-authors; one email per address.
        const recipients = new Map<string, string>();
        const addRecipient = (email: string | null | undefined, name: string | null | undefined) => {
            const address = (email ?? "").trim().toLowerCase();
            if (EMAIL.test(address) && !recipients.has(address)) {
                recipients.set(address, name?.trim() || "Author");
            }
        };

        addRecipient(article.submission?.author.email, article.submission?.author.name);
        for (const author of article.authors) addRecipient(author.email, author.fullName);

        if (recipients.size === 0) {
            return;
        }

        const appUrl = (
            process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
        ).replace(/\/$/, "");
        const articleUrl = `${appUrl}/articles/${article.slug}`;

        const pdf = await readArticlePdf(article);
        const attachments = pdf
            ? [{ filename: `${article.slug.slice(0, 80)}.pdf`, content: Buffer.from(pdf) }]
            : undefined;

        const sentTo: string[] = [];

        for (const [address, name] of recipients) {
            const email = articlePublishedEmail({
                authorName: name,
                journalName: article.journal.name,
                articleTitle: article.title,
                articleUrl,
                doi: article.doi,
                pdfAttached: Boolean(attachments),
            });

            try {
                await sendEmail({ to: address, ...email, attachments });
                sentTo.push(address);
            } catch (error) {
                logger.error("Article published email failed", error, {
                    event: "ARTICLE_PUBLISHED_EMAIL_FAILED",
                    articleId,
                });
            }
        }

        await prisma.activityLog.create({
            data: {
                userId: article.submission?.authorId ?? null,
                action: "UPDATE",
                entity: "Article",
                entityId: article.id,
                metadata: {
                    event: "ARTICLE_PUBLISHED_EMAIL_SENT",
                    to: sentTo,
                    pdfAttached: Boolean(attachments),
                },
            },
        });
    } catch (error) {
        logger.error("Article published notification failed", error, {
            event: "ARTICLE_PUBLISHED_NOTIFICATION_FAILED",
            articleId,
        });
    }
}

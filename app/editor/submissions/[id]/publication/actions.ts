"use server";

import {
    articleIsPaidForOption,
    type PublicationOptionValue,
} from "@/lib/submissions/publication-option";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { notifyArticlePublished } from "@/lib/notifications/notify-article-published";

import {
    isSuperAdmin,
    requireAnyActionRole,
} from "@/lib/auth/permissions";
import { EDITORIAL_ROLES } from "@/lib/auth/role-groups";
import { prisma } from "@/lib/prisma";
import { normalizeDoi } from "@/lib/doi";
import { upsertKeywordIds } from "@/lib/keywords/upsert-keywords";
import { extractAbstractKeywords } from "@/lib/seo/article-seo";

function slugify(value: string) {
    return value
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
}

function publicationAccess(option: PublicationOptionValue) {
    const isPaid = articleIsPaidForOption(option);

    return {
        isPaid,
        accessType: isPaid
            ? ("SUBSCRIPTION_OR_PAY_PER_VIEW" as const)
            : ("OPEN_ACCESS" as const),
    };
}

export async function publishSubmission(
    formData: FormData,
) {
    const editor =
        await requireAnyActionRole(EDITORIAL_ROLES);

    const submissionId = String(
        formData.get("submissionId") || "",
    ).trim();

    const issueId = String(
        formData.get("issueId") || "",
    ).trim();

    // Rejects placeholders like "10.xxxxxx"; blank means no DOI yet.
    const doi =
        normalizeDoi(String(formData.get("doi") || "")) ?? "";

    const publicationDateValue = String(
        formData.get("publicationDate") || "",
    ).trim();

    const pdfUrl = String(
        formData.get("pdfUrl") || "",
    ).trim();

    if (!submissionId) {
        throw new Error(
            "Submission ID is missing.",
        );
    }

    if (!issueId) {
        throw new Error("Select an issue.");
    }

    if (!publicationDateValue) {
        throw new Error(
            "Publication date is required.",
        );
    }

    const publicationDate = new Date(
        `${publicationDateValue}T12:00:00`,
    );

    if (
        Number.isNaN(
            publicationDate.getTime(),
        )
    ) {
        throw new Error(
            "The publication date is invalid.",
        );
    }

    const submission =
        await prisma.submission.findUnique({
            where: {
                id: submissionId,
            },

            include: {
                author: true,
                journal: true,

                submissionAuthors: {
                    orderBy: {
                        sortOrder: "asc",
                    },
                },

                keywords: {
                    include: {
                        keyword: true,
                    },
                },

                productionFiles: {
                    where: {
                        isFinal: true,
                    },

                    orderBy: {
                        createdAt: "desc",
                    },
                },

                invoice: {
                    select: {
                        invoiceNumber: true,
                        status: true,
                    },
                },

                agreement: {
                    select: {
                        status: true,
                    },
                },
            },
        });

    if (!submission) {
        throw new Error(
            "Submission not found.",
        );
    }

    /*
     * A super admin may fast-track: publish from any stage, skipping
     * review, production, APC and agreement checks. What was skipped is
     * recorded in the activity log below.
     */
    const fastTrack = isSuperAdmin(editor);
    const skippedChecks: string[] = [];

    if (submission.status === "PUBLISHED") {
        throw new Error(
            "This submission has already been published.",
        );
    }

    if (
        submission.status !==
        "READY_FOR_PUBLICATION"
    ) {
        if (!fastTrack) {
            throw new Error(
                "Only a submission ready for publication can be published.",
            );
        }

        skippedChecks.push(`status:${submission.status}`);
    }

    /*
     * A submission with no invoice at all was never charged an
     * APC (e.g. the journal's APC amount was unset) and is not
     * blocked. A submission with an invoice must have it fully
     * paid or fully waived before the article can go live.
     *
     * PARTIALLY_WAIVED does NOT count as settled: the schema has
     * no field tracking the remaining outstanding balance for a
     * partial waiver, and completePayment() refuses to accept a
     * payment against a partially waived invoice (it requires
     * administrative review). Treating it as settled here would
     * let an article publish with an unresolved balance.
     */
    const apcSettled =
        !submission.invoice ||
        submission.invoice.status === "PAID" ||
        submission.invoice.status === "WAIVED";

    if (!apcSettled && fastTrack) {
        skippedChecks.push(`apc:${submission.invoice?.status}`);
    } else if (!apcSettled) {
        throw new Error(
            `This article cannot be published until its APC invoice (${submission.invoice?.invoiceNumber}) is paid or waived. Current status: ${submission.invoice?.status
                .replaceAll("_", " ")
                .toLowerCase()}.`,
        );
    }

    /*
     * The agreement is only auto-sent once an APC invoice is paid
     * or waived (see lib/agreements/send-agreement.ts). A
     * submission with no invoice at all was never charged an APC
     * in the first place (same case as apcSettled above), so it
     * never gets an agreement either — mirroring that same "not
     * blocked" treatment here avoids a dead end for a journal with
     * no APC configured.
     */
    const agreementRequired = Boolean(submission.invoice);

    const agreementSettled =
        !agreementRequired ||
        submission.agreement?.status === "SIGNED";

    if (!agreementSettled && fastTrack) {
        skippedChecks.push(
            `agreement:${submission.agreement?.status ?? "NOT_SENT"}`,
        );
    } else if (!agreementSettled) {
        throw new Error(
            submission.agreement
                ? "This article cannot be published until the publication agreement has been signed by all required signers."
                : "This article cannot be published until the publication agreement has been sent and signed.",
        );
    }

    const issue =
        await prisma.issue.findUnique({
            where: {
                id: issueId,
            },

            include: {
                volume: true,
            },
        });

    if (!issue) {
        throw new Error(
            "Issue not found.",
        );
    }

    if (
        issue.journalId !==
        submission.journalId
    ) {
        throw new Error(
            "The selected issue does not belong to this journal.",
        );
    }

    if (!isSuperAdmin(editor)) {
        const publicationRole =
            await prisma.userJournalRole.findFirst({
                where: {
                    userId: editor.id,
                    journalId:
                        submission.journalId,
                    role: {
                        in: [
                            "SUPER_ADMIN",
                            "ADMIN",
                            "EDITOR_IN_CHIEF",
                            "MANAGING_EDITOR",
                            "SECTION_EDITOR",
                            "PUBLISHER",
                        ],
                    },
                },

                select: {
                    id: true,
                },
            });

        if (!publicationRole) {
            throw new Error(
                "You do not have publication permission for this journal.",
            );
        }
    }

    const finalPdf =
        submission.productionFiles.find(
            (file) =>
                file.fileType ===
                "PDF_GALLEY" ||
                file.fileType ===
                "FINAL_PUBLICATION_FILE" ||
                file.fileType ===
                "PROOF_FILE",
        );

    const articlePdfUrl = finalPdf
        ? `/api/production-files/${finalPdf.id}/download`
        : pdfUrl || null;

    const baseSlug = slugify(
        submission.title,
    );

    const existingArticle =
        await prisma.article.findUnique({
            where: {
                submissionId,
            },
        });

    const articleSlug =
        existingArticle?.slug ||
        `${baseSlug}-${submission.id.slice(-6)}`;

    const publicationAuthors =
        submission.submissionAuthors.length > 0
            ? submission.submissionAuthors
            : [
                {
                    fullName:
                        submission.author.name,
                    email:
                        submission.author.email,
                    affiliation:
                        submission.author
                            .affiliation,
                    department: null,
                    country:
                        submission.author
                            .country,
                    orcid:
                        submission.author.orcid,
                    isCorresponding: true,
                    sortOrder: 1,
                },
            ];

    const publishedArticleId = await prisma.$transaction(
        async (tx) => {
            const article =
                await tx.article.upsert({
                    where: {
                        submissionId,
                    },

                    update: {
                        issueId,
                        journalId:
                            submission.journalId,
                        title:
                            submission.title,
                        abstract:
                            submission.abstract,
                        pdfUrl:
                            articlePdfUrl,
                        doi: doi || null,
                        status:
                            "PUBLISHED",
                        publishedAt:
                            publicationDate,
                    },

                    create: {
                        journalId:
                            submission.journalId,
                        issueId,
                        submissionId,
                        // Free publication: paid to read. Open access
                        // (APC paid): free to read.
                        ...publicationAccess(
                            submission.publicationOption,
                        ),
                        title:
                            submission.title,
                        slug:
                            articleSlug,
                        abstract:
                            submission.abstract,
                        pdfUrl:
                            articlePdfUrl,
                        doi: doi || null,
                        status:
                            "PUBLISHED",
                        publishedAt:
                            publicationDate,
                    },
                });

            await tx.articleAuthor.deleteMany({
                where: {
                    articleId:
                        article.id,
                },
            });

            await tx.articleAuthor.createMany({
                data: publicationAuthors.map(
                    (
                        publicationAuthor,
                        index,
                    ) => ({
                        articleId:
                            article.id,
                        fullName:
                            publicationAuthor.fullName,
                        email:
                            publicationAuthor.email ||
                            null,
                        affiliation:
                            publicationAuthor.affiliation ||
                            null,
                        country:
                            publicationAuthor.country ||
                            null,
                        orcid:
                            publicationAuthor.orcid ||
                            null,
                        isCorresponding:
                            publicationAuthor.isCorresponding,
                        sortOrder:
                            publicationAuthor.sortOrder ||
                            index + 1,
                    }),
                ),
            });

            await tx.articleKeyword.deleteMany({
                where: {
                    articleId:
                        article.id,
                },
            });

            /*
             * Keywords drive Google / Google Scholar indexing. Use the
             * submission's keywords, or the abstract's "Keywords:" line
             * when the author didn't enter any.
             */
            const keywordIds =
                submission.keywords.length > 0
                    ? submission.keywords.map(
                        (submissionKeyword) =>
                            submissionKeyword.keywordId,
                    )
                    : await upsertKeywordIds(
                        tx,
                        extractAbstractKeywords(
                            submission.abstract,
                        ),
                    );

            if (keywordIds.length > 0) {
                await tx.articleKeyword.createMany({
                    data: keywordIds.map(
                        (keywordId) => ({
                            articleId:
                                article.id,
                            keywordId,
                        }),
                    ),
                    skipDuplicates: true,
                });
            }

            if (doi) {
                await tx.doiRecord.upsert({
                    where: {
                        doi,
                    },

                    update: {
                        articleId:
                            article.id,
                        status:
                            "PENDING",
                        metadata: {
                            title:
                                submission.title,
                            journal:
                                submission.journal
                                    .name,
                            issueId,
                            volumeNumber:
                                issue.volume
                                    .number,
                            issueNumber:
                                issue.number,
                            publicationDate:
                                publicationDate.toISOString(),
                            authors:
                                publicationAuthors.map(
                                    (
                                        publicationAuthor,
                                    ) => ({
                                        fullName:
                                            publicationAuthor.fullName,
                                        email:
                                            publicationAuthor.email ||
                                            null,
                                        affiliation:
                                            publicationAuthor.affiliation ||
                                            null,
                                        country:
                                            publicationAuthor.country ||
                                            null,
                                        orcid:
                                            publicationAuthor.orcid ||
                                            null,
                                        sortOrder:
                                            publicationAuthor.sortOrder,
                                    }),
                                ),
                        },
                    },

                    create: {
                        articleId:
                            article.id,
                        doi,
                        status:
                            "PENDING",
                        metadata: {
                            title:
                                submission.title,
                            journal:
                                submission.journal
                                    .name,
                            issueId,
                            volumeNumber:
                                issue.volume
                                    .number,
                            issueNumber:
                                issue.number,
                            publicationDate:
                                publicationDate.toISOString(),
                            authors:
                                publicationAuthors.map(
                                    (
                                        publicationAuthor,
                                    ) => ({
                                        fullName:
                                            publicationAuthor.fullName,
                                        email:
                                            publicationAuthor.email ||
                                            null,
                                        affiliation:
                                            publicationAuthor.affiliation ||
                                            null,
                                        country:
                                            publicationAuthor.country ||
                                            null,
                                        orcid:
                                            publicationAuthor.orcid ||
                                            null,
                                        sortOrder:
                                            publicationAuthor.sortOrder,
                                    }),
                                ),
                        },
                    },
                });
            }

            await tx.submission.update({
                where: {
                    id: submissionId,
                },

                data: {
                    status:
                        "PUBLISHED",
                },
            });

            if (skippedChecks.length > 0) {
                // Fast-tracked: close open review and production work
                // so reviewers and staff stop getting reminders.
                await tx.reviewAssignment.updateMany({
                    where: {
                        submissionId,
                        status: { in: ["INVITED", "ACCEPTED"] },
                    },
                    data: { status: "CANCELLED" },
                });

                await tx.productionAssignment.updateMany({
                    where: {
                        submissionId,
                        status: {
                            in: [
                                "PENDING",
                                "IN_PROGRESS",
                                "SUBMITTED",
                                "CHANGES_REQUESTED",
                            ],
                        },
                    },
                    data: { status: "CANCELLED" },
                });
            }

            await tx.notification.create({
                data: {
                    userId:
                        submission.authorId,
                    type:
                        "PUBLICATION",
                    title:
                        "Article Published",
                    message:
                        `Your article "${submission.title}" has been published.`,
                    link:
                        `/author/submissions/${submissionId}`,
                },
            });

            await tx.activityLog.create({
                data: {
                    userId:
                        editor.id,
                    action:
                        "PUBLISH_ARTICLE",
                    entity:
                        "Article",
                    entityId:
                        article.id,
                    metadata: {
                        event: "ARTICLE_PUBLISHED",
                        submissionId,
                        fastTracked:
                            skippedChecks.length > 0,
                        skippedChecks,
                        previousSubmissionStatus:
                            submission.status,
                        issueId,
                        journalId: submission.journalId,
                        articleSlug,
                        doi: doi || null,
                        authorCount:
                            publicationAuthors.length,
                        authors:
                            publicationAuthors.map(
                                (
                                    publicationAuthor,
                                ) => ({
                                    fullName:
                                        publicationAuthor.fullName,
                                    sortOrder:
                                        publicationAuthor.sortOrder,
                                    isCorresponding:
                                        publicationAuthor.isCorresponding,
                                }),
                            ),
                        publishedAt:
                            publicationDate.toISOString(),
                    },
                },
            });

            return article.id;
        },
    );

    // The in-app notification was created above; this sends the email.
    after(() =>
        notifyArticlePublished({
            articleId: publishedArticleId,
            createInAppNotification: false,
        }),
    );

    revalidatePath(
        `/editor/submissions/${submissionId}`,
    );

    revalidatePath(
        `/editor/submissions/${submissionId}/publication`,
    );

    revalidatePath(
        `/author/submissions/${submissionId}`,
    );

    revalidatePath(
        "/current-issue",
    );

    revalidatePath(
        "/archives",
    );

    revalidatePath(
        "/admin/articles",
    );

    revalidatePath(
        "/admin/issues",
    );

    revalidatePath(
        "/editor/dashboard",
    );

    revalidatePath(
        "/author/dashboard",
    );

    redirect(
        `/editor/submissions/${submissionId}`,
    );
}
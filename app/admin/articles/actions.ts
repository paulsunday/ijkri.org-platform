"use server";

import { COUNTRIES } from "@/lib/constants/countries";
import { revalidatePath } from "next/cache";
import { after } from "next/server";

import {
    isSuperAdmin,
    requireAnyActionRole,
} from "@/lib/auth/permissions";
import { ADMIN_ROLES } from "@/lib/auth/role-groups";
import { embedPublishedArticlePdfMetadata } from "@/lib/pdf/publish-metadata";
import { Prisma } from "@/lib/generated/prisma";
import { prisma } from "@/lib/prisma";
import { processAmbassadorPublicationEvent } from "@/lib/ambassador/process-publication-event";
import { notifyArticlePublished } from "@/lib/notifications/notify-article-published";
import { uploadJournalFile } from "@/lib/storage/blob";
import { normalizeDoi } from "@/lib/doi";
import { upsertKeywordIds } from "@/lib/keywords/upsert-keywords";
import {
    extractAbstractKeywords,
    parseKeywordInput,
} from "@/lib/seo/article-seo";
import { parseAuthorLines } from "@/lib/articles/parse-author-lines";
import { isDirectArticlePdfUrl } from "@/lib/storage/direct-article-upload";
import { generateUniqueSlug } from "@/lib/slug";
import {
    runFormAction,
    type FormActionState,
} from "@/lib/forms/run-form-action";

const VALID_ARTICLE_STATUSES = [
    "DRAFT",
    "SCHEDULED",
    "PUBLISHED",
    "ARCHIVED",
] as const;

const ISSN_PATTERN = /^\d{4}-\d{3}[\dX]$/;

type ArticleStatusValue =
    (typeof VALID_ARTICLE_STATUSES)[number];

function slugify(value: string) {
    return value
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
}

function changeArticleStatusMessage(
    status: ArticleStatusValue,
) {
    switch (status) {
        case "PUBLISHED":
            return "Article published.";

        case "SCHEDULED":
            return "Article scheduled.";

        case "DRAFT":
            return "Article is now a draft and hidden from the public site.";

        case "ARCHIVED":
            return "Article archived.";

        default:
            return "Article status updated.";
    }
}

function refreshArticlePages(articleSlug?: string) {
    revalidatePath("/admin/articles");
    revalidatePath("/current-issue");
    revalidatePath("/archives");
    revalidatePath("/search");
    revalidatePath("/sitemap.xml");
    revalidatePath("/author/dashboard");

    if (articleSlug) {
        revalidatePath(`/articles/${articleSlug}`);
    }
}

async function verifyArticleAdminPermission(
    administratorId: string,
    journalId: string,
) {
    const administrator = await prisma.user.findUnique({
        where: {
            id: administratorId,
        },
        select: {
            roles: {
                select: {
                    role: true,
                    journalId: true,
                },
            },
        },
    });

    if (!administrator) {
        throw new Error("Administrator account not found.");
    }

    const isSuperAdmin = administrator.roles.some(
        (roleRecord) =>
            roleRecord.role === "SUPER_ADMIN",
    );

    if (isSuperAdmin) {
        return;
    }

    const hasJournalPermission =
        administrator.roles.some(
            (roleRecord) =>
                roleRecord.journalId === journalId &&
                ADMIN_ROLES.includes(roleRecord.role),
        );

    if (!hasJournalPermission) {
        throw new Error(
            "You do not have administrative permission for this journal.",
        );
    }
}

export async function updateArticle(
    _previousState: FormActionState,
    formData: FormData,
): Promise<FormActionState> {
    return runFormAction(async () => {
    const administrator =
        await requireAnyActionRole(ADMIN_ROLES);

    const articleId = String(
        formData.get("articleId") || "",
    ).trim();

    const title = String(
        formData.get("title") || "",
    ).trim();

    const abstract = String(
        formData.get("abstract") || "",
    ).trim();

    const issueIdValue = String(
        formData.get("issueId") || "",
    ).trim();

    // Rejects placeholders like "10.xxxxxx"; blank means no DOI yet.
    const doi =
        normalizeDoi(String(formData.get("doi") || "")) ?? "";

    const issn = String(
        formData.get("issn") || "",
    ).trim();

    const pdfUrl = String(
        formData.get("pdfUrl") || "",
    ).trim();

    const accessType = String(
        formData.get("accessType") || "",
    ).trim();

    const publicationDateValue = String(
        formData.get("publishedAt") || "",
    ).trim();

    const startPage = correctedPage(formData.get("startPage"), "first");
    const endPage = correctedPage(formData.get("endPage"), "last");

    if (!articleId) {
        throw new Error("Article ID is missing.");
    }

    if (endPage && !startPage) {
        throw new Error("Enter the first page as well as the last page.");
    }

    if (startPage && endPage && endPage < startPage) {
        throw new Error("The last page cannot be before the first page.");
    }

    if (!title) {
        throw new Error("Article title is required.");
    }

    if (!abstract) {
        throw new Error("Article abstract is required.");
    }

    const article = await prisma.article.findUnique({
        where: {
            id: articleId,
        },
        select: {
            id: true,
            journalId: true,
            title: true,
            slug: true,
            doi: true,
            issn: true,
            startPage: true,
            endPage: true,
            status: true,
            submissionId: true,
        },
    });

    if (!article) {
        throw new Error("Article not found.");
    }

    await verifyArticleAdminPermission(
        administrator.id,
        article.journalId,
    );

    if (
        article.status === "PUBLISHED" &&
        !isSuperAdmin(administrator)
    ) {
        throw new Error(
            "Only a super admin can edit a published article. Return it to Draft first, or ask a super admin to make this correction.",
        );
    }

    /*
     * Per-article price (super admin only). Blank = use the journal's
     * article price. Other admins can't change it.
     */
    const priceUpdate: { price?: Prisma.Decimal | null; isPaid?: boolean } = {};

    if (isSuperAdmin(administrator) && formData.has("isPaidField")) {
        priceUpdate.isPaid = formData.get("isPaid") === "on";
    }

    if (isSuperAdmin(administrator) && formData.has("price")) {
        const rawPrice = String(formData.get("price") ?? "").trim();

        if (!rawPrice) {
            priceUpdate.price = null;
        } else {
            const value = Number(rawPrice);

            if (!Number.isFinite(value) || value <= 0) {
                throw new Error("Article price must be a positive number, or blank to use the journal price.");
            }

            priceUpdate.price = new Prisma.Decimal(value.toFixed(2));
        }
    }

    if (issn && !ISSN_PATTERN.test(issn)) {
        throw new Error(
            "The article ISSN must be in the format 0000-000X.",
        );
    }

    let issueId: string | null = null;

    if (issueIdValue) {
        const issue = await prisma.issue.findUnique({
            where: {
                id: issueIdValue,
            },
            select: {
                id: true,
                journalId: true,
            },
        });

        if (!issue) {
            throw new Error("Selected issue not found.");
        }

        if (issue.journalId !== article.journalId) {
            throw new Error(
                "The selected issue does not belong to this article's journal.",
            );
        }

        issueId = issue.id;
    }

    let publishedAt: Date | null = null;

    if (publicationDateValue) {
        publishedAt = new Date(
            `${publicationDateValue}T12:00:00`,
        );

        if (Number.isNaN(publishedAt.getTime())) {
            throw new Error(
                "The publication date is invalid.",
            );
        }
    }

    // Internal downloads (e.g. from "Replace PDF File") are stored as a
    // relative /api/... path rather than an absolute URL; a leading "//"
    // is rejected since browsers treat that as protocol-relative.
    const isInternalPdfPath =
        pdfUrl.startsWith("/") && !pdfUrl.startsWith("//");

    if (pdfUrl && !isInternalPdfPath) {
        try {
            const parsedUrl = new URL(pdfUrl);

            if (
                parsedUrl.protocol !== "https:" &&
                parsedUrl.protocol !== "http:"
            ) {
                throw new Error();
            }
        } catch {
            throw new Error(
                "Enter a valid PDF URL: a full https:// link, or an internal /api/... path.",
            );
        }
    }

    const validAccessTypes = [
        "OPEN_ACCESS",
        "SUBSCRIPTION",
        "PAY_PER_VIEW",
        "SUBSCRIPTION_OR_PAY_PER_VIEW",
    ] as const;

    if (
        !validAccessTypes.includes(
            accessType as (typeof validAccessTypes)[number],
        )
    ) {
        throw new Error("Select a valid access type.");
    }

    const baseSlug = slugify(title);

    if (!baseSlug) {
        throw new Error(
            "The article title cannot produce a valid URL slug.",
        );
    }

    const newSlug =
        title === article.title
            ? article.slug
            : `${baseSlug}-${articleId.slice(-6)}`;

    const existingSlugArticle =
        await prisma.article.findFirst({
            where: {
                slug: newSlug,
                id: {
                    not: articleId,
                },
            },
            select: {
                id: true,
            },
        });

    if (existingSlugArticle) {
        throw new Error(
            "Another article already uses the generated URL slug.",
        );
    }

    if (doi) {
        const existingDoiArticle =
            await prisma.article.findFirst({
                where: {
                    doi,
                    id: {
                        not: articleId,
                    },
                },
                select: {
                    id: true,
                },
            });

        if (existingDoiArticle) {
            throw new Error(
                "This DOI is already assigned to another article.",
            );
        }
    }

    const updatedArticle =
        await prisma.$transaction(async (tx) => {
            const savedArticle = await tx.article.update({
                where: {
                    id: articleId,
                },
                data: {
                    title,
                    slug: newSlug,
                    abstract,
                    issueId,
                    doi: doi || null,
                    issn: issn || null,
                    pdfUrl: pdfUrl || null,
                    publishedAt,
                    startPage,
                    endPage,
                    accessType:
                        accessType as (typeof validAccessTypes)[number],
                    ...priceUpdate,
                },
                select: {
                    id: true,
                    slug: true,
                },
            });

            // Keywords (used for Google / Google Scholar indexing).
            if (formData.has("keywords")) {
                const keywordIds = await upsertKeywordIds(
                    tx,
                    parseKeywordInput(String(formData.get("keywords") || "")),
                );

                await tx.articleKeyword.deleteMany({ where: { articleId } });

                if (keywordIds.length > 0) {
                    await tx.articleKeyword.createMany({
                        data: keywordIds.map((keywordId) => ({
                            articleId,
                            keywordId,
                        })),
                        skipDuplicates: true,
                    });
                }
            }

            if (doi) {
                await tx.doiRecord.upsert({
                    where: {
                        doi,
                    },
                    update: {
                        articleId,
                        metadata: {
                            articleId,
                            title,
                            updatedAt: new Date().toISOString(),
                        },
                    },
                    create: {
                        articleId,
                        doi,
                        status: "PENDING",
                        metadata: {
                            articleId,
                            title,
                            createdAt: new Date().toISOString(),
                        },
                    },
                });

                if (article.doi && article.doi !== doi) {
                    await tx.doiRecord.deleteMany({
                        where: {
                            articleId,
                            doi: article.doi,
                        },
                    });
                }
            } else if (article.doi) {
                await tx.doiRecord.deleteMany({
                    where: {
                        articleId,
                    },
                });
            }

            await tx.activityLog.create({
                data: {
                    userId: administrator.id,
                    action: "UPDATE",
                    entity: "Article",
                    entityId: articleId,
                    metadata: {
                        event:
                            article.status === "PUBLISHED"
                                ? "ARTICLE_REPUBLISHED"
                                : "ARTICLE_UPDATED",
                        previousTitle: article.title,
                        title,
                        previousSlug: article.slug,
                        slug: newSlug,
                        issueId,
                        previousDoi: article.doi,
                        doi: doi || null,
                        previousIssn: article.issn,
                        issn: issn || null,
                        previousStartPage: article.startPage,
                        startPage,
                        previousEndPage: article.endPage,
                        endPage,
                        publishedAt:
                            publishedAt?.toISOString() || null,
                    },
                },
            });

            return savedArticle;
        });

    refreshArticlePages(article.slug);

    if (article.submissionId) {
        revalidatePath(
            `/author/submissions/${article.submissionId}`,
        );
    }

    if (updatedArticle.slug !== article.slug) {
        refreshArticlePages(updatedArticle.slug);
    }

    if (article.status === "PUBLISHED") {
        /*
         * The live PDF may have the old title/DOI/authors baked
         * into its embedded citation metadata, so refresh it to
         * match the correction. Never blocks the save that already
         * committed above.
         */
        after(() =>
            embedPublishedArticlePdfMetadata(articleId),
        );

        return "Article updated and republished.";
    }

    return "Article updated.";
    }, { action: "updateArticle" });
}

export async function replaceArticlePdfFile(
    _previousState: FormActionState,
    formData: FormData,
): Promise<FormActionState> {
    return runFormAction(async () => {
    const administrator =
        await requireAnyActionRole(ADMIN_ROLES);

    const articleId = String(
        formData.get("articleId") || "",
    ).trim();

    if (!articleId) {
        throw new Error("Article ID is missing.");
    }

    const article = await prisma.article.findUnique({
        where: {
            id: articleId,
        },
        select: {
            id: true,
            journalId: true,
            slug: true,
            status: true,
            submissionId: true,
            pdfUrl: true,
        },
    });

    if (!article) {
        throw new Error("Article not found.");
    }

    await verifyArticleAdminPermission(
        administrator.id,
        article.journalId,
    );

    if (
        article.status === "PUBLISHED" &&
        !isSuperAdmin(administrator)
    ) {
        throw new Error(
            "Only a super admin can replace the file on a published article. Return it to Draft first, or ask a super admin to make this correction.",
        );
    }

    const file = formData.get("file");

    if (!(file instanceof File) || file.size === 0) {
        throw new Error(
            "Please select a PDF file to upload.",
        );
    }

    const upload = await uploadJournalFile({
        file,
        category: "FINAL_ARTICLE",
        // Private either way: readers get it through the paywalled
        // /articles/<slug>/fulltext.pdf route.
        visibility: "private",

        metadata: {
            journalId: article.journalId,
            articleId: article.id,
            category: "FINAL_ARTICLE",
        },
    });

    await prisma.$transaction(async (tx) => {
        let nextPdfUrl = upload.url;

        if (article.submissionId) {
            /*
             * Mirrors embedPublishedArticlePdfMetadata's lookup so a
             * manual replacement lands on the same ProductionFile the
             * public download route already serves, instead of
             * orphaning a second copy.
             */
            const finalProductionFile =
                await tx.productionFile.findFirst({
                    where: {
                        submissionId: article.submissionId,
                        fileType: {
                            in: [
                                "PDF_GALLEY",
                                "FINAL_PUBLICATION_FILE",
                                "PROOF_FILE",
                            ],
                        },
                    },
                    orderBy: {
                        updatedAt: "desc",
                    },
                    select: {
                        id: true,
                    },
                });

            if (finalProductionFile) {
                await tx.productionFile.update({
                    where: {
                        id: finalProductionFile.id,
                    },
                    data: {
                        fileUrl: upload.url,
                        fileName:
                            upload.originalFilename,
                        mimeType: upload.mimeType,
                        fileSize: upload.size,
                    },
                });

                nextPdfUrl = `/api/production-files/${finalProductionFile.id}/download`;
            } else {
                const created =
                    await tx.productionFile.create({
                        data: {
                            submissionId:
                                article.submissionId,
                            uploadedById:
                                administrator.id,
                            fileType:
                                "FINAL_PUBLICATION_FILE",
                            fileName:
                                upload.originalFilename,
                            fileUrl: upload.url,
                            mimeType: upload.mimeType,
                            fileSize: upload.size,
                            isFinal: true,
                            description:
                                "Super admin replacement file for the published article",
                        },
                    });

                nextPdfUrl = `/api/production-files/${created.id}/download`;
            }
        }

        await tx.article.update({
            where: {
                id: articleId,
            },
            data: {
                pdfUrl: nextPdfUrl,
            },
        });

        await tx.activityLog.create({
            data: {
                userId: administrator.id,
                action: "UPDATE",
                entity: "Article",
                entityId: articleId,
                metadata: {
                    event:
                        article.status === "PUBLISHED"
                            ? "ARTICLE_PDF_FILE_REPLACED_AND_REPUBLISHED"
                            : "ARTICLE_PDF_FILE_REPLACED",
                    previousPdfUrl: article.pdfUrl,
                    fileName: upload.originalFilename,
                },
            },
        });
    });

    refreshArticlePages(article.slug);

    if (article.status === "PUBLISHED") {
        after(() =>
            embedPublishedArticlePdfMetadata(articleId),
        );

        return "PDF file replaced and republished.";
    }

    return "PDF file replaced.";
    }, { action: "replaceArticlePdfFile" });
}

export async function updateCorrespondingAuthor(
    _previousState: FormActionState,
    formData: FormData,
): Promise<FormActionState> {
    return runFormAction(async () => {
    const administrator =
        await requireAnyActionRole(ADMIN_ROLES);

    const articleId = String(
        formData.get("articleId") || "",
    ).trim();

    const authorId = String(
        formData.get("authorId") || "",
    ).trim();

    if (!articleId) {
        throw new Error("Article ID is missing.");
    }

    const article = await prisma.article.findUnique({
        where: {
            id: articleId,
        },
        select: {
            id: true,
            journalId: true,
            slug: true,
            authors: {
                select: {
                    id: true,
                    fullName: true,
                    isCorresponding: true,
                },
            },
        },
    });

    if (!article) {
        throw new Error("Article not found.");
    }

    await verifyArticleAdminPermission(
        administrator.id,
        article.journalId,
    );

    if (authorId) {
        const selectedAuthor = article.authors.find(
            (author) => author.id === authorId,
        );

        if (!selectedAuthor) {
            throw new Error(
                "The selected author does not belong to this article.",
            );
        }
    }

    const previousCorrespondingAuthor = article.authors.find(
        (author) => author.isCorresponding,
    );

    await prisma.$transaction(async (tx) => {
        await tx.articleAuthor.updateMany({
            where: {
                articleId,
                isCorresponding: true,
            },
            data: {
                isCorresponding: false,
            },
        });

        if (authorId) {
            await tx.articleAuthor.update({
                where: {
                    id: authorId,
                },
                data: {
                    isCorresponding: true,
                },
            });
        }

        await tx.activityLog.create({
            data: {
                userId: administrator.id,
                action: "UPDATE",
                entity: "Article",
                entityId: articleId,
                metadata: {
                    event: "ARTICLE_CORRESPONDING_AUTHOR_CHANGED",
                    previousCorrespondingAuthorId:
                        previousCorrespondingAuthor?.id || null,
                    previousCorrespondingAuthorName:
                        previousCorrespondingAuthor?.fullName || null,
                    newCorrespondingAuthorId: authorId || null,
                },
            },
        });
    });

    refreshArticlePages(article.slug);

    return "Corresponding author updated.";
    }, { action: "updateCorrespondingAuthor" });
}

export async function updateArticleAuthors(
    _previousState: FormActionState,
    formData: FormData,
): Promise<FormActionState> {
    return runFormAction(async () => {
    const administrator =
        await requireAnyActionRole(ADMIN_ROLES);

    const articleId = String(
        formData.get("articleId") || "",
    ).trim();

    if (!articleId) {
        throw new Error("Article ID is missing.");
    }

    const article = await prisma.article.findUnique({
        where: { id: articleId },
        select: {
            id: true,
            journalId: true,
            slug: true,
            status: true,
            submissionId: true,
            authors: {
                select: {
                    id: true,
                    fullName: true,
                    email: true,
                    affiliation: true,
                    country: true,
                },
            },
        },
    });

    if (!article) {
        throw new Error("Article not found.");
    }

    await verifyArticleAdminPermission(
        administrator.id,
        article.journalId,
    );

    if (
        article.status === "PUBLISHED" &&
        !isSuperAdmin(administrator)
    ) {
        throw new Error(
            "Only a super admin can correct authors on a published article.",
        );
    }

    const changes = article.authors.flatMap((author) => {
        const fullName = String(
            formData.get(`fullName-${author.id}`) ?? author.fullName,
        ).replace(/\s+/g, " ").trim();
        const email = String(
            formData.get(`email-${author.id}`) ?? author.email ?? "",
        ).trim();
        const affiliation = String(
            formData.get(`affiliation-${author.id}`) ?? author.affiliation ?? "",
        ).trim();
        const country = String(
            formData.get(`country-${author.id}`) ?? author.country ?? "",
        ).trim();

        if (!fullName) {
            throw new Error("Every author needs a name.");
        }

        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            throw new Error(`"${email}" is not a valid email address.`);
        }

        if (
            country &&
            country !== author.country &&
            !(COUNTRIES as readonly string[]).includes(country)
        ) {
            throw new Error("Choose a country from the list.");
        }

        const next = {
            fullName,
            email: email || null,
            affiliation: affiliation || null,
            country: country || null,
        };

        const changed =
            next.fullName !== author.fullName ||
            next.email !== author.email ||
            next.affiliation !== author.affiliation ||
            next.country !== author.country;

        return changed ? [{ id: author.id, previous: author, next }] : [];
    });

    if (changes.length === 0) {
        return "No author changes to save.";
    }

    await prisma.$transaction(async (tx) => {
        for (const change of changes) {
            await tx.articleAuthor.update({
                where: { id: change.id },
                data: change.next,
            });
        }

        await tx.activityLog.create({
            data: {
                userId: administrator.id,
                action: "UPDATE",
                entity: "Article",
                entityId: articleId,
                metadata: {
                    event: "ARTICLE_AUTHORS_CORRECTED",
                    changes: changes.map((change) => ({
                        authorId: change.id,
                        previous: {
                            fullName: change.previous.fullName,
                            email: change.previous.email,
                            affiliation: change.previous.affiliation,
                            country: change.previous.country,
                        },
                        next: change.next,
                    })),
                },
            },
        });
    });

    refreshArticlePages(article.slug);

    if (article.submissionId) {
        revalidatePath(
            `/author/submissions/${article.submissionId}`,
        );
    }

    if (article.status === "PUBLISHED") {
        // Keep the PDF's embedded citation metadata in step.
        after(() =>
            embedPublishedArticlePdfMetadata(articleId),
        );
    }

    return changes.length === 1
        ? "1 author updated."
        : `${changes.length} authors updated.`;
    }, { action: "updateArticleAuthors" });
}

export async function changeArticleStatus(
    _previousState: FormActionState,
    formData: FormData,
): Promise<FormActionState> {
    return runFormAction(async () => {
    const administrator =
        await requireAnyActionRole(ADMIN_ROLES);

    const articleId = String(
        formData.get("articleId") || "",
    ).trim();

    const statusValue = String(
        formData.get("status") || "",
    ).trim();

    if (!articleId) {
        throw new Error("Article ID is missing.");
    }

    if (
        !VALID_ARTICLE_STATUSES.includes(
            statusValue as ArticleStatusValue,
        )
    ) {
        throw new Error("Invalid article status.");
    }

    const status =
        statusValue as ArticleStatusValue;

    const article = await prisma.article.findUnique({
        where: {
            id: articleId,
        },
        select: {
            id: true,
            journalId: true,
            issueId: true,
            submissionId: true,
            publishedAt: true,
            status: true,
            slug: true,
            submission: {
                select: {
                    status: true,
                    invoice: {
                        select: {
                            invoiceNumber: true,
                            status: true,
                        },
                    },
                },
            },
        },
    });

    if (!article) {
        throw new Error("Article not found.");
    }

    await verifyArticleAdminPermission(
        administrator.id,
        article.journalId,
    );

    if (status === "PUBLISHED" && !article.issueId) {
        throw new Error(
            "Assign the article to an issue before publishing it.",
        );
    }

    /*
     * An Article row can now exist before the submission has
     * finished editorial/production review (the in-journal
     * production editor creates one as a working draft). Only
     * allow this action to publish it once the submission has
     * actually completed that workflow at least once — either it
     * is READY_FOR_PUBLICATION now, or it was already PUBLISHED
     * before (re-publishing an archived article).
     */
    if (
        status === "PUBLISHED" &&
        article.submission &&
        article.submission.status !== "READY_FOR_PUBLICATION" &&
        article.submission.status !== "PUBLISHED"
    ) {
        throw new Error(
            "This submission has not completed the editorial and production workflow yet. Publish it from the submission's Publication page once it reaches Ready for Publication.",
        );
    }

    if (status === "PUBLISHED") {
        const invoice = article.submission?.invoice;

        /*
         * PARTIALLY_WAIVED is intentionally excluded: it does not
         * mean the outstanding balance is zero, and this schema
         * has no field tracking what remains owed on a partial
         * waiver. See the matching comment in
         * editor/submissions/[id]/publication/actions.ts.
         */
        const apcSettled =
            !invoice ||
            invoice.status === "PAID" ||
            invoice.status === "WAIVED";

        if (!apcSettled) {
            throw new Error(
                `This article cannot be published until its APC invoice (${invoice?.invoiceNumber}) is paid or waived. Current status: ${invoice?.status
                    .replaceAll("_", " ")
                    .toLowerCase()}.`,
            );
        }
    }

    const nextPublishedAt =
        status === "PUBLISHED"
            ? article.publishedAt || new Date()
            : article.publishedAt;

    await prisma.$transaction(async (tx) => {
        await tx.article.update({
            where: {
                id: articleId,
            },
            data: {
                status,
                publishedAt: nextPublishedAt,
            },
        });

        if (article.submissionId) {
            await tx.submission.update({
                where: {
                    id: article.submissionId,
                },
                data: {
                    status:
                        status === "PUBLISHED"
                            ? "PUBLISHED"
                            : "READY_FOR_PUBLICATION",
                },
            });
        }

        await tx.activityLog.create({
            data: {
                userId: administrator.id,
                action: "UPDATE",
                entity: "Article",
                entityId: articleId,
                metadata: {
                    event: "ARTICLE_STATUS_CHANGED",
                    previousStatus: article.status,
                    newStatus: status,
                },
            },
        });
    });

    refreshArticlePages(article.slug);

    if (
        status === "PUBLISHED" &&
        article.status !== "PUBLISHED"
    ) {
        /*
         * Runs after the response is sent, but keeps the
         * serverless function alive until it finishes. A
         * failure here should not undo the publication that
         * already committed above, so the helper never throws.
         */
        // Stamp the PDF first so the authors' email carries the final file.
        after(async () => {
            await embedPublishedArticlePdfMetadata(articleId);
            await notifyArticlePublished({ articleId });
        });

        after(() =>
            processAmbassadorPublicationEvent({
                articleId,
                submissionId: article.submissionId,
            }),
        );

    }

    return changeArticleStatusMessage(status);
    }, { action: "changeArticleStatus" });
}

/**
 * Archives several articles in one go. Nothing is deleted, so submissions,
 * reviews, authors and PDFs stay available for any later investigation.
 */
export async function archiveArticles(
    _previousState: FormActionState,
    formData: FormData,
): Promise<FormActionState> {
    return runFormAction(async () => {
    const administrator =
        await requireAnyActionRole(ADMIN_ROLES);

    const articleIds = [
        ...new Set(
            formData
                .getAll("articleId")
                .map((value) => String(value).trim())
                .filter(Boolean),
        ),
    ];

    if (articleIds.length === 0) {
        throw new Error("Select at least one article.");
    }

    const articles = await prisma.article.findMany({
        where: {
            id: { in: articleIds },
        },
        select: {
            id: true,
            slug: true,
            status: true,
            journalId: true,
            submissionId: true,
        },
    });

    if (articles.length !== articleIds.length) {
        throw new Error(
            "Some selected articles no longer exist. Refresh the page and try again.",
        );
    }

    for (const journalId of new Set(
        articles.map((article) => article.journalId),
    )) {
        await verifyArticleAdminPermission(
            administrator.id,
            journalId,
        );
    }

    const toArchive = articles.filter(
        (article) => article.status !== "ARCHIVED",
    );

    if (toArchive.length === 0) {
        throw new Error("The selected articles are already archived.");
    }

    // Only published articles have a submission status to roll back.
    const submissionIds = toArchive.flatMap((article) =>
        article.status === "PUBLISHED" && article.submissionId
            ? [article.submissionId]
            : [],
    );

    await prisma.$transaction(async (tx) => {
        await tx.article.updateMany({
            where: {
                id: { in: toArchive.map((article) => article.id) },
            },
            data: {
                status: "ARCHIVED",
            },
        });

        if (submissionIds.length > 0) {
            await tx.submission.updateMany({
                where: {
                    id: { in: submissionIds },
                },
                data: {
                    status: "READY_FOR_PUBLICATION",
                },
            });
        }

        await tx.activityLog.createMany({
            data: toArchive.map((article) => ({
                userId: administrator.id,
                action: "UPDATE" as const,
                entity: "Article",
                entityId: article.id,
                metadata: {
                    event: "ARTICLE_STATUS_CHANGED",
                    previousStatus: article.status,
                    newStatus: "ARCHIVED",
                    bulk: true,
                },
            })),
        });
    });

    refreshArticlePages();

    for (const article of toArchive) {
        revalidatePath(`/articles/${article.slug}`);
    }

    return `${toArchive.length} ${
        toArchive.length === 1 ? "article" : "articles"
    } removed from the public site. All records were kept.`;
    }, { action: "archiveArticles" });
}

export async function deleteArticle(
    _previousState: FormActionState,
    formData: FormData,
): Promise<FormActionState> {
    return runFormAction(async () => {
    const administrator =
        await requireAnyActionRole(ADMIN_ROLES);

    const articleId = String(
        formData.get("articleId") || "",
    ).trim();

    if (!articleId) {
        throw new Error("Article ID is missing.");
    }

    const article = await prisma.article.findUnique({
        where: {
            id: articleId,
        },
        select: {
            id: true,
            title: true,
            slug: true,
            status: true,
            journalId: true,
            submissionId: true,
        },
    });

    if (!article) {
        throw new Error("Article not found.");
    }

    await verifyArticleAdminPermission(
        administrator.id,
        article.journalId,
    );

    if (article.status === "PUBLISHED") {
        throw new Error(
            "A published article cannot be deleted. Archive or return it to draft first.",
        );
    }

    await prisma.$transaction(async (tx) => {
        await tx.doiRecord.deleteMany({
            where: {
                articleId,
            },
        });

        await tx.articleAuthor.deleteMany({
            where: {
                articleId,
            },
        });

        await tx.articleKeyword.deleteMany({
            where: {
                articleId,
            },
        });

        await tx.articleReference.deleteMany({
            where: {
                articleId,
            },
        });

        await tx.article.delete({
            where: {
                id: articleId,
            },
        });

        if (article.submissionId) {
            await tx.submission.update({
                where: {
                    id: article.submissionId,
                },
                data: {
                    status: "READY_FOR_PUBLICATION",
                },
            });
        }

        await tx.activityLog.create({
            data: {
                userId: administrator.id,
                action: "DELETE",
                entity: "Article",
                entityId: articleId,
                metadata: {
                    event: "ARTICLE_DELETED",
                    title: article.title,
                    slug: article.slug,
                    journalId: article.journalId,
                    submissionId: article.submissionId,
                },
            },
        });
    });

    refreshArticlePages(article.slug);

    return "Article deleted.";
    }, { action: "deleteArticle" });
}
/** Blank clears the page number; anything else must be a whole number. */
function correctedPage(
    value: FormDataEntryValue | null,
    label: "first" | "last",
) {
    const raw = String(value ?? "").trim();

    if (!raw) return null;

    if (!/^[1-9]\d{0,5}$/.test(raw)) {
        throw new Error(`The ${label} page must be a whole number.`);
    }

    return Number(raw);
}

function optionalPage(value: FormDataEntryValue | null) {
    const page = Number.parseInt(String(value ?? "").trim(), 10);

    return Number.isInteger(page) && page > 0 ? page : null;
}

/**
 * Admin → Articles → Upload & publish: one submit creates the article
 * from an already uploaded PDF, saves its authors and keywords, puts it
 * in the chosen issue and publishes it (opening the issue and volume on
 * the public site if they were still hidden).
 */
export async function quickPublishArticle(
    _previousState: FormActionState,
    formData: FormData,
): Promise<FormActionState> {
    return runFormAction(async () => {
    const administrator =
        await requireAnyActionRole(ADMIN_ROLES);

    const issueId = String(formData.get("issueId") || "").trim();
    const title = String(formData.get("title") || "")
        .replace(/\s+/g, " ")
        .trim();
    const abstract = String(formData.get("abstract") || "").trim();
    const pdfUrl = String(formData.get("pdfUrl") || "").trim();
    const authors = parseAuthorLines(String(formData.get("authors") || ""));
    const doi = normalizeDoi(String(formData.get("doi") || "")) || null;
    const startPage = optionalPage(formData.get("startPage"));
    const endPage = optionalPage(formData.get("endPage"));
    const publishedAtInput = String(formData.get("publishedAt") || "").trim();

    if (!issueId) throw new Error("Choose the issue for this article.");
    if (title.length < 5) throw new Error("Enter the article title.");
    if (abstract.length < 20) throw new Error("Paste the article abstract.");
    if (authors.length === 0) {
        throw new Error("Add at least one author (one per line).");
    }
    if (!isDirectArticlePdfUrl(pdfUrl)) {
        throw new Error("Upload the article PDF before publishing.");
    }
    if (startPage && endPage && endPage < startPage) {
        throw new Error("The last page cannot be before the first page.");
    }

    let publishedAt = new Date();

    if (publishedAtInput) {
        const parsed = new Date(`${publishedAtInput}T12:00:00Z`);

        if (Number.isNaN(parsed.getTime())) {
            throw new Error("Enter a valid publication date.");
        }

        publishedAt = parsed;
    }

    const issue = await prisma.issue.findUnique({
        where: { id: issueId },
        select: {
            id: true,
            journalId: true,
            isPublished: true,
            slug: true,
            volumeId: true,
            journal: { select: { issnOnline: true } },
        },
    });

    if (!issue) throw new Error("Issue not found.");

    await verifyArticleAdminPermission(administrator.id, issue.journalId);

    if (doi) {
        const doiTaken = await prisma.article.findFirst({
            where: { doi },
            select: { id: true },
        });

        if (doiTaken) {
            throw new Error("Another article already uses this DOI.");
        }
    }

    const slug = await generateUniqueSlug(
        title.slice(0, 120),
        async (candidate) =>
            Boolean(
                await prisma.article.findFirst({
                    where: { journalId: issue.journalId, slug: candidate },
                    select: { id: true },
                }),
            ),
        "article",
    );

    const typedKeywords = parseKeywordInput(String(formData.get("keywords") || ""));
    const keywordNames =
        typedKeywords.length > 0 ? typedKeywords : extractAbstractKeywords(abstract);
    const keywordIds = await upsertKeywordIds(prisma, keywordNames);

    const article = await prisma.$transaction(async (tx) => {
        const created = await tx.article.create({
            data: {
                journalId: issue.journalId,
                issueId: issue.id,
                title,
                slug,
                abstract,
                pdfUrl,
                doi,
                issn: issue.journal.issnOnline,
                startPage,
                endPage,
                status: "PUBLISHED",
                publishedAt,
                authors: {
                    create: authors,
                },
            },
            select: { id: true, slug: true },
        });

        if (keywordIds.length > 0) {
            await tx.articleKeyword.createMany({
                data: keywordIds.map((keywordId) => ({
                    articleId: created.id,
                    keywordId,
                })),
                skipDuplicates: true,
            });
        }

        if (!issue.isPublished) {
            await tx.issue.update({
                where: { id: issue.id },
                data: { isPublished: true },
            });

            await tx.volume.update({
                where: { id: issue.volumeId },
                data: { isPublished: true },
            });
        }

        await tx.activityLog.create({
            data: {
                userId: administrator.id,
                action: "CREATE",
                entity: "Article",
                entityId: created.id,
                metadata: {
                    event: "ARTICLE_QUICK_PUBLISHED",
                    issueId: issue.id,
                    title,
                    authorCount: authors.length,
                    openedIssue: !issue.isPublished,
                },
            },
        });

        return created;
    });

    refreshArticlePages(article.slug);
    revalidatePath("/admin/issues");

    if (issue.slug) {
        revalidatePath(`/issues/${issue.slug}`);
    }

    after(async () => {
        await embedPublishedArticlePdfMetadata(article.id);
        await notifyArticlePublished({ articleId: article.id });
    });

    return issue.isPublished
        ? "Article published."
        : "Article published. Its issue and volume are now visible in Archives.";
    }, { action: "quickPublishArticle" });
}

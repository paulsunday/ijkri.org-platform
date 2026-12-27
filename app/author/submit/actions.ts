"use server";

import { randomUUID } from "node:crypto";

import { readPublicationOption } from "@/lib/submissions/publication-option";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireAnyActionRole } from "@/lib/auth/permissions";
import { AUTHOR_ROLES } from "@/lib/auth/role-groups";
import { logger } from "@/lib/logger";
import { generateManuscriptDisplayId } from "@/lib/manuscripts/generate-display-id";
import { notifyStaffActionNeeded } from "@/lib/notifications/notify-staff";
import { sendChatNotification } from "@/lib/notifications/notify-webhook";
import { prisma } from "@/lib/prisma";
import { enforceRateLimit } from "@/lib/rate-limit";
import { assertHoneypotEmpty } from "@/lib/security/honeypot";
import { verifyTurnstileToken } from "@/lib/security/verify-turnstile";
import {
  deleteJournalFile,
  uploadJournalFile,
} from "@/lib/storage/blob";
import type { UploadResult } from "@/lib/storage/types";
import { verifyPendingManuscriptUpload } from "@/lib/storage/manuscript-direct-upload";
import {
  resolveReferralCode,
  resolveAmbassadorByReviewerId,
} from "@/lib/ambassador/resolve-referral";
import { recordReferralEvent } from "@/lib/ambassador/referral-events";
import { creditWallet } from "@/lib/ambassador/wallet";
import { getRewardSettings } from "@/lib/ambassador/reward-settings";
import { sendEmail } from "@/lib/email/send-email";
import { upsertKeywordIds } from "@/lib/keywords/upsert-keywords";
import {
  extractAbstractKeywords,
  parseKeywordInput,
} from "@/lib/seo/article-seo";
import {
  manuscriptReceivedEmail,
  referralSubmittedEmail,
} from "@/lib/email/templates";
import { resolveActiveCampaignBonus } from "@/lib/campaigns/resolve-active-campaign";
import { applyCampaignBonus } from "@/lib/campaigns/apply-campaign-bonus";

const MAX_MANUSCRIPT_SIZE = 20 * 1024 * 1024;

const MAX_TITLE_LENGTH = 500;
const MAX_ABSTRACT_LENGTH = 15_000;
const MAX_COVER_LETTER_LENGTH = 50_000;
const MAX_MANUSCRIPT_TYPE_LENGTH = 100;
const MAX_AUTHORS = 100;

const MAX_AUTHOR_NAME_LENGTH = 200;
const MAX_AUTHOR_EMAIL_LENGTH = 320;
const MAX_AFFILIATION_LENGTH = 500;
const MAX_COUNTRY_LENGTH = 100;
const MAX_ORCID_LENGTH = 19;

const ALLOWED_MANUSCRIPT_EXTENSIONS = [
  ".pdf",
  ".doc",
  ".docx",
];

const ALLOWED_MANUSCRIPT_MIME_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/octet-stream",
];

type SubmittedAuthor = {
  fullName: string;
  email: string | null;
  affiliation: string | null;
  country: string | null;
  orcid: string | null;
  isCorresponding: boolean;
  sortOrder: number;
};

async function safelyDeleteUpload(
  upload: UploadResult | undefined,
) {
  if (!upload) {
    return;
  }

  try {
    await deleteJournalFile(
      upload.url,
      upload.visibility,
    );
  } catch (error) {
    logger.error(
      "Failed to clean up manuscript upload",
      error,
      {
        event: "MANUSCRIPT_UPLOAD_CLEANUP_FAILED",
        pathname: upload.pathname,
        visibility: upload.visibility,
      },
    );
  }
}

function getStringValues(
  formData: FormData,
  fieldName: string,
): string[] {
  return formData
    .getAll(fieldName)
    .map((value) =>
      typeof value === "string"
        ? value.trim()
        : "",
    );
}

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
    value,
  );
}

function isValidOrcid(value: string): boolean {
  return /^\d{4}-\d{4}-\d{4}-[\dX]{4}$/i.test(
    value,
  );
}

function getFileExtension(
  fileName: string,
): string {
  const normalizedName =
    fileName.toLowerCase();

  const lastDotIndex =
    normalizedName.lastIndexOf(".");

  if (lastDotIndex < 0) {
    return "";
  }

  return normalizedName.slice(lastDotIndex);
}

function assertMaximumLength(
  value: string,
  maximumLength: number,
  fieldLabel: string,
) {
  if (value.length > maximumLength) {
    throw new Error(
      `${fieldLabel} must not exceed ${maximumLength.toLocaleString()} characters.`,
    );
  }
}

function readSubmissionAuthors(
  formData: FormData,
): SubmittedAuthor[] {
  /*
   * These field names must match the inputs in:
   * app/author/submit/page.tsx
   */
  const authorNames = getStringValues(
    formData,
    "authorName[]",
  );

  const authorEmails = getStringValues(
    formData,
    "authorEmail[]",
  );

  const authorAffiliations = getStringValues(
    formData,
    "authorAffiliation[]",
  );

  const authorCountries = getStringValues(
    formData,
    "authorCountry[]",
  );

  const authorOrcids = getStringValues(
    formData,
    "authorOrcid[]",
  );

  /*
   * Use the largest array so that partially supplied
   * rows are not silently ignored.
   */
  const rowCount = Math.max(
    authorNames.length,
    authorEmails.length,
    authorAffiliations.length,
    authorCountries.length,
    authorOrcids.length,
  );

  if (rowCount > MAX_AUTHORS) {
    throw new Error(
      `A manuscript may contain no more than ${MAX_AUTHORS} authors.`,
    );
  }

  const authors: SubmittedAuthor[] = [];

  for (
    let index = 0;
    index < rowCount;
    index += 1
  ) {
    const fullName =
      authorNames[index]?.trim() || "";

    const email =
      authorEmails[index]?.trim().toLowerCase() ||
      "";

    const affiliation =
      authorAffiliations[index]?.trim() || "";

    const country =
      authorCountries[index]?.trim() || "";

    const orcid =
      authorOrcids[index]?.trim() || "";

    const rowHasAnyValue = Boolean(
      fullName ||
      email ||
      affiliation ||
      country ||
      orcid,
    );

    if (!rowHasAnyValue) {
      continue;
    }

    if (!fullName) {
      throw new Error(
        `Enter the full name for Author ${index + 1}.`,
      );
    }

    assertMaximumLength(
      fullName,
      MAX_AUTHOR_NAME_LENGTH,
      `Author ${index + 1} full name`,
    );

    assertMaximumLength(
      email,
      MAX_AUTHOR_EMAIL_LENGTH,
      `Author ${index + 1} email address`,
    );

    assertMaximumLength(
      affiliation,
      MAX_AFFILIATION_LENGTH,
      `Author ${index + 1} affiliation`,
    );

    assertMaximumLength(
      country,
      MAX_COUNTRY_LENGTH,
      `Author ${index + 1} country`,
    );

    assertMaximumLength(
      orcid,
      MAX_ORCID_LENGTH,
      `Author ${index + 1} ORCID`,
    );

    /*
     * The first completed author row is treated as
     * the corresponding author.
     */
    const isCorresponding =
      authors.length === 0;

    if (isCorresponding && !email) {
      throw new Error(
        "Enter the corresponding author's email address.",
      );
    }

    if (email && !isValidEmail(email)) {
      throw new Error(
        `Enter a valid email address for Author ${index + 1}.`,
      );
    }

    if (orcid && !isValidOrcid(orcid)) {
      throw new Error(
        `Enter a valid ORCID for Author ${index + 1} using the format 0000-0000-0000-0000.`,
      );
    }

    authors.push({
      fullName,
      email: email || null,
      affiliation: affiliation || null,
      country: country || null,
      orcid: orcid || null,
      isCorresponding,
      sortOrder: authors.length + 1,
    });
  }

  if (authors.length === 0) {
    throw new Error(
      "Enter at least one manuscript author.",
    );
  }

  if (authors.length > MAX_AUTHORS) {
    throw new Error(
      `A manuscript may contain no more than ${MAX_AUTHORS} authors.`,
    );
  }

  return authors;
}

type SubmittedDeclarations = {
  originalWork: boolean;
  notUnderReview: boolean;
  conflictOfInterest: boolean;
  ethicsApproval: "OBTAINED" | "NOT_APPLICABLE";
  policyConsent: boolean;
};

function readDeclarations(
  formData: FormData,
): SubmittedDeclarations {
  const originalWork =
    formData.get("declarationOriginalWork") === "on";

  const notUnderReview =
    formData.get("declarationNotUnderReview") === "on";

  const conflictOfInterest =
    formData.get("declarationConflictOfInterest") === "on";

  const policyConsent =
    formData.get("declarationPolicyConsent") === "on";

  const ethicsApprovalValue = String(
    formData.get("declarationEthicsApproval") || "",
  );

  if (!originalWork) {
    throw new Error(
      "Please confirm that this manuscript is original work.",
    );
  }

  if (!notUnderReview) {
    throw new Error(
      "Please confirm that this manuscript is not under review elsewhere.",
    );
  }

  if (!conflictOfInterest) {
    throw new Error(
      "Please confirm the conflict-of-interest declaration.",
    );
  }

  if (
    ethicsApprovalValue !== "OBTAINED" &&
    ethicsApprovalValue !== "NOT_APPLICABLE"
  ) {
    throw new Error(
      "Please select an ethics approval declaration.",
    );
  }

  if (!policyConsent) {
    throw new Error(
      "Please confirm that you agree to the journal's policies.",
    );
  }

  return {
    originalWork,
    notUnderReview,
    conflictOfInterest,
    ethicsApproval: ethicsApprovalValue,
    policyConsent,
  };
}

function validateManuscriptFile(
  manuscriptFile: File,
) {
  if (manuscriptFile.size === 0) {
    throw new Error(
      "Please upload the manuscript file.",
    );
  }

  if (
    manuscriptFile.size >
    MAX_MANUSCRIPT_SIZE
  ) {
    throw new Error(
      "The manuscript file must not exceed 20 MB.",
    );
  }

  const fileExtension = getFileExtension(
    manuscriptFile.name,
  );

  if (
    !ALLOWED_MANUSCRIPT_EXTENSIONS.includes(
      fileExtension,
    )
  ) {
    throw new Error(
      "Only PDF, DOC, and DOCX manuscript files are accepted.",
    );
  }

  if (
    manuscriptFile.type &&
    !ALLOWED_MANUSCRIPT_MIME_TYPES.includes(
      manuscriptFile.type,
    )
  ) {
    throw new Error(
      "The selected manuscript file type is not supported.",
    );
  }
}

export type SubmitManuscriptState = {
  error: string;
};

/**
 * Returns an error message instead of throwing, because production
 * React hides thrown server-action messages behind a generic error
 * (#441). On success it redirects to the new submission.
 */
export async function submitManuscript(
  formData: FormData,
): Promise<SubmitManuscriptState> {
  let submissionId: string;

  try {
    submissionId = await createSubmission(formData);
  } catch (error) {
    logger.warn("Manuscript submission rejected", {
      event: "MANUSCRIPT_SUBMISSION_REJECTED",
      error: error instanceof Error ? error.message : String(error),
    });

    return {
      error:
        error instanceof Error && error.message
          ? error.message
          : "The manuscript could not be submitted. Please try again.",
    };
  }

  redirect(`/author/submissions/${submissionId}`);
}

async function createSubmission(
  formData: FormData,
): Promise<string> {
  const submittingUser =
    await requireAnyActionRole(AUTHOR_ROLES);

  assertHoneypotEmpty(formData, {
    event: "MANUSCRIPT_SUBMISSION",
    userId: submittingUser.id,
  });

  await verifyTurnstileToken(formData);

  try {
    await enforceRateLimit(
      "submission",
      submittingUser.id,
    );
  } catch (error) {
    logger.warn(
      "Manuscript submission blocked by rate limiter",
      {
        event: "SUBMISSION_RATE_LIMITED",
        userId: submittingUser.id,
        error:
          error instanceof Error
            ? error.message
            : String(error),
      },
    );

    throw new Error(
      "Too many submission attempts. Please wait a few minutes and try again.",
    );
  }

  const title = String(
    formData.get("title") || "",
  ).trim();

  const abstract = String(
    formData.get("abstract") || "",
  ).trim();

  const manuscriptType = String(
    formData.get("manuscriptType") || "",
  ).trim();

  // Typed keywords, or the abstract's own "Keywords:" line.
  const typedKeywords = parseKeywordInput(
    String(formData.get("keywords") || "").slice(0, 600),
  );
  const keywordNames =
    typedKeywords.length > 0
      ? typedKeywords
      : extractAbstractKeywords(abstract);

  const coverLetter = String(
    formData.get("coverLetter") || "",
  ).trim();

  if (!title) {
    throw new Error(
      "Please enter the manuscript title.",
    );
  }

  if (!abstract) {
    throw new Error(
      "Please enter the abstract.",
    );
  }

  if (!manuscriptType) {
    throw new Error(
      "Please select the manuscript type.",
    );
  }

  assertMaximumLength(
    title,
    MAX_TITLE_LENGTH,
    "Manuscript title",
  );

  assertMaximumLength(
    abstract,
    MAX_ABSTRACT_LENGTH,
    "Abstract",
  );

  assertMaximumLength(
    manuscriptType,
    MAX_MANUSCRIPT_TYPE_LENGTH,
    "Manuscript type",
  );

  assertMaximumLength(
    coverLetter,
    MAX_COVER_LETTER_LENGTH,
    "Cover letter",
  );

  const manuscriptAuthors =
    readSubmissionAuthors(formData);

  const declarations =
    readDeclarations(formData);

  /*
   * Normally the browser has already uploaded the manuscript straight to
   * Blob storage and only sends its reference. A small file attached to
   * the form itself is still accepted as a fallback.
   */
  const uploadedPathname = String(
    formData.get("manuscriptBlobPathname") || "",
  ).trim();

  const uploadedFilename = String(
    formData.get("manuscriptOriginalFilename") || "",
  ).trim();

  const manuscriptFileValue =
    formData.get("manuscriptFile");

  const manuscriptFile =
    !uploadedPathname &&
    manuscriptFileValue instanceof File &&
    manuscriptFileValue.size > 0
      ? manuscriptFileValue
      : null;

  if (!uploadedPathname && !manuscriptFile) {
    throw new Error(
      "Please upload the manuscript file.",
    );
  }

  if (manuscriptFile) {
    validateManuscriptFile(manuscriptFile);
  }

  const journal =
    await prisma.journal.findUnique({
      where: {
        slug: "IJKRI",
      },
      select: {
        id: true,
        slug: true,
        name: true,
        tenantId: true,
        isActive: true,
        apcEnabled: true,
        freePublicationEnabled: true,
      },
    });

  if (!journal) {
    logger.error(
      "Manuscript submission failed because the journal was not found",
      {
        event:
          "SUBMISSION_JOURNAL_NOT_FOUND",
        userId: submittingUser.id,
        journalSlug: "IJKRI",
      },
    );

    throw new Error(
      "The journal configuration could not be found. Please contact the journal administrator.",
    );
  }

  if (!journal.isActive) {
    throw new Error(
      "This journal is not currently accepting submissions.",
    );
  }

  const publicationOption = readPublicationOption(formData, journal);

  /*
   * Generate the submission ID before uploading so
   * the permanent ID can be included in the storage path.
   */
  const submissionId = randomUUID();

  /*
   * Assigned inside the transaction below (it needs an atomic
   * per-journal, per-year counter), but referenced after the
   * transaction resolves for the confirmation email and redirect.
   */
  let manuscriptDisplayId = "";

  let manuscriptUpload:
    | UploadResult
    | undefined;

  if (uploadedPathname) {
    manuscriptUpload =
      await verifyPendingManuscriptUpload({
        pathname: uploadedPathname,
        originalFilename: uploadedFilename,
        userId: submittingUser.id,
      });
  } else if (manuscriptFile) try {
    manuscriptUpload =
      await uploadJournalFile({
        file: manuscriptFile,
        category: "MANUSCRIPT",
        visibility: "private",
        metadata: {
          category: "MANUSCRIPT",
          tenantId: journal.tenantId,
          journalId: journal.id,
          submissionId,
          versionNumber: 1,
        },
      });
  } catch (error) {
    await safelyDeleteUpload(
      manuscriptUpload,
    );

    logger.error(
      "Initial manuscript upload failed",
      error,
      {
        event:
          "MANUSCRIPT_UPLOAD_FAILED",
        userId: submittingUser.id,
        submissionId,
        journalId: journal.id,
        fileName: manuscriptFile.name,
        fileSize: manuscriptFile.size,
        mimeType:
          manuscriptFile.type || null,
      },
    );

    throw new Error(
      "The manuscript file could not be uploaded. Please try again.",
    );
  }

  if (!manuscriptUpload) {
    throw new Error(
      "The manuscript file could not be uploaded.",
    );
  }

  const completedUpload =
    manuscriptUpload;

  const referralCodeInput = String(
    formData.get("referralCode") || "",
  ).trim();

  const explicitReferral = await resolveReferralCode(
    referralCodeInput,
  );

  const referral =
    explicitReferral ??
    (await resolveAmbassadorByReviewerId(
      submittingUser.referredByReviewerId,
    ));

  try {
    await prisma.$transaction(
      async (tx) => {
        manuscriptDisplayId = await generateManuscriptDisplayId(
          tx,
          journal.slug,
          journal.id,
        );

        await tx.submission.create({
          data: {
            id: submissionId,
            displayId: manuscriptDisplayId,
            journalId: journal.id,
            authorId: submittingUser.id,
            title,
            abstract,
            manuscriptType,
            status: "SUBMITTED",
            submittedAt: new Date(),
            referrerReviewerId: referral?.reviewerId,
            referrerAssignedAt: referral ? new Date() : null,
            declarationOriginalWork: declarations.originalWork,
            declarationNotUnderReview: declarations.notUnderReview,
            declarationConflictOfInterest:
              declarations.conflictOfInterest,
            declarationEthicsApproval: declarations.ethicsApproval,
            declarationPolicyConsent: declarations.policyConsent,
            declarationsAcceptedAt: new Date(),
            publicationOption,
          },
        });

        await notifyStaffActionNeeded(tx, {
          journalId: journal.id,
          type: "SUBMISSION",
          title: "New manuscript submitted",
          message: `${manuscriptDisplayId}: "${title}" was submitted and needs screening.`,
          link: `/admin/submissions/${submissionId}`,
        });

        if (keywordNames.length > 0) {
          const keywordIds = await upsertKeywordIds(tx, keywordNames);

          await tx.submissionKeyword.createMany({
            data: keywordIds.map((keywordId) => ({
              submissionId,
              keywordId,
            })),
            skipDuplicates: true,
          });
        }

        await tx.submissionAuthor.createMany({
          data: manuscriptAuthors.map(
            (manuscriptAuthor) => ({
              submissionId,
              fullName:
                manuscriptAuthor.fullName,
              email:
                manuscriptAuthor.email,
              affiliation:
                manuscriptAuthor.affiliation,
              country:
                manuscriptAuthor.country,
              orcid:
                manuscriptAuthor.orcid,
              isCorresponding:
                manuscriptAuthor.isCorresponding,
              sortOrder:
                manuscriptAuthor.sortOrder,
            }),
          ),
        });

        await tx.submissionVersion.create({
          data: {
            submissionId,
            uploadedById:
              submittingUser.id,
            versionNumber: 1,
            manuscriptFileUrl:
              completedUpload.url,
            manuscriptFileName:
              completedUpload.originalFilename,
            coverLetter:
              coverLetter || null,
          },
        });

        await tx.activityLog.create({
          data: {
            userId: submittingUser.id,
            action:
              "SUBMIT_MANUSCRIPT",
            entity: "Submission",
            entityId: submissionId,
            metadata: {
              event:
                "MANUSCRIPT_SUBMITTED",
              title,
              manuscriptType,
              versionNumber: 1,
              authorCount:
                manuscriptAuthors.length,
              correspondingAuthor:
                manuscriptAuthors.find(
                  (listedAuthor) =>
                    listedAuthor.isCorresponding,
                )?.fullName || null,
              manuscriptFileName:
                completedUpload.originalFilename,
              manuscriptFileUrl:
                completedUpload.url,
              storageProvider:
                "VERCEL_BLOB",
              referrerReviewerId:
                referral?.reviewerId ?? null,
            },
          },
        });

        if (referral) {
          await recordReferralEvent(tx, {
            reviewerId: referral.reviewerId,
            referredUserId: submittingUser.id,
            submissionId,
            stage: "SUBMITTED",
          });

          const wallet = await tx.ambassadorWallet.findUnique({
            where: { ambassadorId: referral.ambassadorId },
            select: { id: true },
          });

          if (wallet) {
            const rewardSettings = await getRewardSettings(
              journal.id,
            );

            await creditWallet(tx, {
              walletId: wallet.id,
              type: "SUBMISSION_REWARD",
              amount: rewardSettings.submissionReward,
              idempotencyKey: `SUBMISSION_REWARD:${submissionId}`,
              sourceType: "Submission",
              sourceId: submissionId,
              description:
                "A manuscript from your referral was submitted",
            });

            const campaignBonus = await resolveActiveCampaignBonus({
              journalId: journal.id,
              rewardType: "SUBMISSION_REWARD",
              baseAmount: rewardSettings.submissionReward,
              manuscriptType,
              referredCountry: submittingUser.country,
              referredAffiliation: submittingUser.affiliation,
            });

            if (campaignBonus) {
              await applyCampaignBonus(tx, {
                walletId: wallet.id,
                walletTransactionType: "SUBMISSION_REWARD",
                bonus: campaignBonus,
                sourceType: "Submission",
                sourceId: submissionId,
                description: "Referral campaign bonus for this submission",
              });
            }

            await tx.notification.create({
              data: {
                userId: referral.reviewerId,
                type: "SUBMISSION",
                title: "A referred manuscript was submitted",
                message: `${submittingUser.name} submitted a manuscript through your referral link.`,
                link: `/reviewer/referrals/${submissionId}`,
              },
            });
          }
        }
      },
    );
  } catch (error) {
    await safelyDeleteUpload(
      completedUpload,
    );

    logger.error(
      "Manuscript database transaction failed",
      error,
      {
        event:
          "MANUSCRIPT_SUBMISSION_TRANSACTION_FAILED",
        userId: submittingUser.id,
        submissionId,
        journalId: journal.id,
      },
    );

    throw new Error(
      "The manuscript could not be submitted. Please try again.",
    );
  }

  revalidatePath(
    "/admin/submissions",
  );
  revalidatePath(
    "/editor/submissions",
  );
  revalidatePath("/author/submit");
  revalidatePath(
    "/author/dashboard",
  );
  revalidatePath(
    `/author/submissions/${submissionId}`,
  );

  const appUrlForConfirmation = (
    process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
  ).replace(/\/+$/, "");

  const confirmationEmailContent = manuscriptReceivedEmail({
    authorName: submittingUser.name,
    journalName: journal.name,
    manuscriptTitle: title,
    manuscriptDisplayId,
    submissionUrl: `${appUrlForConfirmation}/author/submissions/${submissionId}`,
  });

  try {
    await sendEmail({
      to: submittingUser.email,
      subject: confirmationEmailContent.subject,
      html: confirmationEmailContent.html,
      text: confirmationEmailContent.text,
    });
  } catch (error) {
    logger.error("Manuscript received confirmation email failed", error, {
      event: "MANUSCRIPT_RECEIVED_EMAIL_FAILED",
      userId: submittingUser.id,
      submissionId,
    });
  }

  await sendChatNotification({
    title: "New manuscript submitted",
    message: `**${manuscriptDisplayId}**: "${title}" by ${submittingUser.name}`,
    link: `${appUrlForConfirmation}/admin/submissions/${submissionId}`,
  });

  if (referral) {
    const referringReviewer = await prisma.user.findUnique({
      where: { id: referral.reviewerId },
      select: { name: true, email: true },
    });

    if (referringReviewer) {
      const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(
        /\/+$/,
        "",
      );

      const referralEmailContent = referralSubmittedEmail({
        reviewerName: referringReviewer.name,
        manuscriptTitle: title,
        referralCentreUrl: `${appUrl}/reviewer/referrals/${submissionId}`,
      });

      try {
        await sendEmail({
          to: referringReviewer.email,
          subject: referralEmailContent.subject,
          html: referralEmailContent.html,
          text: referralEmailContent.text,
        });
      } catch (error) {
        logger.error("Referral submission email failed", error, {
          event: "REFERRAL_SUBMISSION_EMAIL_FAILED",
          reviewerId: referral.reviewerId,
          submissionId,
        });
      }
    }
  }

  return submissionId;
}
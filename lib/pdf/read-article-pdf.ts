import "server-only";

import { get } from "@vercel/blob";

import { logger } from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { isPrivateBlobUrl, isPublicBlobUrl } from "@/lib/payments/article-pdf";
import { getBlobToken } from "@/lib/storage/blob";

// Email providers cap the whole message (Resend: 40 MB); stay well under.
export const MAX_EMAIL_PDF_BYTES = 15 * 1024 * 1024;

/**
 * The published PDF's bytes, read straight from storage: the final
 * production file for articles that went through the editorial workflow,
 * or the public file for articles uploaded directly by an admin. Null
 * when there is no readable PDF or it is too large to email.
 */
export async function readArticlePdf(article: {
  id: string;
  submissionId: string | null;
  pdfUrl: string | null;
}): Promise<Uint8Array | null> {
  try {
    let bytes: ArrayBuffer | null = null;

    const productionFile = article.submissionId
      ? await prisma.productionFile.findFirst({
        where: {
          submissionId: article.submissionId,
          fileType: { in: ["PDF_GALLEY", "FINAL_PUBLICATION_FILE", "PROOF_FILE"] },
        },
        orderBy: { updatedAt: "desc" },
        select: { fileUrl: true },
      })
      : null;

    const privateUrl =
      productionFile && !isPublicBlobUrl(productionFile.fileUrl)
        ? productionFile.fileUrl
        : !productionFile && article.pdfUrl && isPrivateBlobUrl(article.pdfUrl)
          ? article.pdfUrl
          : null;

    if (privateUrl) {
      const pathname = new URL(privateUrl).pathname.replace(/^\//, "");
      const stored = await get(pathname, {
        access: "private",
        token: getBlobToken("private"),
        useCache: false,
      });

      if (stored?.statusCode === 200 && stored.stream) {
        bytes = await new Response(stored.stream).arrayBuffer();
      }
    } else {
      const publicUrl = productionFile?.fileUrl ?? article.pdfUrl;

      if (publicUrl && isPublicBlobUrl(publicUrl)) {
        const response = await fetch(publicUrl, { cache: "no-store" });
        if (response.ok) bytes = await response.arrayBuffer();
      }
    }

    if (!bytes || bytes.byteLength === 0) return null;

    if (bytes.byteLength > MAX_EMAIL_PDF_BYTES) {
      logger.info("Article PDF too large to attach to email", {
        event: "ARTICLE_PDF_TOO_LARGE_FOR_EMAIL",
        articleId: article.id,
        size: bytes.byteLength,
      });
      return null;
    }

    return new Uint8Array(bytes);
  } catch (error) {
    logger.error("Could not read article PDF for email", {
      event: "ARTICLE_PDF_READ_FAILED",
      articleId: article.id,
      error: error instanceof Error ? error.message : String(error),
    });
    return null;
  }
}

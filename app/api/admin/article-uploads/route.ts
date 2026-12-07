import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextResponse } from "next/server";

import { getCurrentUser } from "@/lib/auth/current-user";
import { hasRequiredRole } from "@/lib/auth/permissions";
import { ADMIN_ROLES } from "@/lib/auth/role-groups";
import { logger } from "@/lib/logger";
import { getBlobToken } from "@/lib/storage/blob";
import {
  DIRECT_ARTICLE_PDF_PREFIX,
  MAX_DIRECT_ARTICLE_PDF_SIZE,
} from "@/lib/storage/direct-article-upload";

/**
 * Issues short-lived tokens so an admin's browser can upload a final
 * article PDF straight to public Blob storage for Admin → Articles →
 * Upload & publish. PDF only, up to 50 MB, under one folder.
 */
export async function POST(request: Request) {
  const token = getBlobToken("public");

  if (!token) {
    logger.error("Article PDF upload token requested but Blob is not configured");
    return NextResponse.json(
      { error: "File uploads are not available right now." },
      { status: 500 },
    );
  }

  let body: HandleUploadBody;

  try {
    body = (await request.json()) as HandleUploadBody;
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  try {
    const result = await handleUpload({
      body,
      request,
      token,
      onBeforeGenerateToken: async (pathname) => {
        const user = await getCurrentUser();

        if (!user || !hasRequiredRole(user.roles, ADMIN_ROLES)) {
          throw new Error("Only administrators can upload article PDFs.");
        }

        if (
          pathname.includes("..") ||
          !pathname.startsWith(DIRECT_ARTICLE_PDF_PREFIX) ||
          !pathname.toLowerCase().endsWith(".pdf")
        ) {
          throw new Error("Only PDF files are accepted.");
        }

        return {
          allowedContentTypes: ["application/pdf"],
          maximumSizeInBytes: MAX_DIRECT_ARTICLE_PDF_SIZE,
          addRandomSuffix: true,
          validUntil: Date.now() + 30 * 60 * 1000,
        };
      },
    });

    return NextResponse.json(result);
  } catch (error) {
    logger.warn("Article PDF upload token refused", {
      event: "ARTICLE_PDF_UPLOAD_TOKEN_REFUSED",
      error: error instanceof Error ? error.message : String(error),
    });

    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "The upload could not be started.",
      },
      { status: 400 },
    );
  }
}

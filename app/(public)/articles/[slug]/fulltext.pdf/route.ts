import { get } from "@vercel/blob";
import { NextResponse } from "next/server";

import { GET as downloadProductionFile } from "@/app/api/production-files/[id]/download/route";
import { getCurrentUser } from "@/lib/auth/current-user";
import {
  hasArticleReadAccess,
  isArticlePaid,
} from "@/lib/payments/article-access";
import { isPrivateBlobUrl, isPublicBlobUrl } from "@/lib/payments/article-pdf";
import { prisma } from "@/lib/prisma";
import { getBlobToken } from "@/lib/storage/blob";

const PRODUCTION_FILE_PATH = /^\/api\/production-files\/([^/]+)\/download$/;

/** Sends a reader without access to the article's purchase box. */
function toPaywall(request: Request, slug: string) {
  return NextResponse.redirect(
    new URL(`/articles/${slug}#get-access`, request.url),
    303,
  );
}

/**
 * The article PDF at /articles/<slug>/fulltext.pdf. Google Scholar asks
 * for the full text to sit under the article's own address. This is the
 * only public address of a PDF: paid articles are served only to readers
 * who bought them or subscribe (and to staff and the author).
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;

  const article = await prisma.article.findFirst({
    where: { slug, status: "PUBLISHED" },
    select: {
      id: true,
      journalId: true,
      isPaid: true,
      pdfUrl: true,
      submissionId: true,
      journal: { select: { articlesPaid: true } },
      submission: {
        select: {
          authorId: true,
          productionFiles: {
            where: {
              isFinal: true,
              fileType: { in: ["FINAL_PUBLICATION_FILE", "PDF_GALLEY", "PROOF_FILE"] },
            },
            orderBy: { createdAt: "desc" },
            select: { id: true },
            take: 1,
          },
        },
      },
    },
  });

  if (!article) {
    return new NextResponse("This article is not available.", { status: 404 });
  }

  // Articles from the editorial workflow: the production-file route
  // applies the same access rules.
  const fileId =
    article.pdfUrl?.match(PRODUCTION_FILE_PATH)?.[1] ??
    article.submission?.productionFiles[0]?.id;

  if (article.submissionId && fileId) {
    const response = await downloadProductionFile(request, {
      params: Promise.resolve({ id: fileId }),
    });

    return response.status === 401 || response.status === 403
      ? toPaywall(request, slug)
      : response;
  }

  // Articles uploaded directly by an admin.
  const pdfUrl = article.pdfUrl;

  if (!pdfUrl) {
    return new NextResponse("PDF not found.", { status: 404 });
  }

  const isPaid = isArticlePaid(article, article.journal);
  const viewer = isPaid ? await getCurrentUser() : null;

  const canRead = await hasArticleReadAccess({
    userId: viewer?.id ?? null,
    journalId: article.journalId,
    articleId: article.id,
    authorUserId: article.submission?.authorId ?? null,
    isPaid,
  });

  if (!canRead) {
    return toPaywall(request, slug);
  }

  const isPrivate = isPrivateBlobUrl(pdfUrl);

  if (!isPrivate && !isPublicBlobUrl(pdfUrl)) {
    // A link an editor pasted to a file hosted elsewhere.
    return NextResponse.redirect(pdfUrl, 302);
  }

  const stored = await get(pdfUrl, {
    access: isPrivate ? "private" : "public",
    token: getBlobToken(isPrivate ? "private" : "public"),
  });

  if (!stored || stored.statusCode !== 200 || !stored.stream) {
    return new NextResponse("PDF not found.", { status: 404 });
  }

  const headers = new Headers({
    "Content-Type": "application/pdf",
    "Content-Disposition": `inline; filename="${slug}.pdf"`,
    "X-Content-Type-Options": "nosniff",
    // A paid PDF depends on who is asking and must never be shared-cached.
    "Cache-Control": isPaid
      ? "private, no-store, max-age=0"
      : "public, max-age=300, s-maxage=300",
  });

  if (stored.blob.size) {
    headers.set("Content-Length", String(stored.blob.size));
  }

  return new NextResponse(stored.stream, { status: 200, headers });
}

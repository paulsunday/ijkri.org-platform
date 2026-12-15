import { NextResponse } from "next/server";

import { GET as downloadProductionFile } from "@/app/api/production-files/[id]/download/route";
import { prisma } from "@/lib/prisma";

const PRODUCTION_FILE_PATH = /^\/api\/production-files\/([^/]+)\/download$/;

/**
 * The article PDF at /articles/<slug>/fulltext.pdf. Google Scholar asks
 * for the full text to sit under the article's own address; this serves
 * the same file, with the same access rules, as the production-file
 * download route.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;

  const article = await prisma.article.findFirst({
    where: { slug, status: "PUBLISHED", submissionId: { not: null } },
    select: {
      pdfUrl: true,
      submission: {
        select: {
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

  const fileId =
    article?.pdfUrl?.match(PRODUCTION_FILE_PATH)?.[1] ??
    article?.submission?.productionFiles[0]?.id;

  if (!fileId) {
    return new NextResponse("PDF not found.", { status: 404 });
  }

  return downloadProductionFile(request, { params: Promise.resolve({ id: fileId }) });
}

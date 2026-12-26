import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  requireAnyActionRole: vi.fn(),
  userFindUnique: vi.fn(),
  articleFindMany: vi.fn(),
  transaction: vi.fn(),
  articleUpdateMany: vi.fn(),
  submissionUpdateMany: vi.fn(),
  logCreateMany: vi.fn(),
}));

vi.mock("@/lib/auth/permissions", () => ({
  isSuperAdmin: vi.fn(),
  requireAnyActionRole: m.requireAnyActionRole,
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("@/lib/generated/prisma", () => ({ Prisma: {} }));
vi.mock("@/lib/pdf/publish-metadata", () => ({
  embedPublishedArticlePdfMetadata: vi.fn(),
}));
vi.mock("@/lib/ambassador/process-publication-event", () => ({
  processAmbassadorPublicationEvent: vi.fn(),
}));
vi.mock("@/lib/notifications/notify-article-published", () => ({
  notifyArticlePublished: vi.fn(),
}));
vi.mock("@/lib/storage/blob", () => ({ uploadJournalFile: vi.fn() }));
vi.mock("@/lib/keywords/upsert-keywords", () => ({ upsertKeywordIds: vi.fn() }));
vi.mock("@/lib/slug", () => ({ generateUniqueSlug: vi.fn() }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: { findUnique: m.userFindUnique },
    article: { findMany: m.articleFindMany },
    $transaction: m.transaction,
  },
}));

const { archiveArticles } = await import("./actions");

const IDLE = { success: false, message: "" };

function form(...ids: string[]) {
  const data = new FormData();
  ids.forEach((id) => data.append("articleId", id));
  return data;
}

function article(id: string, status: string, journalId = "j1") {
  return { id, slug: id, status, journalId, submissionId: `sub_${id}` };
}

beforeEach(() => {
  vi.clearAllMocks();
  m.requireAnyActionRole.mockResolvedValue({ id: "admin" });
  m.userFindUnique.mockResolvedValue({
    roles: [{ role: "ADMIN", journalId: "j1" }],
  });
  // No delete methods here: any attempt to delete a record would throw.
  m.transaction.mockImplementation(async (callback) =>
    callback({
      article: { updateMany: m.articleUpdateMany },
      submission: { updateMany: m.submissionUpdateMany },
      activityLog: { createMany: m.logCreateMany },
    }),
  );
});

describe("archiveArticles", () => {
  it("archives the selection, logs it and skips already archived ones", async () => {
    m.articleFindMany.mockResolvedValue([
      article("a", "PUBLISHED"),
      article("b", "DRAFT"),
      article("c", "ARCHIVED"),
    ]);

    const result = await archiveArticles(IDLE, form("a", "b", "c", "a"));

    expect(result.success).toBe(true);
    expect(m.articleUpdateMany).toHaveBeenCalledWith({
      where: { id: { in: ["a", "b"] } },
      data: { status: "ARCHIVED" },
    });
    expect(m.submissionUpdateMany).toHaveBeenCalledWith({
      where: { id: { in: ["sub_a"] } },
      data: { status: "READY_FOR_PUBLICATION" },
    });
    expect(m.logCreateMany.mock.calls[0][0].data).toHaveLength(2);
  });

  it("changes nothing if any article is in a journal the admin cannot manage", async () => {
    m.articleFindMany.mockResolvedValue([
      article("a", "PUBLISHED"),
      article("b", "PUBLISHED", "j2"),
    ]);

    const result = await archiveArticles(IDLE, form("a", "b"));

    expect(result.success).toBe(false);
    expect(m.transaction).not.toHaveBeenCalled();
  });

  it("rejects an empty selection", async () => {
    const result = await archiveArticles(IDLE, form());

    expect(result.message).toBe("Select at least one article.");
    expect(m.transaction).not.toHaveBeenCalled();
  });
});

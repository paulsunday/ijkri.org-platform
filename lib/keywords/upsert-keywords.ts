import type { Prisma } from "@/lib/generated/prisma";

/**
 * Finds or creates Keyword rows for the given names (inside a
 * transaction) and returns their ids in the same order. Two queries
 * regardless of how many keywords, so it stays fast in transactions.
 */
export async function upsertKeywordIds(
  tx: Prisma.TransactionClient,
  names: string[],
): Promise<string[]> {
  const unique = [...new Set(names.map((name) => name.trim()).filter(Boolean))];

  if (unique.length === 0) return [];

  await tx.keyword.createMany({
    data: unique.map((name) => ({ name })),
    skipDuplicates: true,
  });

  const rows = await tx.keyword.findMany({
    where: { name: { in: unique } },
    select: { id: true, name: true },
  });

  const idByName = new Map(rows.map((row) => [row.name, row.id]));

  return unique
    .map((name) => idByName.get(name))
    .filter((id): id is string => Boolean(id));
}

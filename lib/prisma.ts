import { PrismaClient } from "@/lib/generated/prisma";
import { PrismaPg } from "@prisma/adapter-pg";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL is missing in .env");
}

const adapter = new PrismaPg({
  connectionString,
});

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function createClient() {
  return new PrismaClient({
    adapter,
  }).$extends({
    query: {
      activityLog: {
        // Every activity entry is also emailed to the site administrator
        // (lib/notifications/admin-activity-email.ts).
        async create({ args, query }) {
          const entry = await query(args);
          const id = (entry as { id?: unknown }).id;

          if (typeof id === "string") {
            void import("@/lib/notifications/admin-activity-email")
              .then(({ queueAdminActivityEmail }) => queueAdminActivityEmail(id))
              .catch(() => undefined);
          }

          return entry;
        },
      },
    },
  });
}

/*
 * The query hook above changes no data shapes, so the client keeps the
 * plain PrismaClient type (and transaction clients stay compatible with
 * Prisma.TransactionClient throughout the codebase).
 */
export const prisma: PrismaClient =
  globalForPrisma.prisma ?? (createClient() as unknown as PrismaClient);

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
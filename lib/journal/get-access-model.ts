import "server-only";

import { prisma } from "@/lib/prisma";

import { describeAccessModel, type AccessModel } from "./access-model";

/** The live journal's fees and access model, or null if none is active. */
export async function getAccessModel(): Promise<AccessModel | null> {
    const journal = await prisma.journal.findFirst({
        where: { isActive: true },
        orderBy: { createdAt: "asc" },
        select: {
            apcEnabled: true,
            articlesPaid: true,
            freePublicationEnabled: true,
            apcAmount: true,
            articlePrice: true,
            currency: true,
        },
    });

    return journal ? describeAccessModel(journal) : null;
}

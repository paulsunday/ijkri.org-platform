import "dotenv/config";

import bcrypt from "bcryptjs";

import { prisma } from "../lib/prisma";
import { UserRole } from "../lib/generated/prisma";

const ADMIN_EMAIL = "admin@ijkri.org";
const TEMPORARY_PASSWORD = "Admin@12345";

async function main() {
    const journal = await prisma.journal.findFirst({
        where: {
            isActive: true,
        },
        orderBy: {
            createdAt: "asc",
        },
    });

    if (!journal) {
        throw new Error(
            "No active journal was found. Create the journal before creating the administrator.",
        );
    }

    const passwordHash = await bcrypt.hash(TEMPORARY_PASSWORD, 12);

    /*
     * Never touch an existing account: admin@ijkri.org is the live super
     * admin login, and overwriting it would reset its name and password.
     */
    const existing = await prisma.user.findUnique({
        where: {
            email: ADMIN_EMAIL,
        },
        select: {
            id: true,
        },
    });

    if (existing) {
        console.log(
            `${ADMIN_EMAIL} already exists. Nothing was changed.`,
        );
        return;
    }

    const user = await prisma.user.create({
        data: {
            name: "System Administrator",
            email: ADMIN_EMAIL,
            passwordHash,
            isActive: true,
            emailVerified: new Date(),
            failedLoginAttempts: 0,
            lockedUntil: null,
            passwordChangedAt: new Date(),
        },
    });

    await prisma.userJournalRole.upsert({
        where: {
            userId_journalId_role: {
                userId: user.id,
                journalId: journal.id,
                role: UserRole.SUPER_ADMIN,
            },
        },

        update: {},

        create: {
            userId: user.id,
            journalId: journal.id,
            role: UserRole.SUPER_ADMIN,
        },
    });

    console.log("");
    console.log("========================================");
    console.log("SUPER ADMIN ACCOUNT READY");
    console.log("========================================");
    console.log(`Journal: ${journal.name}`);
    console.log(`Email: ${ADMIN_EMAIL}`);
    console.log(`Temporary password: ${TEMPORARY_PASSWORD}`);
    console.log("Role: SUPER_ADMIN");
    console.log("========================================");
    console.log("");
    console.log("Change the temporary password after login.");
}

main()
    .catch((error: unknown) => {
        console.error("");
        console.error("Failed to create the Super Admin account:");
        console.error(error);
        process.exitCode = 1;
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
"use server";

import { redirect } from "next/navigation";

import { prisma } from "@/lib/prisma";
import { isValidToolkitUnsubscribeToken } from "@/lib/research-toolkit/follow-up";

export async function unsubscribeFromToolkitEmails(formData: FormData) {
    const userId = String(formData.get("u") || "");
    const token = String(formData.get("t") || "");

    if (!isValidToolkitUnsubscribeToken(userId, token)) {
        redirect("/unsubscribe/toolkit?status=invalid");
    }

    await prisma.user.updateMany({
        where: { id: userId },
        data: { toolkitEmailsOptOut: true },
    });

    redirect("/unsubscribe/toolkit?status=done");
}

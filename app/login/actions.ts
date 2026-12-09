"use server";

import { createHash } from "node:crypto";

import { needsActivation, sendActivationEmail } from "@/lib/auth/send-activation-email";
import type { FormActionState } from "@/lib/forms/run-form-action";
import { logger } from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { enforceRateLimit } from "@/lib/rate-limit";

const GENERIC_REPLY =
  "If that email belongs to an account that still needs activating, a new activation link is on its way. Check your inbox and spam folder.";

/**
 * Sends a new activation link. The reply is the same whether or not the
 * account exists, so it cannot be used to discover registered emails.
 */
export async function resendActivationEmail(
  _previousState: FormActionState,
  formData: FormData,
): Promise<FormActionState> {
  const email = String(formData.get("email") || "").trim().toLowerCase();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { success: false, message: "Enter the email address you registered with." };
  }

  try {
    await enforceRateLimit(
      "activation-resend",
      createHash("sha256").update(email).digest("hex"),
    );
  } catch {
    return {
      success: false,
      message: "Too many requests for this email. Please try again in an hour.",
    };
  }

  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, name: true, email: true, emailVerified: true },
  });

  if (user && needsActivation(user)) {
    await sendActivationEmail(user);

    logger.info("Activation email re-sent", {
      event: "ACTIVATION_EMAIL_RESENT",
      userId: user.id,
    });
  }

  return { success: true, message: GENERIC_REPLY };
}

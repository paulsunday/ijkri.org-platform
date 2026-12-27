import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

import { RateLimitError } from "@/lib/errors";
import { logger } from "@/lib/logger";

type RateLimitName =
  | "login"
  | "registration"
  | "forgot-password"
  | "reset-password"
  | "submission"
  | "revision"
  | "review"
  | "reviewer-application"
  | "career-application"
  | "account-activation"
  | "activation-resend"
  | "referral-redeem"
  | "withdrawal-request"
  | "certificate-download"
  | "bank-resolve"
  | "general-api"
  | "toolkit-ai"
  | "lecturer-access"
  | "contact-form";

type RateLimitResult = {
  success: boolean;
  limit: number;
  remaining: number;
  reset: number;
};

/*
 * Prefer the KV_* variables added by Vercel's Upstash integration;
 * fall back to the older manually-set UPSTASH_* names.
 */
const redisUrl =
  process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;

const redisToken =
  process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

const redis =
  redisUrl && redisToken
    ? new Redis({ url: redisUrl, token: redisToken })
    : null;

function createLimiter(
  requests: number,
  duration: Parameters<typeof Ratelimit.slidingWindow>[1],
  prefix: string,
) {
  if (!redis) {
    return null;
  }

  return new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(requests, duration),
    analytics: true,
    prefix: `journal-platform:${prefix}`,
    timeout: 1_500,
  });
}

const limiters: Record<RateLimitName, Ratelimit | null> = {
  login: createLimiter(10, "15 m", "login"),

  registration: createLimiter(3, "1 h", "registration"),

  "forgot-password": createLimiter(3, "1 h", "forgot-password"),

  "reset-password": createLimiter(5, "1 h", "reset-password"),

  "account-activation": createLimiter(5, "1 h", "account-activation"),

  "activation-resend": createLimiter(3, "1 h", "activation-resend"),

  submission: createLimiter(10, "1 h", "submission"),

  revision: createLimiter(20, "1 h", "revision"),

  review: createLimiter(30, "1 h", "review"),

  "reviewer-application": createLimiter(5, "1 d", "reviewer-application"),

  "career-application": createLimiter(5, "1 d", "career-application"),

  "referral-redeem": createLimiter(20, "1 h", "referral-redeem"),

  "withdrawal-request": createLimiter(5, "1 d", "withdrawal-request"),

  "certificate-download": createLimiter(30, "1 h", "certificate-download"),

  "bank-resolve": createLimiter(10, "1 h", "bank-resolve"),

  "general-api": createLimiter(100, "1 m", "general-api"),

  // AI-backed toolkit actions; protects the free Gemini quota now that
  // the checker and builder are open to unpaid users.
  "toolkit-ai": createLimiter(15, "1 h", "toolkit-ai"),

  "lecturer-access": createLimiter(3, "1 d", "lecturer-access"),

  "contact-form": createLimiter(5, "1 h", "contact-form"),
};

export async function checkRateLimit(
  name: RateLimitName,
  identifier: string,
): Promise<RateLimitResult> {
  const limiter = limiters[name];

  /*
   * Local development may continue without Redis credentials.
   * Production must always have Redis configured.
   */
  if (!limiter) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "Rate limiting is unavailable because Upstash Redis is not configured.",
      );
    }

    return {
      success: true,
      limit: Number.MAX_SAFE_INTEGER,
      remaining: Number.MAX_SAFE_INTEGER,
      reset: Date.now(),
    };
  }

  try {
    return await limiter.limit(identifier);
  } catch (error) {
    /*
     * Upstash unreachable (outage, deleted database, bad URL). Fail
     * open so logins and sign-ups keep working, and log loudly so the
     * missing protection gets fixed.
     */
    logger.error("Rate limiter unavailable; allowing request", error, {
      event: "RATE_LIMITER_UNAVAILABLE",
      limiter: name,
    });

    return {
      success: true,
      limit: 0,
      remaining: 0,
      reset: Date.now(),
    };
  }
}

export async function enforceRateLimit(
  name: RateLimitName,
  identifier: string,
): Promise<RateLimitResult> {
  const result = await checkRateLimit(name, identifier);

  if (!result.success) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((result.reset - Date.now()) / 1000),
    );

    const error = new RateLimitError(
      `Too many requests. Please try again in ${retryAfterSeconds} seconds.`,
    );

    (
      error as RateLimitError & {
        retryAfter?: number;
      }
    ).retryAfter = retryAfterSeconds;

    throw error;
  }

  return result;
}

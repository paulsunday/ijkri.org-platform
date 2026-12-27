import { beforeAll, describe, expect, it } from "vitest";

import {
  dueFollowUpStage,
  isValidToolkitUnsubscribeToken,
  toolkitUnsubscribeToken,
  toolkitUnsubscribeUrl,
} from "./follow-up";

const NOW = new Date("2026-12-27T10:00:00Z");

function daysAgo(days: number) {
  return new Date(NOW.getTime() - days * 24 * 60 * 60 * 1000);
}

describe("dueFollowUpStage", () => {
  it("sends nothing before three months", () => {
    expect(
      dueFollowUpStage({ firstTopicAt: daysAgo(89), currentStage: 0, lastSentAt: null, now: NOW }),
    ).toBeNull();
  });

  it("sends stage 1 at three months, 2 at six and 3 at twelve", () => {
    expect(
      dueFollowUpStage({ firstTopicAt: daysAgo(90), currentStage: 0, lastSentAt: null, now: NOW }),
    ).toBe(1);
    expect(
      dueFollowUpStage({ firstTopicAt: daysAgo(181), currentStage: 1, lastSentAt: daysAgo(91), now: NOW }),
    ).toBe(2);
    expect(
      dueFollowUpStage({ firstTopicAt: daysAgo(400), currentStage: 2, lastSentAt: daysAgo(200), now: NOW }),
    ).toBe(3);
  });

  it("never repeats a stage already sent", () => {
    expect(
      dueFollowUpStage({ firstTopicAt: daysAgo(120), currentStage: 1, lastSentAt: daysAgo(30), now: NOW }),
    ).toBeNull();
    expect(
      dueFollowUpStage({ firstTopicAt: daysAgo(900), currentStage: 3, lastSentAt: daysAgo(300), now: NOW }),
    ).toBeNull();
  });

  it("skips missed stages instead of sending them late", () => {
    expect(
      dueFollowUpStage({ firstTopicAt: daysAgo(500), currentStage: 0, lastSentAt: null, now: NOW }),
    ).toBe(3);
  });

  it("waits at least a month between emails", () => {
    expect(
      dueFollowUpStage({ firstTopicAt: daysAgo(200), currentStage: 1, lastSentAt: daysAgo(10), now: NOW }),
    ).toBeNull();
  });
});

describe("toolkit unsubscribe tokens", () => {
  beforeAll(() => {
    process.env.AUTH_SECRET = process.env.AUTH_SECRET || "test-secret";
  });

  it("accepts the token for the same user only", () => {
    const token = toolkitUnsubscribeToken("user_a");

    expect(isValidToolkitUnsubscribeToken("user_a", token)).toBe(true);
    expect(isValidToolkitUnsubscribeToken("user_b", token)).toBe(false);
    expect(isValidToolkitUnsubscribeToken("user_a", "forged")).toBe(false);
    expect(isValidToolkitUnsubscribeToken("user_a", "")).toBe(false);
  });

  it("builds a link carrying the user and token", () => {
    const url = new URL(toolkitUnsubscribeUrl("https://www.ijkri.org/", "user_a"));

    expect(url.pathname).toBe("/unsubscribe/toolkit");
    expect(url.searchParams.get("u")).toBe("user_a");
    expect(isValidToolkitUnsubscribeToken("user_a", url.searchParams.get("t") ?? "")).toBe(true);
  });
});

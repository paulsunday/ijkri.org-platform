import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  userFindUniqueMock,
  userCountMock,
  journalFindFirstMock,
  journalFindUniqueMock,
  accessFindUniqueMock,
  accessUpsertMock,
  notificationCreateMock,
  activityCreateMock,
} = vi.hoisted(() => ({
  userFindUniqueMock: vi.fn(),
  userCountMock: vi.fn(),
  journalFindFirstMock: vi.fn(),
  journalFindUniqueMock: vi.fn(),
  accessFindUniqueMock: vi.fn(),
  accessUpsertMock: vi.fn(),
  notificationCreateMock: vi.fn(),
  activityCreateMock: vi.fn(),
}));

vi.mock("server-only", () => ({}));

vi.mock("@/lib/logger", () => ({
  logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() },
}));

vi.mock("@/lib/prisma", () => {
  const tx = {
    toolkitAccess: { upsert: accessUpsertMock },
    notification: { create: notificationCreateMock },
    activityLog: { create: activityCreateMock },
  };

  return {
    prisma: {
      user: { findUnique: userFindUniqueMock, count: userCountMock },
      journal: { findFirst: journalFindFirstMock, findUnique: journalFindUniqueMock },
      toolkitAccess: { findUnique: accessFindUniqueMock },
      $transaction: (callback: (client: typeof tx) => unknown) => callback(tx),
    },
  };
});

const {
  parseToolkitRef,
  referralsStillNeeded,
  rewardToolkitReferrer,
  toolkitShareUrl,
} = await import("./referrals");

const REFERRER = "ckabcdefghijklmnopqrstuv";

beforeEach(() => {
  vi.clearAllMocks();
  journalFindFirstMock.mockResolvedValue({
    id: "journal_1",
    currency: "USD",
    toolkitReferralsForUnlock: 3,
  });
  journalFindUniqueMock.mockResolvedValue({ toolkitReferralsForUnlock: 3 });
  userFindUniqueMock.mockResolvedValue({ toolkitReferredById: REFERRER });
  accessFindUniqueMock.mockResolvedValue(null);
});

describe("parseToolkitRef", () => {
  it("accepts a user id and rejects anything else", () => {
    expect(parseToolkitRef(REFERRER)).toBe(REFERRER);
    expect(parseToolkitRef([REFERRER])).toBe(REFERRER);
    expect(parseToolkitRef("short")).toBeNull();
    expect(parseToolkitRef("<script>alert(1)</script>xxxxxxxxxx")).toBeNull();
    expect(parseToolkitRef(undefined)).toBeNull();
  });
});

describe("referralsStillNeeded", () => {
  it("counts down to zero and is null when rewards are off", () => {
    expect(referralsStillNeeded(1, 3)).toBe(2);
    expect(referralsStillNeeded(5, 3)).toBe(0);
    expect(referralsStillNeeded(5, 0)).toBeNull();
  });
});

describe("toolkitShareUrl", () => {
  it("points at the toolkit landing page", () => {
    expect(toolkitShareUrl("https://www.ijkri.org/", REFERRER)).toBe(
      `https://www.ijkri.org/toolkit?tref=${REFERRER}`,
    );
  });
});

describe("rewardToolkitReferrer", () => {
  it("unlocks the toolkit free once enough referrals are active", async () => {
    userCountMock.mockResolvedValue(3);

    await rewardToolkitReferrer("new_user");

    expect(accessUpsertMock).toHaveBeenCalledTimes(1);
    const { create } = accessUpsertMock.mock.calls[0][0];
    expect(create.userId).toBe(REFERRER);
    expect(create.amount).toBe(0);
    expect(create.grantedAt).toBeInstanceOf(Date);
    expect(notificationCreateMock).toHaveBeenCalledTimes(1);
  });

  it("does nothing below the threshold", async () => {
    userCountMock.mockResolvedValue(2);

    await rewardToolkitReferrer("new_user");

    expect(accessUpsertMock).not.toHaveBeenCalled();
  });

  it("does nothing for a user who was not referred", async () => {
    userFindUniqueMock.mockResolvedValue({ toolkitReferredById: null });

    await rewardToolkitReferrer("new_user");

    expect(userCountMock).not.toHaveBeenCalled();
    expect(accessUpsertMock).not.toHaveBeenCalled();
  });

  it("leaves existing or revoked access alone", async () => {
    userCountMock.mockResolvedValue(10);
    accessFindUniqueMock.mockResolvedValue({ grantedAt: null, revokedAt: new Date() });

    await rewardToolkitReferrer("new_user");

    expect(accessUpsertMock).not.toHaveBeenCalled();
  });

  it("does nothing when rewards are switched off", async () => {
    journalFindFirstMock.mockResolvedValue({
      id: "journal_1",
      currency: "USD",
      toolkitReferralsForUnlock: 0,
    });
    userCountMock.mockResolvedValue(10);

    await rewardToolkitReferrer("new_user");

    expect(accessUpsertMock).not.toHaveBeenCalled();
  });

  it("never throws, so account activation can't fail", async () => {
    userFindUniqueMock.mockRejectedValue(new Error("db down"));

    await expect(rewardToolkitReferrer("new_user")).resolves.toBeUndefined();
  });
});

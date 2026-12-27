import { describe, expect, it } from "vitest";

import { eventHasEnded } from "./timing";

const now = new Date("2026-12-27T12:00:00Z");

describe("eventHasEnded", () => {
  it("treats an UPCOMING event whose date has passed as ended", () => {
    expect(eventHasEnded({ status: "UPCOMING", startsAt: new Date("2026-09-10"), endsAt: null }, now)).toBe(true);
  });
  it("uses the end date when there is one", () => {
    expect(eventHasEnded({ status: "ONGOING", startsAt: new Date("2026-12-01"), endsAt: new Date("2027-01-05") }, now)).toBe(false);
    expect(eventHasEnded({ status: "ONGOING", startsAt: new Date("2026-11-01"), endsAt: new Date("2026-11-30") }, now)).toBe(true);
  });
  it("keeps a future event upcoming and closes cancelled ones", () => {
    expect(eventHasEnded({ status: "UPCOMING", startsAt: new Date("2027-02-01"), endsAt: null }, now)).toBe(false);
    expect(eventHasEnded({ status: "CANCELLED", startsAt: new Date("2027-02-01"), endsAt: null }, now)).toBe(true);
  });
});

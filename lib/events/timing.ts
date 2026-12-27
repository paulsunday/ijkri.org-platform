import type { Prisma } from "@/lib/generated/prisma";

type EventTiming = {
  status: string;
  startsAt: Date;
  endsAt: Date | null;
};

/** An event is over once its end (or start, if no end) has passed, or it was closed. */
export function eventHasEnded(event: EventTiming, now = new Date()): boolean {
  if (event.status === "COMPLETED" || event.status === "CANCELLED") return true;
  return (event.endsAt ?? event.startsAt) < now;
}

/** Events still to come or running now, judged by their dates. */
export function upcomingEventsWhere(now: Date): Prisma.EventWhereInput {
  return {
    status: { notIn: ["COMPLETED", "CANCELLED"] },
    OR: [{ endsAt: { gte: now } }, { endsAt: null, startsAt: { gte: now } }],
  };
}

/** Events that have finished, were closed, or were cancelled. */
export function pastEventsWhere(now: Date): Prisma.EventWhereInput {
  return {
    OR: [
      { status: { in: ["COMPLETED", "CANCELLED"] } },
      { endsAt: { lt: now } },
      { endsAt: null, startsAt: { lt: now } },
    ],
  };
}

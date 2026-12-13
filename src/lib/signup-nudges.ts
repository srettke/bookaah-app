/**
 * Texts to people who registered on Bookaah but haven't paid for their number (owner's request,
 * 13 Dec 2026): 2 hours, 24 hours and 3 days after they registered, from the sales number, never
 * overnight in her time zone. (Since 13 Dec 2026 the nudges go on time, day or night, owner's
 * decision; quietHours is still used by the customer texts.) She's registered, so they carry no STOP line (owner's decision,
 * 13 Dec 2026), but a STOP reply is still honoured. Pure, so the timing and wording are tested; sending is
 * signup-nudges.server.ts.
 */
import { videoLink } from "./sales";
import { zonedParts } from "./zoned-time";

const HOUR = 60 * 60 * 1000;
export const NUDGE_OFFSETS_MS = [2 * HOUR, 24 * HOUR, 72 * HOUR] as const;
/** A nudge more than this late (say the job was off) is skipped, not sent. */
export const NUDGE_STALE_MS = 24 * HOUR;
/** Night where she is: 9pm to 9am (used by the customer texts, not the nudges). */
export const QUIET_FROM = 21;
export const QUIET_TO = 9;

export type NudgePlan = { send: boolean; index: number; nextCount: number } | null;

/**
 * Which nudge is due for an account registered at `registeredAt` that has had `sent` nudges.
 * The latest due nudge is the one sent; earlier ones it has passed are skipped.
 */
export function nudgeDue(registeredAt: Date, sent: number, now: Date): NudgePlan {
  let due = -1;
  for (let i = 0; i < NUDGE_OFFSETS_MS.length; i++) {
    if (now.getTime() >= registeredAt.getTime() + NUDGE_OFFSETS_MS[i]!) due = i;
  }
  if (due < 0 || due < sent) return null;
  const late = now.getTime() - (registeredAt.getTime() + NUDGE_OFFSETS_MS[due]!);
  return { send: late <= NUDGE_STALE_MS, index: due, nextCount: due + 1 };
}

/** Whether it's night where she is (9pm to 9am), when nudges wait. */
export function quietHours(now: Date, timeZone: string): boolean {
  let hour: number;
  try {
    hour = zonedParts(now, timeZone || "Australia/Sydney").hour;
  } catch {
    hour = zonedParts(now, "Australia/Sydney").hour;
  }
  return hour >= QUIET_FROM || hour < QUIET_TO;
}

const LINK = "bookaah.com/app";

/** The 2-hour nudge carries her video link (owner's request); `code` is her Sales lead's code. */
export function nudgeText(index: number, setupDone: boolean, code?: string | null): string {
  if (index === 0) {
    const video = `See it in action in under 90 seconds: ${videoLink(code)}`;
    return setupDone
      ? `Bookaah: your assistant is set up and ready to go. ${video} Then get your number and start taking bookings: ${LINK}`
      : `Bookaah: you're nearly there. ${video} Then finish setting up your assistant and get your number: ${LINK}`;
  }
  if (index === 1) {
    return `Bookaah: your assistant is still waiting for you. Pick up where you left off and get your number: ${LINK}`;
  }
  return `Bookaah: last reminder. $1,000 extra in bookings in your first week or we pay you $1,000 (T&Cs apply). Get your number: ${LINK}`;
}

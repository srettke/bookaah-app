/**
 * The clock-based texts for bookings already in her calendar (scope 10 and 14; owner's rules,
 * 12 Dec 2026). They run every minute whether her assistant is on or off for clients:
 *  - 1 hour before: the client is asked to confirm ("just confirming our 1pm?").
 *  - 30 minutes before, if they haven't: a reminder.
 *  - 15 minutes before, still not confirmed: she's told.
 *  - Once it's over: she's asked whether they showed and how to rate them.
 * A client's YES confirms the booking, texts her, and sends her Arrival template (where to go).
 */
import { addDays, clockIn, dayKeyIn, dayLabel } from "./zoned-time";

const MIN = 60_000;

export type BookingJob = "confirm" | "remind" | "unconfirmed" | "rate";

export interface JobBooking {
  status: string;
  attendance: string;
  rating: string | null;
  starts_at: string;
  ends_at: string;
  created_at: string;
  confirm_sent_at: string | null;
  reminder_sent_at: string | null;
  unconfirmed_alert_at: string | null;
  rate_prompt_at: string | null;
}

/** What's due for a booking now. A booking made in the last 15 minutes isn't asked to confirm. */
export function jobsDue(b: JobBooking, now: Date): BookingJob[] {
  const t = now.getTime();
  const start = new Date(b.starts_at).getTime();
  const end = new Date(b.ends_at).getTime();
  const left = start - t;
  const fresh = t - new Date(b.created_at).getTime() < 15 * MIN;
  const jobs: BookingJob[] = [];
  if (b.status === "booked" && !fresh) {
    if (!b.confirm_sent_at && !b.reminder_sent_at && left <= 60 * MIN && left > 30 * MIN) {
      jobs.push("confirm");
    }
    if (!b.reminder_sent_at && left <= 30 * MIN && left > 10 * MIN) jobs.push("remind");
    if (
      !b.unconfirmed_alert_at &&
      (b.confirm_sent_at || b.reminder_sent_at) &&
      left <= 15 * MIN &&
      left > -15 * MIN
    ) {
      jobs.push("unconfirmed");
    }
  }
  const live = b.status === "booked" || b.status === "confirmed";
  if (
    live &&
    !b.rate_prompt_at &&
    b.attendance !== "no_show" &&
    (b.attendance === "unknown" || b.rating === null) &&
    t >= end + 15 * MIN &&
    t < end + 6 * 60 * MIN
  ) {
    jobs.push("rate");
  }
  return jobs;
}

/** "1pm today", "1pm tomorrow" or "1pm on Sun 13 Dec", where she is. */
export function whenLabel(at: Date, now: Date, zone: string): string {
  const day = dayKeyIn(at, zone);
  const today = dayKeyIn(now, zone);
  const clock = clockIn(at, zone);
  if (day === today) return `${clock} today`;
  if (day === addDays(today, 1)) return `${clock} tomorrow`;
  return `${clock} on ${dayLabel(day)}`;
}

/** The ask 1 hour before: her Confirmation template, or the owner's default. */
export function confirmAskText(template: string, when: string): string {
  return template.trim() || `Hi, just confirming our ${when}? Reply YES to confirm x`;
}

/** The reminder 30 minutes before: her Reminder template, or a default. */
export function reminderAskText(template: string, when: string): string {
  return template.trim() || `Hi, are we still on for ${when}? Reply YES to confirm x`;
}

/** Texts to her about a client's booking. */
export function confirmNoticeText(
  kind: "confirmed" | "no_directions" | "cant" | "unconfirmed" | "rate",
  who: string,
  when: string,
  theirWords = "",
): string {
  const said = theirWords.trim()
    ? ` They said: "${theirWords.replace(/\s+/g, " ").trim().slice(0, 120)}"`
    : "";
  switch (kind) {
    case "confirmed":
      return `${who} has confirmed ${when}.`;
    // An incall with no Arrival template: she has to tell them how to find her (owner's request).
    case "no_directions":
      return `${who} has confirmed ${when} but hasn't been sent directions yet. Text them how to find you, or add an Arrival template in Bookaah (Settings › Message templates) so it goes automatically.`;
    case "cant":
      return `${who} replied about ${when} and may not be coming.${said} Check Messages in Bookaah.`;
    case "unconfirmed":
      return `${who} hasn't confirmed ${when} yet. Check Messages in Bookaah.`;
    case "rate":
      return `How did ${when} with ${who} go? Open Bookaah to say whether they showed and rate them.`;
  }
}

export type CreditWarning = "100" | "out";

/**
 * Which credit warning is due (scope 12): at 100 credits left and when they run out. Credits
 * don't expire (owner's decision, 13 Dec 2026), so there are no end-of-week warnings. Each goes
 * once until she tops up.
 */
export function creditWarningDue(credits: number, sent: readonly string[]): CreditWarning | null {
  const order: [CreditWarning, boolean][] = [
    ["out", credits <= 0],
    ["100", credits > 0 && credits <= 100],
  ];
  return order.find(([key, due]) => due && !sent.includes(key))?.[0] ?? null;
}

export function creditWarningText(kind: CreditWarning, credits: number): string {
  switch (kind) {
    case "100":
      return `Bookaah: you've got ${credits} credits left. Top up in Bookaah to keep your texts and assistant going.`;
    case "out":
      return "Bookaah: you're out of credits, so texts and your assistant have stopped. Top up in Bookaah.";
  }
}

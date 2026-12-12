import { describe, expect, it } from "vitest";

import {
  confirmAskText,
  confirmNoticeText,
  creditWarningDue,
  jobsDue,
  reminderAskText,
  whenLabel,
  type JobBooking,
} from "@/lib/booking-jobs";

const PERTH = "Australia/Perth";
const NOW = new Date("2026-12-15T04:00:00Z"); // Tue 12pm Perth
const MIN = 60_000;
const at = (minutes: number) => new Date(NOW.getTime() + minutes * MIN).toISOString();
const booking = (startsIn: number, patch: Partial<JobBooking> = {}): JobBooking => ({
  status: "booked",
  attendance: "unknown",
  rating: null,
  starts_at: at(startsIn),
  ends_at: at(startsIn + 60),
  created_at: at(-24 * 60),
  confirm_sent_at: null,
  reminder_sent_at: null,
  unconfirmed_alert_at: null,
  rate_prompt_at: null,
  ...patch,
});

describe("booking texts on the clock", () => {
  it("asks to confirm an hour before, reminds at 30 minutes, then tells her at 15", () => {
    expect(jobsDue(booking(70), NOW)).toEqual([]);
    expect(jobsDue(booking(55), NOW)).toEqual(["confirm"]);
    expect(jobsDue(booking(25, { confirm_sent_at: at(-30) }), NOW)).toEqual(["remind"]);
    expect(
      jobsDue(booking(12, { confirm_sent_at: at(-45), reminder_sent_at: at(-15) }), NOW),
    ).toEqual(["unconfirmed"]);
  });

  it("stops once they've confirmed, and skips a booking made in the last 15 minutes", () => {
    expect(jobsDue(booking(25, { status: "confirmed", confirm_sent_at: at(-30) }), NOW)).toEqual(
      [],
    );
    expect(jobsDue(booking(50, { created_at: at(-5) }), NOW)).toEqual([]);
  });

  it("asks her to rate them once it's over", () => {
    expect(jobsDue(booking(-90, { status: "confirmed" }), NOW)).toEqual(["rate"]);
    expect(jobsDue(booking(-90, { status: "confirmed", rate_prompt_at: at(-1) }), NOW)).toEqual([]);
    expect(jobsDue(booking(-90, { status: "confirmed", attendance: "no_show" }), NOW)).toEqual([]);
  });

  it("words the ask with her template, or the owner's default", () => {
    const when = whenLabel(new Date(at(60)), NOW, PERTH);
    expect(when).toBe("1pm today");
    expect(confirmAskText("", when)).toBe(
      "Hi, just confirming our 1pm today? Reply YES to confirm x",
    );
    expect(confirmAskText("See you soon, reply YES", when)).toBe("See you soon, reply YES");
    expect(reminderAskText("", when)).toBe(
      "Hi, are we still on for 1pm today? Reply YES to confirm x",
    );
    expect(confirmNoticeText("confirmed", "Tom", when)).toBe("Tom has confirmed 1pm today.");
  });

  it("warns about credits once each per week", () => {
    const ends = new Date(NOW.getTime() + 36 * 60 * MIN);
    expect(creditWarningDue(500, ends, NOW, [])).toBe("2d");
    expect(creditWarningDue(80, new Date(NOW.getTime() + 5 * 24 * 60 * MIN), NOW, [])).toBe("100");
    expect(creditWarningDue(80, ends, NOW, ["2d", "100"])).toBeNull();
    expect(creditWarningDue(0, ends, NOW, ["2d"])).toBe("out");
  });
});

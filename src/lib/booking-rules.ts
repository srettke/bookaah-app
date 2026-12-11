import type { Tables } from "@/integrations/supabase/types";

type Booking = Tables<"bookings">;
const MIN = 60_000;

/** What a booking is waiting on from the provider right now. */
export function bookingNeeds(
  b: Pick<Booking, "status" | "attendance" | "rating" | "starts_at" | "ends_at">,
  now: Date = new Date(),
) {
  const live = b.status === "booked" || b.status === "confirmed";
  const start = new Date(b.starts_at).getTime();
  const end = new Date(b.ends_at).getTime();
  const t = now.getTime();
  const upcoming = live && b.attendance === "unknown" && t <= start + 15 * MIN;
  return {
    approval: b.status === "pending",
    showed: live && b.attendance === "unknown" && t > start + 15 * MIN,
    rating: live && b.attendance !== "no_show" && b.rating === null && t > end + 15 * MIN,
    canRate: live && b.attendance !== "no_show" && t > end + 15 * MIN,
    upcoming,
    /** Around the start: from 30 minutes before until "did they come?" is asked. */
    arriving: upcoming && t >= start - 30 * MIN,
    /** Both reminders have gone and the client still hasn't said yes: keep or cancel. */
    unconfirmed: upcoming && b.status === "booked" && t >= start - 15 * MIN,
  };
}

export type ReminderKind = "confirmation" | "reminder";

/** Confirmation text 1 hour before, a second reminder 30 minutes before; ones already passed are skipped. */
export function reminderDue(
  b: Pick<Booking, "status" | "starts_at">,
  now: Date = new Date(),
): ReminderKind | null {
  if (b.status !== "booked") return null;
  const left = new Date(b.starts_at).getTime() - now.getTime();
  if (left <= 0 || left > 60 * MIN) return null;
  return left > 30 * MIN ? "confirmation" : "reminder";
}

export type SafetyState = "none" | "due" | "safe" | "overdue" | "alerted";
export const SAFE_WINDOW_MIN = 10;

/** I'm Safe runs on outcalls from the booking's start to its end; the check-in is due within 10 minutes. */
export function safetyState(
  b: Pick<
    Booking,
    "kind" | "status" | "attendance" | "starts_at" | "ends_at" | "safe_at" | "alert_at"
  >,
  now: Date = new Date(),
): SafetyState {
  const live = b.status === "booked" || b.status === "confirmed";
  if (b.kind !== "outcall" || !live || b.attendance === "no_show") return "none";
  const start = new Date(b.starts_at).getTime();
  const t = now.getTime();
  if (t < start || t > new Date(b.ends_at).getTime()) return "none";
  if (b.alert_at) return "alerted";
  if (b.safe_at) return "safe";
  return t > start + SAFE_WINDOW_MIN * MIN ? "overdue" : "due";
}

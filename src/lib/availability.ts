/**
 * When the provider is free to be booked: her working hours (the weekly hours, or a day's own
 * hours or day off from the calendar), less her bookings and the buffer around each. The AI
 * offers and books only inside these times (scope 5).
 */
import type { DayHours } from "./app-types";
import { addDays, dayKeyIn, dayLabel, weekdayOf, zonedTime } from "./zoned-time";

const MIN = 60_000;

export interface DayOverride {
  day: string;
  is_off: boolean;
  start_time: string | null;
  end_time: string | null;
}

export interface Busy {
  starts_at: string;
  ends_at: string;
  status: string;
}

export interface Span {
  start: Date;
  end: Date;
}

export interface FreeDay {
  day: string;
  label: string;
  /** The time zone she works in that day: a tour's state, or where she's based. */
  zone: string;
  /** Working hours that day, or null on a day off. */
  hours: Span | null;
  free: Span[];
}

const minutesOf = (hhmm: string) => {
  const [h = 0, m = 0] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

/** Working hours on one local day. Hours that end at or before they start run past midnight. */
export function hoursOn(
  dayKey: string,
  weekly: readonly DayHours[],
  overrides: readonly DayOverride[],
  zone: string,
): Span | null {
  let start: string | null = null;
  let end: string | null = null;
  const own = overrides.find((o) => o.day === dayKey);
  if (own?.is_off) return null;
  if (own?.start_time && own.end_time) {
    start = own.start_time;
    end = own.end_time;
  } else {
    const week = weekly.find((d) => d.day === weekdayOf(dayKey));
    if (!week?.on) return null;
    start = week.start;
    end = week.end;
  }
  const from = zonedTime(dayKey, start, zone);
  const overnight = minutesOf(end) <= minutesOf(start);
  const to = zonedTime(overnight ? addDays(dayKey, 1) : dayKey, end, zone);
  return to > from ? { start: from, end: to } : null;
}

/** Takes a busy time out of a list of free spans. */
function subtract(spans: Span[], busy: Span): Span[] {
  const out: Span[] = [];
  for (const s of spans) {
    if (busy.end <= s.start || busy.start >= s.end) {
      out.push(s);
      continue;
    }
    if (busy.start > s.start) out.push({ start: s.start, end: busy.start });
    if (busy.end < s.end) out.push({ start: busy.end, end: s.end });
  }
  return out;
}

const active = (b: Busy) => b.status !== "cancelled";

/** The busy time a booking takes, with the buffer either side. */
function blocked(b: Busy, bufferMinutes: number): Span {
  return {
    start: new Date(new Date(b.starts_at).getTime() - bufferMinutes * MIN),
    end: new Date(new Date(b.ends_at).getTime() + bufferMinutes * MIN),
  };
}

/** Free times for today and the days after, from a little after now (leadMinutes). */
export function freeTimes(o: {
  weekly: readonly DayHours[];
  overrides: readonly DayOverride[];
  busy: readonly Busy[];
  bufferMinutes: number;
  now: Date;
  /** Her usual time zone, which decides what "today" is. */
  zone: string;
  /** The time zone for a day, when a tour takes her somewhere else. */
  zoneOn?: (day: string) => string;
  days?: number;
  leadMinutes?: number;
  /** Shortest free time worth offering. */
  minMinutes?: number;
}): FreeDay[] {
  const { now, zone } = o;
  const earliest = new Date(now.getTime() + (o.leadMinutes ?? 30) * MIN);
  const today = dayKeyIn(now, zone);
  const out: FreeDay[] = [];
  for (let i = 0; i < (o.days ?? 7); i++) {
    const day = addDays(today, i);
    const dayZone = o.zoneOn?.(day) ?? zone;
    const hours = hoursOn(day, o.weekly, o.overrides, dayZone);
    let free: Span[] = [];
    if (hours) {
      free = [{ start: hours.start > earliest ? hours.start : earliest, end: hours.end }].filter(
        (s) => s.end > s.start,
      );
      for (const b of o.busy.filter(active)) free = subtract(free, blocked(b, o.bufferMinutes));
      free = free.filter((s) => s.end.getTime() - s.start.getTime() >= (o.minMinutes ?? 30) * MIN);
    }
    out.push({ day, label: dayLabel(day), zone: dayZone, hours, free });
  }
  return out;
}

/** True when the whole booking fits inside one free time. */
export function fitsFreeTime(start: Date, end: Date, days: readonly FreeDay[]): boolean {
  return days.some((d) => d.free.some((s) => s.start <= start && s.end >= end));
}

/** True when the time overlaps a booking (with its buffer). */
export function clashes(
  start: Date,
  end: Date,
  busy: readonly Busy[],
  bufferMinutes: number,
): boolean {
  return busy.filter(active).some((b) => {
    const span = blocked(b, bufferMinutes);
    return start < span.end && end > span.start;
  });
}

/** When she next starts work after now, looking up to two weeks ahead. */
export function nextWorkStart(
  weekly: readonly DayHours[],
  overrides: readonly DayOverride[],
  now: Date,
  zone: string,
  zoneOn?: (day: string) => string,
): Date | null {
  const today = dayKeyIn(now, zone);
  for (let i = 0; i < 14; i++) {
    const day = addDays(today, i);
    const hours = hoursOn(day, weekly, overrides, zoneOn?.(day) ?? zone);
    if (hours && hours.start > now) return hours.start;
  }
  return null;
}

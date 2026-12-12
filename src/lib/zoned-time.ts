/**
 * Times in the provider's own time zone. The server runs in UTC, so anything the AI says about
 * "today" or "12pm" is worked out here, with Intl doing the conversion (no library).
 */
import { isAuState, type AuState } from "./service-list";

const STATE_ZONES: Record<AuState, string> = {
  WA: "Australia/Perth",
  NT: "Australia/Darwin",
  SA: "Australia/Adelaide",
  QLD: "Australia/Brisbane",
  NSW: "Australia/Sydney",
  ACT: "Australia/Sydney",
  VIC: "Australia/Melbourne",
  TAS: "Australia/Hobart",
};

export function validTimeZone(zone: string): boolean {
  if (!zone) return false;
  try {
    new Intl.DateTimeFormat("en-AU", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

export function stateTimeZone(state: AuState): string {
  return STATE_ZONES[state];
}

/**
 * Her usual time zone: the state she's based in (Weekly hours › Where you're based), else the
 * zone the app saved from her phone, else Sydney's. A tour's state changes it for those days.
 */
export function providerTimeZone(saved: string, homeState: string | null | undefined): string {
  if (isAuState(homeState)) return STATE_ZONES[homeState];
  if (validTimeZone(saved)) return saved;
  return "Australia/Sydney";
}

/** "Sydney time", "Perth time". */
export function zoneName(zone: string): string {
  const city = zone.split("/").pop() ?? zone;
  return `${city.replace(/_/g, " ")} time`;
}

export interface ZonedParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  /** 0 is Sunday. */
  weekday: number;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const formats = new Map<string, Intl.DateTimeFormat>();

function format(zone: string): Intl.DateTimeFormat {
  let f = formats.get(zone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone: zone,
      hourCycle: "h23",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      weekday: "short",
    });
    formats.set(zone, f);
  }
  return f;
}

/** The wall-clock date and time in a zone at a moment. */
export function zonedParts(at: Date, zone: string): ZonedParts {
  const p: Record<string, string> = {};
  for (const part of format(zone).formatToParts(at)) p[part.type] = part.value;
  return {
    year: Number(p["year"]),
    month: Number(p["month"]),
    day: Number(p["day"]),
    hour: Number(p["hour"]) % 24,
    minute: Number(p["minute"]),
    weekday: WEEKDAYS.indexOf(p["weekday"] ?? ""),
  };
}

function offsetMs(at: Date, zone: string): number {
  const p = zonedParts(at, zone);
  const wall = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
  return wall - Math.floor(at.getTime() / 60_000) * 60_000;
}

/** The moment the zone's clocks show this date and time. */
export function zonedTime(dayKey: string, hhmm: string, zone: string): Date {
  const [y = 0, m = 1, d = 1] = dayKey.split("-").map(Number);
  const [h = 0, min = 0] = hhmm.split(":").map(Number);
  const wall = Date.UTC(y, m - 1, d, h, min);
  // Twice, so a guess on the far side of a daylight-saving change is corrected.
  let t = wall - offsetMs(new Date(wall), zone);
  t = wall - offsetMs(new Date(t), zone);
  return new Date(t);
}

const pad = (n: number) => String(n).padStart(2, "0");

/** "2026-12-15" for the local date at a moment. */
export function dayKeyIn(at: Date, zone: string): string {
  const p = zonedParts(at, zone);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

export function addDays(dayKey: string, days: number): string {
  const [y = 0, m = 1, d = 1] = dayKey.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

/** 0 is Sunday. */
export function weekdayOf(dayKey: string): number {
  const [y = 0, m = 1, d = 1] = dayKey.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** "Mon 15 Dec". */
export function dayLabel(dayKey: string): string {
  const [, m = 1, d = 1] = dayKey.split("-").map(Number);
  return `${WEEKDAYS[weekdayOf(dayKey)]} ${d} ${MONTHS[m - 1]}`;
}

/** "12pm", "9:30am" in the zone. */
export function clockIn(at: Date, zone: string): string {
  const { hour, minute } = zonedParts(at, zone);
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${h12}${minute ? `:${pad(minute)}` : ""}${hour < 12 ? "am" : "pm"}`;
}

/** "14:30" in the zone. */
export function hhmmIn(at: Date, zone: string): string {
  const { hour, minute } = zonedParts(at, zone);
  return `${pad(hour)}:${pad(minute)}`;
}

/** The phone's time zone, when it's an Australian one (the AI only books in Australia). */
export function phoneTimeZone(): string | null {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return zone?.startsWith("Australia/") && validTimeZone(zone) ? zone : null;
  } catch {
    return null;
  }
}

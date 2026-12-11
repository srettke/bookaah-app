import { serviceWithExtras } from "./service-rules";

function clock(d: Date, withSuffix: boolean): string {
  const h = d.getHours();
  const m = d.getMinutes();
  const hour = h % 12 === 0 ? 12 : h % 12;
  const mins = m === 0 ? "" : `:${String(m).padStart(2, "0")}`;
  return `${hour}${mins}${withSuffix ? (h < 12 ? " am" : " pm") : ""}`;
}

export function timeLabel(d: Date): string {
  return clock(d, true);
}

/** "12–1 pm", or "11 am–1 pm" when the halves of the day differ. */
export function rangeLabel(start: Date, end: Date): string {
  const same = start.getHours() < 12 === end.getHours() < 12;
  return `${clock(start, !same)}–${clock(end, true)}`;
}

export function durationLabel(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h} hr` : `${h} hr ${m} min`;
}

/** A length as the price table writes it: "15 min", "1 hour", "1.5 hours", "2 hours". */
export function lengthName(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  if (minutes === 60) return "1 hour";
  if (minutes % 30 === 0) return `${minutes / 60} hours`;
  return durationLabel(minutes);
}

/** "$400", "$1,050" or "$12.50". */
export function money(cents: number): string {
  const dollars = cents / 100;
  return `$${dollars.toLocaleString(
    "en-AU",
    Number.isInteger(dollars) ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 },
  )}`;
}

export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function dayHeading(d: Date, now: Date = new Date()): string {
  const diff = Math.round(
    (new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() -
      new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) /
      86400000,
  );
  if (diff === 0) return "Today";
  if (diff === -1) return "Yesterday";
  if (diff === 1) return "Tomorrow";
  return d.toLocaleDateString("en-AU", { weekday: "short", day: "numeric", month: "short" });
}

export function shortDate(d: Date): string {
  return d.toLocaleDateString("en-AU", { day: "numeric", month: "short" });
}

/** "12–1 pm · Tom · Standard · 1 hr · Incall · $400", or "… · Standard + BBBJ · … · $500" with extras. */
export function bookingLine(
  b: {
    starts_at: string;
    ends_at: string;
    service_name: string;
    minutes: number;
    kind: string;
    price_cents: number;
    extras?: unknown;
  },
  clientName: string,
): string {
  return [
    rangeLabel(new Date(b.starts_at), new Date(b.ends_at)),
    clientName,
    serviceWithExtras(b.service_name, b.extras),
    durationLabel(b.minutes),
    b.kind === "outcall" ? "Outcall" : "Incall",
    money(b.price_cents),
  ].join(" · ");
}

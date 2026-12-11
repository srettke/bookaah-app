import type { TemplateKey } from "./app-types";
import { dayHeading, rangeLabel, timeLabel } from "./format";
import { formatPhone } from "./phone";

export type QuickText =
  "confirmation" | "reminder" | "arrival" | "late" | "ready" | "deposit" | "cancel";

function when(startsAt: string, now: Date): string {
  const start = new Date(startsAt);
  const day = dayHeading(start, now);
  const time = timeLabel(start).replace(" ", "");
  return day === "Today" || day === "Tomorrow"
    ? `${time} ${day.toLowerCase()}`
    : `${time} on ${day}`;
}

/** The set text for a booking: the provider's template when they wrote one, a plain default otherwise. Empty when only they can write it. */
export function quickText(
  kind: QuickText,
  templates: Record<TemplateKey, string>,
  startsAt: string,
  now: Date = new Date(),
): string {
  if (kind === "late") return "Sorry, I’m running about 10 minutes late.";
  if (kind === "ready") return "I’m ready for you.";
  if (kind === "cancel") return `Sorry, I need to cancel our booking at ${when(startsAt, now)}.`;
  const own = templates[kind].trim();
  if (own) return own;
  if (kind === "confirmation")
    return `Hi, just confirming ${when(startsAt, now)}. Reply YES to confirm.`;
  if (kind === "reminder")
    return `Hi, are we still on for ${when(startsAt, now)}? Reply YES to confirm.`;
  return "";
}

/** What the emergency contact is texted: the booking time, address and client number. */
export function safetyAlertText(a: {
  name: string;
  reason: "panic" | "missed";
  starts_at: string;
  ends_at: string;
  address: string;
  clientPhone: string;
}): string {
  const who = a.name.trim() || "Your contact";
  const start = new Date(a.starts_at);
  return [
    a.reason === "panic"
      ? `${who} pressed the panic button on Bookaah.`
      : `${who} has not checked in as safe on Bookaah.`,
    `Booking ${dayHeading(start).toLowerCase()} ${rangeLabel(start, new Date(a.ends_at))}`,
    a.address ? `at ${a.address}.` : "(no address saved).",
    a.clientPhone ? `Client ${formatPhone(a.clientPhone)}.` : "",
    "Call them. If you can’t reach them, call 000.",
  ]
    .filter(Boolean)
    .join(" ");
}

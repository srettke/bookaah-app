import { charsPerCredit } from "./credits";
import type { Colour } from "./traffic-light";

/** The compulsory ending on every bulk message. */
export function signOff(workingName: string): string {
  const name = workingName.trim();
  return `${name ? `${name}. ` : ""}Reply STOP to opt out`;
}

/** Exactly what clients receive: the text, the profile link if added, then the ending. */
export function bulkMessage(text: string, workingName: string, link = ""): string {
  return [text.trim(), link.trim(), signOff(workingName)].filter(Boolean).join(" ");
}

/**
 * Characters left in a bulk send: one text (160, or 70 with an emoji), or two when the profile
 * link is added, since links are long. Negative when too long.
 */
export function bulkRoom(text: string, workingName: string, link = ""): number {
  const full = bulkMessage(text, workingName, link);
  return charsPerCredit(full) * (link.trim() ? 2 : 1) - full.length;
}

/** Opted-out, blocked and spam numbers are always left out; red clients too unless the provider keeps them in. */
export function bulkAudience<
  T extends { phone: string; blocked: boolean; opted_out: boolean; is_spam: boolean },
>(clients: T[], colourOf: (phone: string) => Colour, leaveOutRed: boolean): T[] {
  return clients.filter(
    (c) =>
      !c.blocked && !c.opted_out && !c.is_spam && !(leaveOutRed && colourOf(c.phone) === "red"),
  );
}

export const BULK_STARTERS = [
  { label: "Working today", text: "Working today, text me to book." },
  { label: "Touring", text: "I’m touring soon. Text me for dates." },
  { label: "Last-minute spot", text: "Last-minute spot free today. Text me if you want it." },
] as const;

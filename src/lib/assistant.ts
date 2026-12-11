/**
 * The assistant's on/off switch (Home, Dec 2026). It can be set to switch itself at a set time:
 * back on after being off for a while, or off at a time chosen while it's on.
 */
import { dayHeading, timeLabel } from "./format";

export interface AssistantSetting {
  ai_on: boolean;
  ai_switch_at: string | null;
}

/** Whether the assistant is on right now: the switch, turned over once its set time has passed. */
export function assistantOn(p: AssistantSetting, now: Date): boolean {
  if (p.ai_switch_at && new Date(p.ai_switch_at).getTime() <= now.getTime()) return !p.ai_on;
  return p.ai_on;
}

/** When the assistant next switches by itself, if it will. */
export function nextSwitch(p: AssistantSetting, now: Date): Date | null {
  if (!p.ai_switch_at) return null;
  const at = new Date(p.ai_switch_at);
  return at.getTime() > now.getTime() ? at : null;
}

/** "4:30 pm today", "9 am tomorrow" or "Mon 15 Dec, 9 am". */
export function switchTimeLabel(at: Date, now: Date = new Date()): string {
  const day = dayHeading(at, now);
  return day === "Today" || day === "Tomorrow"
    ? `${timeLabel(at)} ${day.toLowerCase()}`
    : `${day}, ${timeLabel(at)}`;
}

/** The quick choices for how long to turn the assistant off. Null means until turned back on. */
export function offChoices(now: Date): { label: string; until: Date | null }[] {
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 9, 0, 0, 0);
  return [
    { label: "For 1 hour", until: new Date(now.getTime() + 60 * 60_000) },
    { label: "For 3 hours", until: new Date(now.getTime() + 3 * 60 * 60_000) },
    { label: "Until 9 am tomorrow", until: tomorrow },
    { label: "Until I turn it back on", until: null },
  ];
}

/** A datetime-local value ("2026-12-11T21:30") for a moment in local time. */
export function localInputValue(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

import { z } from "zod";

export const dayHoursSchema = z.object({
  day: z.number(),
  on: z.boolean(),
  start: z.string(),
  end: z.string(),
});
export type DayHours = z.infer<typeof dayHoursSchema>;

export const DAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

export function parseHours(v: unknown): DayHours[] {
  const r = z.array(dayHoursSchema).safeParse(v);
  const saved = r.success ? r.data : [];
  return [1, 2, 3, 4, 5, 6, 0].map(
    (day) => saved.find((d) => d.day === day) ?? { day, on: false, start: "10:00", end: "18:00" },
  );
}

export interface ToneStyle {
  length: "short" | "chatty";
  emojis: boolean;
  pet_names: boolean;
  formality: "casual" | "formal";
  notes: string;
}
export function parseTone(v: unknown): ToneStyle {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  return {
    length: o["length"] === "chatty" ? "chatty" : "short",
    emojis: o["emojis"] === true,
    pet_names: o["pet_names"] === true,
    formality: o["formality"] === "formal" ? "formal" : "casual",
    notes: typeof o["notes"] === "string" ? o["notes"] : "",
  };
}

export interface ToneExample {
  client: string;
  reply: string;
}
export function parseExamples(v: unknown): ToneExample[] {
  const r = z.array(z.object({ client: z.string(), reply: z.string() })).safeParse(v);
  return r.success ? r.data : [];
}

/** Phone numbers are stripped from pasted examples before saving. */
export function stripPhoneNumbers(text: string): string {
  return text.replace(/(\+?\d[\d\s().-]{7,}\d)/g, "[number removed]");
}

export const TEMPLATE_FIELDS = [
  {
    key: "not_working",
    label: "Not working",
    hint: "Sent when someone texts outside your working hours.",
  },
  {
    key: "arrival",
    label: "Client arrived reply",
    hint: "Sent when a client texts “I’m here”, or when you tap Arrival details on a booking.",
  },
  { key: "confirmation", label: "Confirmation text", hint: "Sent 1 hour before a booking." },
  { key: "reminder", label: "Reminder", hint: "Sent 30 minutes before if they haven’t confirmed." },
  { key: "deposit", label: "Deposit request", hint: "Your PayID details and amount." },
] as const;
export type TemplateKey = (typeof TEMPLATE_FIELDS)[number]["key"];
export function parseTemplates(v: unknown): Record<TemplateKey, string> {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const out = {} as Record<TemplateKey, string>;
  for (const f of TEMPLATE_FIELDS) {
    const val = o[f.key];
    out[f.key] = typeof val === "string" ? val : "";
  }
  return out;
}

export const NOTIFICATION_FIELDS = [
  { key: "new_text", label: "New text from a client" },
  { key: "approval", label: "Booking request needing your OK" },
  { key: "new_booking", label: "New booking made" },
  { key: "confirmed", label: "Client confirmed their booking" },
  { key: "cancelled", label: "Booking cancelled or not confirmed" },
  { key: "rate", label: "Rate and “did they show?” prompts" },
  { key: "credits", label: "Credit warnings" },
  { key: "safe", label: "I’m Safe prompts" },
  { key: "ai_question", label: "Client asked if they’re talking to an AI" },
] as const;
export type NotificationKey = (typeof NOTIFICATION_FIELDS)[number]["key"];
/** Every notification is on until switched off. */
export function parseNotifications(v: unknown): Record<NotificationKey, boolean> {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const out = {} as Record<NotificationKey, boolean>;
  for (const f of NOTIFICATION_FIELDS) out[f.key] = o[f.key] !== false;
  return out;
}

export interface GroupFilters {
  who: "all" | "seen" | "regulars" | "not_seen";
  where: string;
  colour: "any" | "green" | "orange" | "red" | "grey";
}
export const NO_FILTERS: GroupFilters = { who: "all", where: "", colour: "any" };
export function parseFilters(v: unknown): GroupFilters {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const who = o["who"];
  const colour = o["colour"];
  return {
    who: who === "seen" || who === "regulars" || who === "not_seen" ? who : "all",
    where: typeof o["where"] === "string" ? o["where"] : "",
    colour:
      colour === "green" || colour === "orange" || colour === "red" || colour === "grey"
        ? colour
        : "any",
  };
}

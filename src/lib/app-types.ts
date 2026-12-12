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
    label: "Arrival details (where to go)",
    hint: "Your exact address and how to get in. Sent once a client confirms their booking, when they text “I’m here”, or when you tap Arrival details on a booking.",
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

/** A template she named and wrote herself, kept in profiles.templates under "custom". */
export interface CustomTemplate {
  id: string;
  name: string;
  text: string;
}
export const MAX_CUSTOM_TEMPLATES = 30;
export function parseCustomTemplates(v: unknown): CustomTemplate[] {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const list = Array.isArray(o["custom"]) ? (o["custom"] as unknown[]) : [];
  const out: CustomTemplate[] = [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const t = item as Record<string, unknown>;
    const name = typeof t["name"] === "string" ? t["name"].slice(0, 40) : "";
    const text = typeof t["text"] === "string" ? t["text"].slice(0, 480) : "";
    const id = typeof t["id"] === "string" && t["id"] ? t["id"] : `t${out.length + 1}`;
    if (name.trim() || text.trim()) out.push({ id, name, text });
    if (out.length >= MAX_CUSTOM_TEMPLATES) break;
  }
  return out;
}

/** Every template with words in it, by name: the set ones, then her own. */
export function allTemplates(v: unknown): { id: string; name: string; text: string }[] {
  const set = parseTemplates(v);
  return [
    ...TEMPLATE_FIELDS.filter((f) => set[f.key].trim()).map((f) => ({
      id: f.key,
      name: f.label,
      text: set[f.key],
    })),
    ...parseCustomTemplates(v)
      .filter((t) => t.text.trim())
      .map((t) => ({ ...t, name: t.name.trim() || "Untitled" })),
  ];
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
/**
 * Notifications switched off altogether (owner's request, 12 Dec 2026), e.g. while her assistant
 * works and she isn't: no pushes and no number on the app icon. Texts to her mobile still go.
 * Kept as `paused` in the same `notifications` JSON.
 */
export function notificationsPaused(v: unknown): boolean {
  return !!v && typeof v === "object" && (v as Record<string, unknown>)["paused"] === true;
}

/** The `notifications` JSON with some settings changed, keeping everything else in it. */
export function withNotifications(
  v: unknown,
  patch: Partial<Record<NotificationKey | "paused", boolean>>,
): Record<string, boolean> {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const kept = Object.fromEntries(
    Object.entries(o).filter((e): e is [string, boolean] => typeof e[1] === "boolean"),
  );
  return { ...kept, ...parseNotifications(v), ...patch };
}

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

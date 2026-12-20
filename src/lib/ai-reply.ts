/**
 * The AI assistant's replies to clients (scope 5 and 6), written by Grok. This file holds what
 * Grok is told, the one answer it gives (the reply and what should happen next), and the checks
 * that answer must pass before anything is sent or booked. Grok never books on its own say-so:
 * a booking is made only if the service, length, price and time all check out here, using the
 * same rules as the screens (service-rules, availability).
 */
import { z } from "zod";

import type { TemplateKey, ToneExample, ToneStyle } from "./app-types";
import { clashes, fitsFreeTime, type Busy, type FreeDay } from "./availability";
import { creditsFor } from "./credits";
import { whenLabel } from "./booking-jobs";
import { depositAskText, depositFor, type DepositRule } from "./deposits";
import { durationLabel, money } from "./format";
import { normaliseAuMobile } from "./phone";
import { isCodeText } from "./replies";
import { lengthPrice, type Kind } from "./service-rules";
import type { Colour } from "./traffic-light";
import { addDays, clockIn, dayKeyIn, dayLabel, zonedTime, zoneName } from "./zoned-time";

const MIN = 60_000;

export interface AiLength {
  minutes: number;
  incall_price_cents: number | null;
  outcall_price_cents: number | null;
}

export interface AiService {
  id: string;
  name: string;
  description: string;
  incall: boolean;
  outcall: boolean;
  lengths: AiLength[];
  /** What the service includes, by name. */
  included: string[];
  /** What clients can add to this service, by name, each at its price for this service. */
  extras: { label: string; price_cents: number }[];
}

export interface AiMessage {
  from: "client" | "me";
  body: string;
  /** When it was sent (ISO), if known. */
  at?: string;
}

export interface AiClientBooking {
  id: string;
  starts_at: string;
  ends_at: string;
  service_name: string;
  kind: string;
  status: string;
}

/** Everything the AI knows when it answers one conversation. */
export interface AiContext {
  now: Date;
  zone: string;
  workingName: string;
  assistantName: string;
  tone: ToneStyle;
  examples: ToneExample[];
  /** Her feedback on earlier replies (newest first): her words, or replies she approved. */
  learned?: ToneExample[];
  /** Her style note, written from her feedback and editable by her. */
  styleNote?: string;
  personalLink: string;
  templates: Record<TemplateKey, string>;
  services: AiService[];
  fees: { name: string; price_cents: number; charge: string }[];
  sees: string[];
  wontSee: string;
  freeDays: FreeDay[];
  /** Where she is on a day, in her words for the AI ("In the city at my apartment"). */
  whereabouts: { day: string; text: string }[];
  busy: Busy[];
  bufferMinutes: number;
  /** When today's hours end, if she's working right now. */
  workingUntil: Date | null;
  /** When she next starts, if she isn't working now. */
  nextStart: Date | null;
  client: { nickname: string; colour: Colour; address: string; bookings: AiClientBooking[] };
  conversation: AiMessage[];
  /** Already booked, and the AI stopped after booking: it only handles their booking now. */
  bookedOnly?: boolean;
  /** Her deposit rules and PayID (Settings › Deposits). */
  deposit?: { rules: DepositRule[]; payid: string; payidName: string };
}

/** Set replies from the scope, used word for word. */
export const HAND_OVER_TEXT = "I’ll get back to you shortly.";
export const CONFIRM_SHORTLY_TEXT = "I’ll confirm shortly.";
export const LET_YOU_KNOW_TEXT = "I’ll let you know shortly.";

const me = (ctx: Pick<AiContext, "workingName">) => ctx.workingName.trim() || "the provider";

/** The time zone she works in on a day: from her free times (tours included), else her usual one. */
export function zoneOf(ctx: Pick<AiContext, "freeDays" | "zone">, day: string): string {
  return ctx.freeDays.find((d) => d.day === day)?.zone ?? ctx.zone;
}

/** A moment as the clock shows it where she is that day. */
const clockThere = (ctx: AiContext, at: Date) => clockIn(at, zoneOf(ctx, dayKeyIn(at, ctx.zone)));

/** "S1", "S2"…: short names for services, so Grok can't mistype an id. */
const serviceRef = (i: number) => `S${i + 1}`;

function priceLine(length: AiLength, service: AiService): string {
  const parts: string[] = [];
  if (service.incall && length.incall_price_cents !== null)
    parts.push(`${money(length.incall_price_cents)} incall`);
  if (service.outcall && length.outcall_price_cents !== null)
    parts.push(`${money(length.outcall_price_cents)} outcall`);
  return `${durationLabel(length.minutes)}: ${parts.join(", ") || "no price set"}`;
}

function serviceLines(ctx: AiContext): string[] {
  if (ctx.services.length === 0) return ["- No services set up yet: don't quote prices."];
  return ctx.services.map((s, i) => {
    const where = [s.incall && "incall", s.outcall && "outcall"].filter(Boolean).join(" and ");
    const lengths = [...s.lengths].sort((a, b) => a.minutes - b.minutes);
    return [
      `- ${serviceRef(i)} "${s.name}" (${where || "not bookable"}).`,
      lengths.length ? `Prices: ${lengths.map((l) => priceLine(l, s)).join("; ")}.` : "No prices.",
      s.included.length ? `Includes: ${s.included.join(", ")}.` : "",
      s.extras.length
        ? `Extras: ${s.extras.map((x) => `${x.label} +${money(x.price_cents)}`).join(", ")}.`
        : "",
      s.description.trim() ? `About: ${s.description.trim()}` : "",
    ]
      .filter(Boolean)
      .join(" ");
  });
}

function toneLines(ctx: AiContext): string[] {
  const t = ctx.tone;
  const lines = [
    t.length === "chatty"
      ? "Friendly and a little chatty, but still brief."
      : "Short: one or two short sentences.",
    t.formality === "formal" ? "Polite and a bit formal." : "Casual and warm.",
    t.emojis
      ? "An emoji now and then is fine, but not in every text (an emoji makes a text cost more)."
      : "No emojis.",
    t.pet_names ? "Pet names like babe or hun are fine." : "No pet names.",
  ];
  if (t.notes.trim()) lines.push(`Also: ${t.notes.trim()}`);
  return lines.map((l) => `- ${l}`);
}

function freeTimeLines(ctx: AiContext): string[] {
  const today = dayKeyIn(ctx.now, ctx.zone);
  return ctx.freeDays.map((d) => {
    const when = d.day === today ? " (today)" : d.day === addDays(today, 1) ? " (tomorrow)" : "";
    const where = ctx.whereabouts.find((w) => w.day === d.day)?.text.trim();
    const times = !d.hours
      ? "not working"
      : d.free.length === 0
        ? "fully booked"
        : d.free.map((s) => `${clockIn(s.start, d.zone)}–${clockIn(s.end, d.zone)}`).join(", ");
    const zone = d.zone !== ctx.zone ? ` (${zoneName(d.zone)})` : "";
    return `- ${d.label}${when}${zone}: ${times}${where ? ` · where: ${where}` : ""}`;
  });
}

/** The client's bookings still to come, as numbered for Grok (B1, B2…). */
function upcomingOf(ctx: Pick<AiContext, "client" | "now">): AiClientBooking[] {
  return ctx.client.bookings.filter(
    (b) => b.status !== "cancelled" && new Date(b.ends_at) > ctx.now,
  );
}

function clientLines(ctx: AiContext): string[] {
  const c = ctx.client;
  const lines = [`- Name: ${c.nickname.trim() || "not known"}.`];
  if (c.address.trim()) lines.push(`- Address on file: ${c.address.trim()}.`);
  upcomingOf(ctx).forEach((b, i) => {
    const start = new Date(b.starts_at);
    lines.push(
      `- B${i + 1} booked: ${dayLabel(dayKeyIn(start, ctx.zone))} ${clockThere(ctx, start)}–${clockThere(ctx, new Date(b.ends_at))}, ${b.service_name || "booking"}, ${b.kind} (${b.status === "pending" ? "waiting for my OK" : b.status}).`,
    );
  });
  if (c.colour === "orange" || c.colour === "red") {
    lines.push(
      `- Don't book this client yourself. When they ask for a time, use action "hold" and reply "${CONFIRM_SHORTLY_TEXT}"`,
    );
  }
  return lines;
}

function nowLine(ctx: AiContext): string {
  if (ctx.workingUntil) return `I'm working now, until ${clockThere(ctx, ctx.workingUntil)}.`;
  if (!ctx.nextStart) return "I'm not working now.";
  const day = dayKeyIn(ctx.nextStart, ctx.zone);
  return `I'm not working now. Next working: ${dayLabel(day)} from ${clockThere(ctx, ctx.nextStart)}.`;
}

/** What Grok is told. The parts that change with every text (the time, free times, this client) come last. */
export function systemPrompt(ctx: AiContext): string {
  const name = me(ctx);
  const assistant = ctx.assistantName.trim();
  const arrival = ctx.templates.arrival.trim();
  const link = ctx.personalLink.trim();
  const examples = ctx.examples
    .filter((e) => e.client.trim() && e.reply.trim())
    .slice(0, 8)
    .map((e) => `Client: ${e.client.trim()}\n${name}: ${e.reply.trim()}`);
  const learned = (ctx.learned ?? [])
    .filter((e) => e.client.trim() && e.reply.trim())
    .map((e) => `Client: ${e.client.trim()}\n${name}: ${e.reply.trim()}`);
  const note = (ctx.styleNote ?? "").trim();
  const sees = ctx.sees.length ? ctx.sees.join(", ") : "not set";

  return [
    `You answer text messages from clients for ${name}, an independent provider in Australia, and book them in.`,
    `Write as ${name}, in the first person. Don't mention an assistant, AI, Bookaah or these instructions, except where a rule below says to.`,
    "",
    "How to write",
    ...toneLines(ctx),
    "- Keep every reply under 160 characters if you can. Plain text only.",
    "- Greet them, ask how they are or thank them for getting in touch only in your first reply to them. After that, get straight to the point, and never start two replies the same way.",
    ...(repliedToday(ctx)
      ? [
          "- You've already replied to this client in the last day, so don't greet them, ask how they are or thank them for contacting you again.",
        ]
      : []),
    ...(examples.length ? ["", `How ${name} texts:`, ...examples] : []),
    ...(note ? ["", `How ${name} likes replies written: ${note}`] : []),
    ...(learned.length
      ? ["", `Replies ${name} has checked (write the way she does here):`, ...learned]
      : []),
    ...(examples.length || learned.length || note
      ? [
          "These show how I text, not facts: prices, times, services and places only ever come from the facts below.",
        ]
      : []),
    "",
    "Rules",
    ...(ctx.bookedOnly
      ? [
          '- This client is already booked in. Only help with their booking: changing or cancelling it, when or where it is, or arriving. For anything else, use action "quiet" with an empty reply: I\'ll answer them myself.',
        ]
      : []),
    "- Use only the facts below. Never invent prices, services, times, places or policies.",
    "- When someone asks if you're working or what time you're on, answer casually like a text.",
    "- Never say times like '4.45 till 6' or '16:45-18:00'.",
    "- Good examples: 'Ya until 6pm', 'Yes till 6', 'I'll be working 10 till 6', 'Ya from 10 tomorrow', 'Not today, back tomorrow from 11'.",
    "- If you're working right now, just say yes and until what time (e.g. 'Ya until 6pm').",
    "- If you haven't started yet, say when you start (e.g. 'Ya I'll be on from 10').",
    "- Offer and book only times inside the free times listed. A booking must fit inside one free time from start to finish.",
    '- Book only once the client has agreed to a day, a start time, a length and a service (and an address, for an outcall). Then use action "book" with the details, and confirm it in the reply, like "Ok, all locked in for 12pm for an hour."',
    `- If they want a time on a later day that's outside the free times, reply "${LET_YOU_KNOW_TEXT}" and use action "hold" with the details.`,
    "- For an outcall, ask for the address before booking.",
    '- If they want to change or cancel a booking they already have (B1… under This client), use action "change" with booking_ref, date and start for the new time (inside the free times), or action "cancel" with booking_ref. Say it\'s done in your reply.',
    "- If they agree to extras, put them in the booking by name, exactly as in that service's Extras. Each service has its own extras and prices; an extra not listed for the service they chose isn't offered with it. The price is the service's price plus those extras.",
    `- If they want to see me now while I'm not working, reply "${notWorkingText(ctx.templates.not_working, ctx.nextStart, ctx.now, ctx.nextStart ? zoneOf(ctx, dayKeyIn(ctx.nextStart, ctx.zone)) : ctx.zone)}" You can still book them in for a later free time.`,
    "- Every time is local time where I am that day. A day in another time zone says which.",
    `- If they ask where you are, use the "where" for that day. If there isn't one, say you'll let them know.`,
    link
      ? `- If they want more information or photos, send this link: ${link}`
      : "- If they want more information or photos, say you'll get back to them.",
    arrival
      ? `- If they say they're here or outside, close to the start of their booking, reply: ${arrival}`
      : "- If they say they're here or outside, close to the start of their booking, tell them you'll be right with them.",
    `- If they ask whether this is an agency or a booker, reply "Yes, I'm ${name}'s booking assistant${assistant ? ` ${assistant}` : ""}".`,
    `- If they sincerely ask whether they're talking to a bot, an AI or a real person, never deny it. Reply "I'm ${name}'s AI assistant, I handle her bookings. Want me to get her to message you directly?" and use action "ai_question".`,
    '- Spam, scams, wrong numbers and junk: use action "spam" with an empty reply.',
    `- Anything unclear, unusual, rude or not covered here: reply "${HAND_OVER_TEXT}" and use action "hand_over".`,
    "- Never ask for card or bank details.",
    "",
    `${name}'s services (prices in AUD)`,
    ...serviceLines(ctx),
    ...(ctx.fees.length
      ? [
          `Fees: ${ctx.fees.map((f) => `${f.name} ${money(f.price_cents)}${f.charge === "per_15_min" ? " per 15 min" : " per booking"}`).join(", ")}.`,
        ]
      : []),
    `Sees: ${sees}.${ctx.wontSee ? ` Won't see: ${ctx.wontSee}.` : ""}`,
    "",
    `Now: ${dayLabel(dayKeyIn(ctx.now, ctx.zone))}, ${clockThere(ctx, ctx.now)} (${zoneName(zoneOf(ctx, dayKeyIn(ctx.now, ctx.zone)))}). ${nowLine(ctx)}`,
    "",
    "Free times",
    ...freeTimeLines(ctx),
    "",
    "This client",
    ...clientLines(ctx),
  ].join("\n");
}

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

/** The conversation as Grok reads it: the client's texts, and the replies already sent. */
export function chatMessages(ctx: AiContext): ChatMessage[] {
  const out: ChatMessage[] = [{ role: "system", content: systemPrompt(ctx) }];
  for (const m of ctx.conversation) {
    const role = m.from === "client" ? "user" : "assistant";
    const body = m.body.trim();
    if (!body) continue;
    const last = out[out.length - 1];
    if (last && last.role === role) last.content += `\n${body}`;
    else out.push({ role, content: body });
  }
  return out;
}

/** The one tool Grok answers with. */
export const RESPOND_TOOL = {
  type: "function",
  function: {
    name: "respond",
    description: "Send your reply to the client and say what should happen next.",
    parameters: {
      type: "object",
      properties: {
        reply: {
          type: "string",
          description: "The text to send to the client. Empty only for spam.",
        },
        action: {
          type: "string",
          enum: [
            "reply",
            "book",
            "hold",
            "change",
            "cancel",
            "quiet",
            "hand_over",
            "ai_question",
            "spam",
          ],
          description:
            "reply: just answer. book: the client agreed a booking inside the free times. hold: a booking that needs my OK first. change: move their existing booking. cancel: cancel their existing booking. quiet: say nothing, I'll answer. hand_over: I need to take over. ai_question: they asked if this is an AI. spam: junk, don't reply.",
        },
        booking_ref: {
          type: "string",
          description: "For change and cancel: their booking, e.g. B1",
        },
        booking: {
          type: "object",
          description: "Only for book and hold.",
          properties: {
            date: { type: "string", description: "YYYY-MM-DD, local date" },
            start: { type: "string", description: "HH:MM, 24-hour, local time" },
            minutes: {
              type: "integer",
              description: "Length in minutes, one of the service's lengths",
            },
            service: { type: "string", description: "The service's short name, e.g. S1" },
            kind: { type: "string", enum: ["incall", "outcall"] },
            address: { type: "string", description: "For an outcall: where to go" },
            extras: {
              type: "array",
              items: { type: "string" },
              description:
                "Extras the client agreed to, by name exactly as in that service's Extras",
            },
          },
          required: ["date", "start", "minutes", "service", "kind"],
        },
      },
      required: ["reply", "action"],
    },
  },
} as const;

const ACTIONS = [
  "reply",
  "book",
  "hold",
  "change",
  "cancel",
  "quiet",
  "hand_over",
  "ai_question",
  "spam",
] as const;
export type AiAction = (typeof ACTIONS)[number];

const decisionSchema = z.object({
  reply: z.string().catch(""),
  action: z.enum(ACTIONS).catch("hand_over"),
  booking_ref: z.string().optional().catch(undefined),
  booking: z
    .object({
      date: z.string().catch(""),
      start: z.string().catch(""),
      minutes: z.coerce.number().catch(0),
      service: z.string().catch(""),
      kind: z.enum(["incall", "outcall"]).catch("incall"),
      address: z.string().catch(""),
      extras: z.array(z.string()).catch([]),
    })
    .partial()
    .nullish()
    .catch(null),
});
export type Decision = z.infer<typeof decisionSchema>;

/** Grok's answer, from the tool call's arguments (an object, or the JSON text of one). */
export function parseDecision(raw: unknown): Decision | null {
  let value = raw;
  if (typeof raw === "string") {
    try {
      value = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  const parsed = decisionSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

/** The reply as it will be texted: one line of plain text, no quote marks around it, at most two texts long. */
export function cleanReply(text: string): string {
  let t = text.replace(/\s+/g, " ").trim();
  t = t.replace(/^["“”']+|["“”']+$/g, "").trim();
  if (t.length <= 300) return t;
  const cut = t.slice(0, 300);
  const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("? "), cut.lastIndexOf("! "));
  return (end > 100 ? cut.slice(0, end + 1) : cut).trim();
}

/** Adds the working name when the signature is on, as for texts she types. */
export function signed(text: string, workingName: string, signatureOn: boolean): string {
  const body = text.trim();
  if (!body || !signatureOn || !workingName.trim()) return body;
  return `${body} ${workingName.trim()}`;
}

export interface NewBooking {
  starts_at: string;
  ends_at: string;
  minutes: number;
  kind: Kind;
  service_id: string;
  service_name: string;
  price_cents: number;
  address: string;
  extras: { name: string; price_cents: number }[];
  /** A deposit her rules ask for, in cents: the booking waits for it. */
  deposit_cents?: number;
}

export type BookingCheck =
  | { ok: true; booking: NewBooking; free: boolean }
  | {
      ok: false;
      reason:
        | "details"
        | "service"
        | "kind"
        | "length"
        | "price"
        | "past"
        | "address"
        | "taken"
        | "extras";
    };

/** Checks a booking Grok proposed against her services, prices and calendar. */
export function checkBooking(b: Decision["booking"], ctx: AiContext): BookingCheck {
  if (!b?.date || !b.start || !b.minutes || !b.service || !b.kind) {
    return { ok: false, reason: "details" };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(b.date) || !/^\d{1,2}:\d{2}$/.test(b.start)) {
    return { ok: false, reason: "details" };
  }
  const index = Number(b.service.trim().replace(/^S/i, "")) - 1;
  const service = ctx.services[index];
  if (!service) return { ok: false, reason: "service" };
  if ((b.kind === "incall" && !service.incall) || (b.kind === "outcall" && !service.outcall)) {
    return { ok: false, reason: "kind" };
  }
  const length = service.lengths.find((l) => l.minutes === b.minutes);
  if (!length) return { ok: false, reason: "length" };
  const price = lengthPrice(length, b.kind);
  if (price === null) return { ok: false, reason: "price" };
  const start = zonedTime(b.date, b.start, zoneOf(ctx, b.date));
  if (Number.isNaN(start.getTime())) return { ok: false, reason: "details" };
  if (start.getTime() < ctx.now.getTime() + 15 * MIN) return { ok: false, reason: "past" };
  const address = (b.address ?? "").trim() || ctx.client.address.trim();
  if (b.kind === "outcall" && !address) return { ok: false, reason: "address" };
  const end = new Date(start.getTime() + b.minutes * MIN);
  if (clashes(start, end, ctx.busy, ctx.bufferMinutes)) return { ok: false, reason: "taken" };
  const extras = chosenExtras(b.extras ?? [], service);
  if (!extras) return { ok: false, reason: "extras" };
  return {
    ok: true,
    free: fitsFreeTime(start, end, ctx.freeDays),
    booking: {
      starts_at: start.toISOString(),
      ends_at: end.toISOString(),
      minutes: b.minutes,
      kind: b.kind,
      service_id: service.id,
      service_name: service.name,
      price_cents: price + extras.reduce((sum, x) => sum + x.price_cents, 0),
      address: b.kind === "outcall" ? address : "",
      extras,
    },
  };
}

const plain = (t: string) =>
  t
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/**
 * The extras Grok booked, priced from that service's Extras. An extra the service already
 * includes costs nothing more. Null when one isn't offered with the service: the price can't be
 * known.
 */
export function chosenExtras(
  names: readonly string[],
  service: Pick<AiService, "included" | "extras">,
): { name: string; price_cents: number }[] | null {
  const out: { name: string; price_cents: number }[] = [];
  for (const raw of names) {
    const want = plain(raw);
    if (!want) continue;
    if (service.included.some((i) => plain(i) === want)) continue;
    const extra = service.extras.find((x) => plain(x.label) === want);
    if (!extra) return null;
    if (!out.some((o) => o.name === extra.label)) {
      out.push({ name: extra.label, price_cents: extra.price_cents });
    }
  }
  return out;
}

/** Who is told what, once a reply goes. Each matches a notification setting. */
export type AiAlert = "new_booking" | "approval" | "ai_question" | "hand_over";
/** Why a booking is held for her OK. */
export type HeldBecause = "orange" | "red" | "hours" | "asked";

export type ReplyPlan =
  | { kind: "spam" }
  /** Say nothing: she answers this one herself. */
  | { kind: "quiet" }
  | {
      kind: "send";
      text: string;
      booking: (NewBooking & { status: "booked" | "pending" }) | null;
      alert: AiAlert | null;
      /** Hand the conversation back to her: the AI stops replying to this client. */
      stopAi: boolean;
      /** Why a booking waits for her OK, so her text can say (owner's request). */
      heldBecause?: HeldBecause;
      /** Their existing booking moved to a new time. */
      move?: { bookingId: string; fromStart: string; starts_at: string; ends_at: string };
      /** Their existing booking cancelled. */
      cancel?: { bookingId: string; starts_at: string };
    };

const handOver = (): ReplyPlan => ({
  kind: "send",
  text: HAND_OVER_TEXT,
  booking: null,
  alert: "hand_over",
  stopAi: true,
});

/**
 * What actually happens with Grok's answer. A booking that doesn't check out is never confirmed
 * to the client: the AI says it'll get back to them and hands over. Orange and red clients, and
 * times outside her hours, are held for her OK (scope 8.5).
 */
export function planReply(
  d: Decision,
  ctx: AiContext,
  opts: { stopsAfterBooking: boolean },
): ReplyPlan {
  if (d.action === "spam") return { kind: "spam" };
  if (d.action === "quiet") return { kind: "quiet" };
  const text = withoutRepeatedOpening(cleanReply(d.reply), ctx);

  if (d.action === "change" || d.action === "cancel") {
    const index = Number((d.booking_ref ?? "").trim().replace(/^B/i, "")) - 1;
    const existing = upcomingOf(ctx)[index];
    if (!existing) return handOver();
    if (d.action === "cancel") {
      return {
        kind: "send",
        text: text || "No worries, I've cancelled it.",
        booking: null,
        alert: null,
        stopAi: false,
        cancel: { bookingId: existing.id, starts_at: existing.starts_at },
      };
    }
    const moved = checkMove(existing, d.booking, ctx);
    if (!moved) return handOver();
    return {
      kind: "send",
      text: text || "All changed, see you then.",
      booking: null,
      alert: null,
      stopAi: false,
      move: { bookingId: existing.id, fromStart: existing.starts_at, ...moved },
    };
  }

  if (d.action === "hand_over") {
    return {
      kind: "send",
      text: text || HAND_OVER_TEXT,
      booking: null,
      alert: "hand_over",
      stopAi: true,
    };
  }
  if (d.action === "ai_question") {
    const line = `I’m ${me(ctx)}’s AI assistant, I handle her bookings. Want me to get her to message you directly?`;
    return { kind: "send", text: text || line, booking: null, alert: "ai_question", stopAi: false };
  }
  if (d.action === "reply") {
    return text ? { kind: "send", text, booking: null, alert: null, stopAi: false } : handOver();
  }

  // book or hold
  const check = checkBooking(d.booking, ctx);
  if (!check.ok) return handOver();
  const risky = ctx.client.colour === "orange" || ctx.client.colour === "red";
  // Her deposit rules: the client is texted her PayID and it waits for her OK once they've paid.
  const deposit =
    ctx.deposit && ctx.deposit.payid.trim()
      ? depositFor(ctx.deposit.rules, {
          price_cents: check.booking.price_cents,
          kind: check.booking.kind,
          colour: ctx.client.colour,
        })
      : null;
  if (deposit && ctx.deposit && (d.action === "book" || risky)) {
    const start = new Date(check.booking.starts_at);
    return {
      kind: "send",
      text: depositAskText({
        amountCents: deposit,
        payid: ctx.deposit.payid,
        payidName: ctx.deposit.payidName,
        when: whenLabel(start, ctx.now, zoneOf(ctx, dayKeyIn(start, ctx.zone))),
      }),
      booking: { ...check.booking, status: "pending", deposit_cents: deposit },
      alert: "approval",
      stopAi: false,
    };
  }
  if (d.action === "book" && check.free && !risky) {
    return {
      kind: "send",
      text: text || "Ok, all locked in.",
      booking: { ...check.booking, status: "booked" },
      alert: "new_booking",
      stopAi: opts.stopsAfterBooking,
    };
  }
  return {
    kind: "send",
    text: risky ? CONFIRM_SHORTLY_TEXT : d.action === "hold" && text ? text : LET_YOU_KNOW_TEXT,
    booking: { ...check.booking, status: "pending" },
    alert: "approval",
    stopAi: false,
    heldBecause:
      ctx.client.colour === "orange" || ctx.client.colour === "red"
        ? ctx.client.colour
        : !check.free
          ? "hours"
          : "asked",
  };
}

/**
 * A new time for a booking they already have: same length, inside her hours, not in the past and
 * not clashing with anything but the booking itself. Null when it doesn't fit.
 */
export function checkMove(
  existing: Pick<AiClientBooking, "starts_at" | "ends_at">,
  b: Decision["booking"],
  ctx: AiContext,
): { starts_at: string; ends_at: string } | null {
  if (!b?.date || !b.start) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(b.date) || !/^\d{1,2}:\d{2}$/.test(b.start)) return null;
  const start = zonedTime(b.date, b.start, zoneOf(ctx, b.date));
  if (Number.isNaN(start.getTime())) return null;
  if (start.getTime() < ctx.now.getTime() + 15 * MIN) return null;
  const length = new Date(existing.ends_at).getTime() - new Date(existing.starts_at).getTime();
  const end = new Date(start.getTime() + length);
  const others = ctx.busy.filter(
    (x) => !(x.starts_at === existing.starts_at && x.ends_at === existing.ends_at),
  );
  if (clashes(start, end, others, ctx.bufferMinutes)) return null;
  const inHours = ctx.freeDays.some((d) => d.hours && start >= d.hours.start && end <= d.hours.end);
  if (!inHours) return null;
  return { starts_at: start.toISOString(), ends_at: end.toISOString() };
}

/** What she's texted when a client changes or cancels their booking with the AI. */
export function clientChangedText(
  who: string,
  kind: "moved" | "cancelled",
  from: Date,
  to: Date | null,
  zone: string,
): string {
  const when = (d: Date) => `${dayLabel(dayKeyIn(d, zone))} ${clockIn(d, zone)}`;
  return kind === "cancelled"
    ? `${who} cancelled their booking ${when(from)}. That time is free again.`
    : `${who} moved their booking from ${when(from)} to ${when(to ?? from)}. It's in your calendar.`;
}

/** Her not-working text, and when she's next working (scope 5). */
export function notWorkingText(
  template: string,
  next: Date | null,
  now: Date,
  zone: string,
): string {
  const base = template.trim() || "Sorry, I’m not working right now.";
  if (!next) return base;
  const day = dayKeyIn(next, zone);
  const today = dayKeyIn(now, zone);
  const when =
    day === today ? "today" : day === addDays(today, 1) ? "tomorrow" : `on ${dayLabel(day)}`;
  return `${base} I’m next working ${when} from ${clockIn(next, zone)}.`;
}

export interface AiMessageRow {
  direction: string;
  sender: string;
  body: string;
  created_at: string;
}

export type SkipReason =
  | "automated"
  | "assistant_off"
  | "chat_off"
  | "blocked"
  | "spam"
  | "answered"
  | "she_is_texting"
  | "loop"
  | "stale";

/**
 * Why the AI shouldn't answer this conversation now, or null when it should. It stays quiet once
 * someone has already answered, while she's texting the client herself, and when a bot keeps
 * sending the same text.
 */
export function skipReason(o: {
  assistantOn: boolean;
  client: { ai_on: boolean; blocked: boolean; is_spam: boolean };
  /** Only Australian mobiles are clients: names and short codes send codes and alerts. */
  clientPhone: string;
  /** Oldest first. */
  messages: readonly AiMessageRow[];
  now: Date;
}): SkipReason | null {
  if (!o.assistantOn) return "assistant_off";
  if (!o.client.ai_on) return "chat_off";
  if (o.client.blocked) return "blocked";
  if (o.client.is_spam) return "spam";
  const last = o.messages[o.messages.length - 1];
  if (!last || last.direction !== "in" || last.sender !== "client") return "answered";
  if (!normaliseAuMobile(o.clientPhone) || isCodeText(last.body)) return "automated";
  const t = o.now.getTime();
  if (t - new Date(last.created_at).getTime() > 3 * 60 * MIN) return "stale";
  const since = (m: AiMessageRow, minutes: number) =>
    t - new Date(m.created_at).getTime() <= minutes * MIN;
  if (o.messages.some((m) => m.sender === "user" && since(m, 30))) return "she_is_texting";
  if (isLooping(o.messages)) return "loop";
  return null;
}

/**
 * Two bots texting each other: the last 4 texts in are the same words. There's no cap on
 * replies otherwise (owner's decision, 12 Dec 2026).
 */
export function isLooping(messages: readonly { direction: string; body: string }[]): boolean {
  const ins = messages.filter((m) => m.direction === "in").slice(-4);
  if (ins.length < 4) return false;
  const words = (t: string) => t.toLowerCase().replace(/\s+/g, " ").trim();
  return ins.every((m) => words(m.body) === words(ins[0]?.body ?? ""));
}

/** The conversation for Grok, from saved messages (oldest first). */
export function conversationFrom(rows: readonly AiMessageRow[]): AiMessage[] {
  return rows
    .filter((r) => r.body.trim())
    .map((r) => ({ from: r.direction === "in" ? "client" : "me", body: r.body, at: r.created_at }));
}

const DAY = 24 * 60 * 60 * 1000;

/** Her side's texts in this conversation from the last day (all of them when times aren't known). */
function recentMine(ctx: Pick<AiContext, "conversation" | "now">): AiMessage[] {
  return ctx.conversation.filter(
    (m) => m.from === "me" && (!m.at || ctx.now.getTime() - new Date(m.at).getTime() < DAY),
  );
}

/** Whether she (or her assistant) has already replied to this client in the last day. */
export function repliedToday(ctx: Pick<AiContext, "conversation" | "now">): boolean {
  return recentMine(ctx).length > 0;
}

const sentences = (text: string) =>
  text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
const words = (text: string) =>
  new Set(
    text
      .toLowerCase()
      .replace(/[’']/g, "")
      .replace(/[^a-z0-9 ]+/g, " ")
      .split(" ")
      .filter(Boolean),
  );

/** Two sentences say the same thing: at least 3 words, nearly all of the shorter one in the longer. */
function sameSentence(a: string, b: string): boolean {
  const x = words(a);
  const y = words(b);
  const small = Math.min(x.size, y.size);
  if (small < 3) return false;
  let shared = 0;
  for (const w of x) if (y.has(w)) shared += 1;
  return shared / small >= 0.8;
}

/**
 * Takes off an opening the client has already had from her side in the last day (owner's request,
 * 20 Dec 2026, after the same "thanks for contacting me, how's your day?" started every reply):
 * leading sentences that repeat a sentence from one of her last 3 texts are dropped. A reply that
 * would be left empty is kept as it was.
 */
export function withoutRepeatedOpening(
  reply: string,
  ctx: Pick<AiContext, "conversation" | "now">,
): string {
  const before = recentMine(ctx)
    .slice(-3)
    .flatMap((m) => sentences(m.body));
  if (!before.length) return reply;
  const parts = sentences(reply);
  let i = 0;
  while (i < parts.length && before.some((b) => sameSentence(parts[i] as string, b))) i += 1;
  if (i === 0 || i >= parts.length) return reply;
  const rest = parts.slice(i).join(" ");
  return rest.charAt(0).toUpperCase() + rest.slice(1);
}

/** What Settings shows when she tries the AI: its reply, and what it would do. */
export type AiPreview =
  | { ok: true; reply: string; outcome: string; model: string }
  | { ok: false; error: string; model: string };

/** Kept to one text (one credit) when one of the wordings fits. */
const oneText = (options: readonly string[]): string =>
  options.find((t) => creditsFor(t) <= 1) ?? (options[options.length - 1] as string);

/**
 * The text to her own mobile when the AI books someone or holds a booking for her OK, in the
 * owner's words (12 Dec 2026): who, when, what and the price, that the AI is off for that client
 * and it's in her calendar. Kept to one text when it can be.
 */
export function bookingAlertText(o: {
  who: string;
  start: Date;
  zone: string;
  minutes: number;
  service: string;
  kind: string;
  extras: readonly string[];
  priceCents: number;
  status: "booked" | "pending";
  aiStopped: boolean;
  heldBecause?: HeldBecause | undefined;
}): string {
  const when = `${dayLabel(dayKeyIn(o.start, o.zone))} ${clockIn(o.start, o.zone)}`;
  const what = (extras: string) =>
    `${when}, ${durationLabel(o.minutes)} ${o.service}${extras}, ${o.kind}, ${money(o.priceCents)}.`;
  const allExtras = o.extras.length ? ` + ${o.extras.join(", ")}` : "";
  const fewExtras = o.extras.length
    ? ` + ${o.extras.length} extra${o.extras.length > 1 ? "s" : ""}`
    : "";
  if (o.status === "pending") {
    // Why it's waiting (owner's request): a client rated orange or red, or outside her hours.
    const why =
      o.heldBecause === "orange" || o.heldBecause === "red"
        ? ` They're rated ${o.heldBecause}, so it's waiting for your OK.`
        : o.heldBecause === "hours"
          ? " It's outside your hours, so it's waiting for your OK."
          : "";
    const tail = " Reply ACCEPT, DECLINE or DEPOSIT, or open Bookaah.";
    return oneText([
      `${o.who} asked to book ${what(allExtras)}${why}${tail}`,
      `${o.who} asked to book ${what(fewExtras)}${why}${tail}`,
      `${o.who} asked to book ${what(fewExtras)}${why.replace(", so it's waiting for your OK", "")}${tail}`,
      `${o.who} asked to book ${what(allExtras)}${why}${tail}`,
    ]);
  }
  // For an incall she still has to tell the client how to get to her (owner's request).
  const incall = o.kind === "incall";
  const ends: string[] = o.aiStopped
    ? [
        // After a booking it only handles that booking's changes; the rest is hers (owner's request).
        ` It's in your calendar. Your assistant will now only handle changes to this booking, so anything else from them is yours to answer in Bookaah.${incall ? " Send them directions to get to you." : ""}`,
        ` It's in your calendar. Your assistant now only handles changes to this booking; anything else from them is yours.${incall ? " Send them directions to get to you." : ""}`,
        ` In your calendar. Your AI now only handles changes to this booking.${incall ? " Send them directions to get to you." : ""}`,
        ` In your calendar. Your AI now only handles this booking, the rest is yours.${incall ? " Send directions." : ""}`,
        ` In your calendar. Your AI now only handles this booking.${incall ? " Send directions." : ""}`,
      ]
    : [" The appointment is in your calendar.", " It's in your calendar."].map(
        (end) => `${end}${incall ? " Send them directions to get to you." : ""}`,
      );
  // The extras' names are worth more than the longer wording, so they go last.
  return oneText([
    ...ends.map((end) => `${o.who} just booked for ${what(allExtras)}${end}`),
    ...ends.map((end) => `${o.who} just booked for ${what(fewExtras)}${end}`),
    // Still too long for one text: the full wording, over two.
    `${o.who} just booked for ${what(allExtras)}${ends[0] ?? ""}`,
  ]);
}

/** Who a text to her is about: the client's nickname and number, or just the number. */
export function clientLabel(nickname: string, phone: string): string {
  return nickname.trim() ? `${nickname.trim()} (${phone})` : phone;
}

/**
 * The text to her own mobile when the AI can't handle a client and hands over (owner's words,
 * 12 Dec 2026). The AI has stopped replying to that client.
 */
export function stuckText(assistantName: string, who: string): string {
  const name = assistantName.trim();
  return `Your assistant${name ? ` ${name}` : ""} is stuck with a client enquiry from ${who}. Check in Bookaah.`;
}

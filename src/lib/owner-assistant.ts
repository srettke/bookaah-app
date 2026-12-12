/**
 * Her own phone talks to her assistant (scope 7; owner's request, 12 Dec 2026). Texts from her
 * primary mobile to her Bookaah number are instructions, never client texts, and the assistant
 * answers them even while it's switched off for clients. This file holds what Grok is told, the
 * one answer it gives, the checks on any change it proposes, and the wording of every reply.
 *
 * Everyday changes happen straight away (owner's decision, 12 Dec 2026): she's told what was done,
 * in words worked out here from what was checked, and can reply UNDO for 15 minutes. Moving a
 * booking asks the client first, and the calendar changes when they agree. Group texts and
 * cancelling more than one booking still wait for her YES and 4-digit PIN, because a sender number
 * can be faked and those can't be taken back.
 */
import { z } from "zod";

import type { AiService, ChatMessage } from "./ai-reply";
import { clashes, type Busy, type FreeDay } from "./availability";
import { bulkMessage, bulkRoom } from "./bulk";
import { creditsFor } from "./credits";
import { durationLabel, money } from "./format";
import { formatPhone, normaliseAuMobile } from "./phone";
import { lengthPrice } from "./service-rules";
import { isRegular, type Colour } from "./traffic-light";
import { addDays, clockIn, dayKeyIn, dayLabel, zonedTime, zoneName } from "./zoned-time";

const MIN = 60_000;
/** A change read back to her waits this long for her YES. */
export const CONFIRM_FOR_MS = 30 * MIN;
/** How long she can reply UNDO to a change. */
export const UNDO_FOR_MS = 15 * MIN;

export interface OwnerBooking {
  id: string;
  clientId: string;
  starts_at: string;
  ends_at: string;
  minutes: number;
  /** The client's nickname, or "" */
  nickname: string;
  /** +614… */
  phone: string;
  service_name: string;
  kind: string;
  price_cents: number;
  status: string;
}

export interface OwnerClient {
  id: string;
  phone: string;
  nickname: string;
  location: string;
  /** Times she's seen them (marked arrived). */
  seen: number;
  /** Bookings with them, not counting cancelled or pending ones. */
  booked: number;
  colour: Colour;
  opted_out: boolean;
  blocked: boolean;
  is_spam: boolean;
}

/** Everything the assistant knows when she texts it. */
export interface OwnerContext {
  now: Date;
  /** Her usual time zone. */
  zone: string;
  workingName: string;
  assistantName: string;
  homeCity: string;
  /** Her usual location in her words, for clients. */
  usualLocation: string;
  primaryMobile: string;
  signatureOn: boolean;
  /** Her hours and free times for the coming days (each day in its own time zone). */
  days: FreeDay[];
  /** Bookings from today on, oldest first. */
  bookings: OwnerBooking[];
  /** Her clients, most recent first. */
  clients: OwnerClient[];
  services: AiService[];
  bufferMinutes: number;
  credits: number;
  periodEnds: Date | null;
  pinSet: boolean;
  /** Her templates with words in them, by name, for texts to clients. */
  templates: { name: string; text: string }[];
  /** Places she works or her clients are tagged with. */
  places: string[];
  conversation: { from: "her" | "assistant"; body: string }[];
}

const bookingRef = (i: number) => `B${i + 1}`;
const clientRef = (i: number) => `C${i + 1}`;
const serviceRef = (i: number) => `S${i + 1}`;
/** How many clients the prompt lists by name. Group texts still count them all. */
const CLIENTS_IN_PROMPT = 80;

/** The time zone she works in on a day. */
function zoneOn(ctx: Pick<OwnerContext, "days" | "zone">, day: string): string {
  return ctx.days.find((d) => d.day === day)?.zone ?? ctx.zone;
}

/** A booking's or client's name for her: the nickname, or the number. */
export function nameOf(c: { nickname: string; phone: string }): string {
  return c.nickname.trim() || formatPhone(c.phone);
}

const at = (ctx: Pick<OwnerContext, "days" | "zone">, iso: string | Date) => {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  const day = dayKeyIn(d, ctx.zone);
  return { day, label: `${dayLabel(day)} ${clockIn(d, zoneOn(ctx, day))}` };
};

/** "18:30" on a day as the clock shows it: "6:30pm". */
function clockOf(ctx: Pick<OwnerContext, "days" | "zone">, day: string, hhmm: string): string {
  const zone = zoneOn(ctx, day);
  return clockIn(zonedTime(day, hhmm, zone), zone);
}

function dayLines(ctx: OwnerContext): string[] {
  const today = dayKeyIn(ctx.now, ctx.zone);
  return ctx.days.map((d) => {
    const when = d.day === today ? " (today)" : d.day === addDays(today, 1) ? " (tomorrow)" : "";
    const zone = d.zone !== ctx.zone ? ` (${zoneName(d.zone)})` : "";
    if (!d.hours) return `- ${d.label}${when}${zone}: not working`;
    const hours = `${clockIn(d.hours.start, d.zone)}–${clockIn(d.hours.end, d.zone)}`;
    const free = d.free.length
      ? `free ${d.free.map((s) => `${clockIn(s.start, d.zone)}–${clockIn(s.end, d.zone)}`).join(", ")}`
      : "fully booked";
    return `- ${d.label}${when}${zone}: working ${hours}, ${free}`;
  });
}

function bookingLines(ctx: OwnerContext): string[] {
  if (ctx.bookings.length === 0) return ["- None."];
  return ctx.bookings.map((b, i) => {
    const start = at(ctx, b.starts_at);
    const end = clockIn(new Date(b.ends_at), zoneOn(ctx, start.day));
    const status = b.status === "pending" ? "waiting for her OK" : b.status;
    return `- ${bookingRef(i)}: ${start.label}–${end} (${durationLabel(b.minutes)}), ${nameOf(b)}${b.nickname.trim() ? ` ${formatPhone(b.phone)}` : ""}, ${b.service_name || "booking"}, ${b.kind}, ${money(b.price_cents)}, ${status}`;
  });
}

function clientLines(ctx: OwnerContext): string[] {
  if (ctx.clients.length === 0) return ["- None yet."];
  const lines = ctx.clients.slice(0, CLIENTS_IN_PROMPT).map((c, i) => {
    const parts = [
      c.nickname.trim() ? `${c.nickname.trim()}, ${formatPhone(c.phone)}` : formatPhone(c.phone),
      `seen ${c.seen} time${c.seen === 1 ? "" : "s"}`,
    ];
    if (c.location.trim()) parts.push(c.location.trim());
    if (c.opted_out) parts.push("opted out of group texts");
    return `- ${clientRef(i)}: ${parts.join(", ")}`;
  });
  const more = ctx.clients.length - CLIENTS_IN_PROMPT;
  if (more > 0) lines.push(`- …and ${more} more, not listed.`);
  return lines;
}

function serviceLines(ctx: OwnerContext): string[] {
  if (ctx.services.length === 0) return ["- None set up yet."];
  return ctx.services.map((s, i) => {
    const prices = [...s.lengths]
      .sort((a, b) => a.minutes - b.minutes)
      .map((l) => {
        const p: string[] = [];
        if (s.incall && l.incall_price_cents !== null)
          p.push(`${money(l.incall_price_cents)} incall`);
        if (s.outcall && l.outcall_price_cents !== null)
          p.push(`${money(l.outcall_price_cents)} outcall`);
        return `${durationLabel(l.minutes)} ${p.join(", ") || "no price"}`;
      });
    return `- ${serviceRef(i)} "${s.name}": ${prices.join("; ") || "no prices"}`;
  });
}

/** What Grok is told when she texts. */
export function ownerPrompt(ctx: OwnerContext): string {
  const name = ctx.workingName.trim() || "the provider";
  const assistant = ctx.assistantName.trim();
  const today = dayKeyIn(ctx.now, ctx.zone);
  const places = [...new Set([ctx.homeCity.trim(), ...ctx.places].filter(Boolean))];
  return [
    `You are ${assistant ? `${assistant}, ` : ""}the booking assistant for ${name}, an independent provider in Australia. You're texting with ${name} herself, from her own phone. She's your boss, not a client: never treat her as a client or try to book her in.`,
    "",
    "What you do",
    "- Answer her questions about her bookings, hours, free times, clients, services and credits, using only the facts below.",
    "- Change things when she asks, with the action for it: set_hours (her hours on a day), day_off (days off), move_booking, cancel_bookings, add_booking, text_client (one client) or group_text (a group of clients).",
    "- A change happens as soon as you use its action, and the app tells her exactly what was done (she can reply UNDO). So only use an action when you're sure what she wants. Your reply is only sent with action reply.",
    "- Group texts and cancelling more than one booking wait for her YES and PIN; the app asks her.",
    "- If you're not sure what she means (which booking, which day, what time, which clients), ask her. Don't guess.",
    "- If she asks for something you can't do, say so briefly.",
    "- To accept, decline or ask a deposit for the booking waiting for her OK, she replies ACCEPT, DECLINE or DEPOSIT on its own; tell her that if she asks.",
    "- Never invent bookings, clients, times or prices.",
    "",
    "How to write",
    "- Like a friendly assistant texting her: warm and short, one text if you can. Plain text, no emojis.",
    "- A text to clients (text_client, group_text, and the optional client text with move_booking or cancel_bookings) is written as her, in the first person, short and casual, and never mentions an assistant or AI. Leave that text empty with move_booking and cancel_bookings unless she asks you to tell the client.",
    '- A group text is one short line. The app adds her name and "Reply STOP to opt out".',
    "",
    "Filling in an action",
    "- Days are YYYY-MM-DD and times are 24-hour HH:MM, local time where she is that day.",
    `- Today is ${dayLabel(today)} (${today}); tomorrow is ${dayLabel(addDays(today, 1))} (${addDays(today, 1)}).`,
    '- set_hours needs date, start and end. "I\'m working till 9 tonight" keeps today\'s start and ends at 21:00. "Working 10 to 6 tomorrow" is 10:00 to 18:00 tomorrow.',
    "- day_off needs dates.",
    "- move_booking needs bookings (one ref), and date and start for the new time. It asks the client first: text is the message asking them, as her (e.g. so sorry, any chance we can do 2pm instead of 12? x). The booking only moves if they say yes. Set ask_client to false only when she says to just move it, or the client has already agreed; then text is an optional message telling them.",
    "- cancel_bookings needs bookings (refs).",
    "- add_booking needs client (a ref, or the mobile number she gives), date, start, minutes and service; kind when the service has both; price only if she says one.",
    "- text_client needs client (a ref, or a mobile number) and text.",
    "- group_text needs who (all, seen, regulars or not_seen), where (a place, or empty for anywhere) and text.",
    "",
    `Now: ${dayLabel(today)}, ${clockIn(ctx.now, zoneOn(ctx, today))} (${zoneName(zoneOn(ctx, today))}).`,
    "",
    "Her hours",
    ...dayLines(ctx),
    "",
    "Her bookings",
    ...bookingLines(ctx),
    "",
    "Her clients (most recent first)",
    ...clientLines(ctx),
    ...(places.length ? [`Places: ${places.join(", ")}.`] : []),
    ...(ctx.usualLocation.trim()
      ? [`Her usual location, as clients are told: ${ctx.usualLocation.trim()}.`]
      : []),
    "",
    "Her services (prices in AUD)",
    ...serviceLines(ctx),
    ...(ctx.templates.length
      ? [
          "",
          "Her templates (when she asks for one in a text to clients, use its words exactly)",
          ...ctx.templates.map((t) => `- ${t.name}: ${oneLine(t.text, 480)}`),
        ]
      : []),
    "",
    `Credits: ${ctx.credits} left${ctx.periodEnds ? `, and her week ends ${at(ctx, ctx.periodEnds).label}` : ""}.`,
  ].join("\n");
}

/** Her texts and the assistant's, as Grok reads them. */
export function ownerMessages(ctx: OwnerContext): ChatMessage[] {
  const out: ChatMessage[] = [{ role: "system", content: ownerPrompt(ctx) }];
  for (const m of ctx.conversation) {
    const role = m.from === "her" ? "user" : "assistant";
    const body = m.body.trim();
    if (!body) continue;
    const last = out[out.length - 1];
    if (last && last.role === role) last.content += `\n${body}`;
    else out.push({ role, content: body });
  }
  return out;
}

const OWNER_ACTIONS = [
  "reply",
  "set_hours",
  "day_off",
  "move_booking",
  "cancel_bookings",
  "add_booking",
  "text_client",
  "group_text",
] as const;
export type OwnerAction = (typeof OWNER_ACTIONS)[number];
const WHO = ["all", "seen", "regulars", "not_seen"] as const;
export type GroupWho = (typeof WHO)[number];

/** The one tool Grok answers her with. */
export const ASSIST_TOOL = {
  type: "function",
  function: {
    name: "assist",
    description: "Reply to her, or say which change she asked for.",
    parameters: {
      type: "object",
      properties: {
        reply: { type: "string", description: "Your text back to her (used with action reply)." },
        action: {
          type: "string",
          enum: OWNER_ACTIONS,
          description:
            "reply: just answer or ask. set_hours: her hours on one day. day_off: whole days off. move_booking: a new time for one booking. cancel_bookings: cancel bookings. add_booking: put a booking in her calendar. text_client: text one client. group_text: text a group of clients.",
        },
        date: {
          type: "string",
          description:
            "YYYY-MM-DD: the day for set_hours, the new day for move_booking, the day for add_booking",
        },
        dates: { type: "array", items: { type: "string" }, description: "YYYY-MM-DD, for day_off" },
        start: {
          type: "string",
          description: "HH:MM 24-hour: when her hours start, the new start, or the booking's start",
        },
        end: { type: "string", description: "HH:MM 24-hour: when her hours end (set_hours)" },
        bookings: {
          type: "array",
          items: { type: "string" },
          description: "Booking refs, e.g. B1: one for move_booking, any for cancel_bookings",
        },
        client: {
          type: "string",
          description: "A client ref (e.g. C1) or an Australian mobile number",
        },
        ask_client: {
          type: "boolean",
          description:
            "move_booking: true (usual) to ask the client first; false only if she says to just move it",
        },
        minutes: { type: "integer", description: "The booking's length (add_booking)" },
        service: { type: "string", description: "Service ref, e.g. S1 (add_booking)" },
        kind: { type: "string", enum: ["incall", "outcall"] },
        price: {
          type: "number",
          description: "Price in dollars, only if she says it (add_booking)",
        },
        text: {
          type: "string",
          description:
            "The text clients get, as her: for text_client and group_text, or the optional text to the client with move_booking and cancel_bookings",
        },
        who: { type: "string", enum: WHO, description: "group_text: which clients" },
        where: {
          type: "string",
          description: "group_text: a place, e.g. Perth, or empty for anywhere",
        },
      },
      required: ["reply", "action"],
    },
  },
} as const;

const ownerSchema = z.object({
  reply: z.string().catch(""),
  action: z.enum(OWNER_ACTIONS).catch("reply"),
  date: z.string().catch(""),
  dates: z.array(z.string()).catch([]),
  start: z.string().catch(""),
  end: z.string().catch(""),
  bookings: z.array(z.string()).catch([]),
  client: z.string().catch(""),
  minutes: z.coerce.number().catch(0),
  service: z.string().catch(""),
  kind: z.enum(["incall", "outcall", ""]).catch(""),
  price: z.coerce.number().catch(0),
  text: z.string().catch(""),
  who: z.enum(WHO).catch("all"),
  where: z.string().catch(""),
  ask_client: z.boolean().catch(true),
});
export type OwnerDecision = z.infer<typeof ownerSchema>;

/** Grok's answer to her, from the tool call's arguments (an object, or the JSON text of one). */
export function parseOwnerDecision(raw: unknown): OwnerDecision | null {
  let value = raw;
  if (typeof raw === "string") {
    try {
      value = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!value || typeof value !== "object") return null;
  const parsed = ownerSchema.safeParse({
    reply: "",
    date: "",
    dates: [],
    start: "",
    end: "",
    bookings: [],
    client: "",
    minutes: 0,
    service: "",
    kind: "",
    price: 0,
    text: "",
    who: "all",
    where: "",
    ask_client: true,
    ...(value as Record<string, unknown>),
  });
  return parsed.success ? parsed.data : null;
}

/** A change she's asked for, checked and ready to do once she says YES. */
export type OwnerChange =
  | { kind: "set_hours"; day: string; start: string; end: string }
  | { kind: "day_off"; days: string[] }
  | {
      kind: "move_booking";
      bookingId: string;
      clientId: string;
      who: string;
      starts_at: string;
      ends_at: string;
      wasConfirmed: boolean;
      /** Ask the client first, and move it only when they agree. */
      ask: boolean;
      /** Where it was: "Tue 15 Dec 12pm". */
      fromLabel: string;
      /** The text to the client: the question when asking, else an optional note. */
      clientText: string;
    }
  | {
      kind: "cancel_bookings";
      bookings: { id: string; clientId: string; who: string; label: string }[];
      clientText: string;
    }
  | {
      kind: "add_booking";
      clientId: string | null;
      phone: string;
      who: string;
      day: string;
      starts_at: string;
      ends_at: string;
      minutes: number;
      service_id: string;
      service_name: string;
      booking_kind: "incall" | "outcall";
      price_cents: number;
    }
  | { kind: "text_client"; clientId: string | null; phone: string; who: string; text: string }
  | { kind: "group_text"; clientIds: string[]; text: string };

export type OwnerPlan =
  | { kind: "reply"; text: string }
  /** Do it straight away and tell her (a move asks the client first). */
  | { kind: "do"; change: OwnerChange }
  /** Read it back and wait for her YES and PIN: group texts and cancelling several bookings. */
  | { kind: "confirm"; change: OwnerChange; text: string; needsPin: boolean }
  /** It can't be done as asked: tell her why. */
  | { kind: "refuse"; text: string };

/** One line of plain text, at most `max` characters, without quote marks around it. */
export function oneLine(text: string, max = 300): string {
  const t = text
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^["“”']+|["“”']+$/g, "")
    .trim();
  return t.length <= max ? t : t.slice(0, max).trim();
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
/** "9:00" or "09:00" as "09:00"; null when it isn't a time. */
export function hhmm(raw: string): string | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(raw.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return `${String(h).padStart(2, "0")}:${m[2]}`;
}

function validDay(day: string, ctx: OwnerContext, aheadDays: number): boolean {
  if (!DAY.test(day)) return false;
  const today = dayKeyIn(ctx.now, ctx.zone);
  return day >= today && day <= addDays(today, aheadDays);
}

const listOf = (items: string[]) =>
  items.length <= 1
    ? (items[0] ?? "")
    : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;

/** A client she named: a ref from the list, or a mobile number (known or new). */
function findClient(
  ref: string,
  ctx: OwnerContext,
): { clientId: string | null; phone: string; who: string } | null {
  const r = ref.trim();
  const m = /^C(\d+)$/i.exec(r);
  if (m) {
    const c = ctx.clients[Number(m[1]) - 1];
    return c ? { clientId: c.id, phone: c.phone, who: nameOf(c) } : null;
  }
  const phone = normaliseAuMobile(r);
  if (!phone || phone === ctx.primaryMobile) return null;
  const known = ctx.clients.find((c) => c.phone === phone);
  return known
    ? { clientId: known.id, phone, who: nameOf(known) }
    : { clientId: null, phone, who: formatPhone(phone) };
}

function findBooking(ref: string, ctx: OwnerContext): OwnerBooking | null {
  const m = /^B(\d+)$/i.exec(ref.trim());
  const b = m ? ctx.bookings[Number(m[1]) - 1] : undefined;
  if (!b || b.status === "cancelled" || new Date(b.ends_at) <= ctx.now) return null;
  return b;
}

/** The other bookings, as times that are taken. */
const busyExcept = (ctx: OwnerContext, id: string | null): Busy[] =>
  ctx.bookings
    .filter((b) => b.id !== id && b.status !== "cancelled")
    .map((b) => ({ starts_at: b.starts_at, ends_at: b.ends_at, status: b.status }));

/** The booking a new time clashes with, if any. */
function clashWith(ctx: OwnerContext, start: Date, end: Date, except: string | null) {
  if (!clashes(start, end, busyExcept(ctx, except), ctx.bufferMinutes)) return null;
  const buffer = ctx.bufferMinutes * MIN;
  return (
    ctx.bookings.find(
      (b) =>
        b.id !== except &&
        b.status !== "cancelled" &&
        new Date(b.starts_at).getTime() < end.getTime() + buffer &&
        new Date(b.ends_at).getTime() > start.getTime() - buffer,
    ) ?? null
  );
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Who a group text goes to: her filter, less opted-out, blocked, spam and red clients (scope 9). */
export function groupAudience(
  ctx: Pick<OwnerContext, "clients" | "homeCity">,
  who: GroupWho,
  where: string,
): OwnerClient[] {
  return ctx.clients.filter((c) => {
    if (c.opted_out || c.blocked || c.is_spam || c.colour === "red") return false;
    if (who === "seen" && c.seen === 0) return false;
    if (who === "not_seen" && c.seen > 0) return false;
    if (who === "regulars" && !isRegular(c.booked)) return false;
    if (!where.trim()) return true;
    // Clients first met at home aren't tagged with a place: they count as her home city.
    return same(c.location, where) || (!c.location.trim() && same(ctx.homeCity, where));
  });
}

function groupName(who: GroupWho, where: string): string {
  const base =
    who === "seen"
      ? "clients you've seen before"
      : who === "regulars"
        ? "regulars"
        : who === "not_seen"
          ? "clients you haven't seen yet"
          : "clients";
  return where.trim() ? `${base} in ${where.trim()}` : base;
}

/** Her signature on a text to a client, as for texts she types. */
const signedText = (text: string, ctx: OwnerContext) =>
  ctx.signatureOn && ctx.workingName.trim() ? `${text} ${ctx.workingName.trim()}` : text;

const quoted = (text: string) => `"${text}"`;

/** What the client is asked when she wants to move them and gave no words of her own. */
export function askText(fromClock: string, toLabel: string): string {
  return `Hi, so sorry, any chance we could do ${toLabel} instead of ${fromClock}? x`;
}

/**
 * What happens with Grok's answer: a reply goes as it is; a change is checked and done straight
 * away, except group texts and cancelling several bookings, which are read back for her YES and PIN.
 */
export function planOwner(d: OwnerDecision, ctx: OwnerContext): OwnerPlan {
  const reply = oneLine(d.reply, 480);
  const refuse = (text: string): OwnerPlan => ({ kind: "refuse", text });
  const confirm = (change: OwnerChange, summary: string, needsPin = false): OwnerPlan => {
    if (needsPin && !ctx.pinSet) {
      return refuse(
        "For that I need your 4-digit PIN, and you haven't set one yet. Set it in Bookaah under Settings › Text your assistant, then ask me again.",
      );
    }
    if (!needsPin) return { kind: "do", change };
    return {
      kind: "confirm",
      change,
      text: `${summary} Reply YES and your PIN to go ahead.`,
      needsPin,
    };
  };

  switch (d.action) {
    case "reply":
      return { kind: "reply", text: reply || "Sorry, I didn't catch that. What would you like?" };

    case "set_hours": {
      const start = hhmm(d.start);
      const end = hhmm(d.end);
      if (!validDay(d.date, ctx, 90) || !start || !end || start === end) {
        return refuse("Which day, and what hours? Something like: working 10 till 6 tomorrow.");
      }
      return confirm(
        { kind: "set_hours", day: d.date, start, end },
        `Set your hours on ${dayLabel(d.date)} to ${clockOf(ctx, d.date, start)}–${clockOf(ctx, d.date, end)}?`,
      );
    }

    case "day_off": {
      const days = [...new Set(d.dates)].sort();
      if (days.length === 0 || days.length > 14 || !days.every((day) => validDay(day, ctx, 90))) {
        return refuse("Which days do you want off?");
      }
      const booked = ctx.bookings.filter(
        (b) => b.status !== "cancelled" && days.includes(dayKeyIn(new Date(b.starts_at), ctx.zone)),
      ).length;
      const keep = booked
        ? ` Your ${booked === 1 ? "booking" : `${booked} bookings`} on ${days.length === 1 ? "that day" : "those days"} stay${booked === 1 ? "s" : ""} in your calendar.`
        : "";
      return confirm({ kind: "day_off", days }, `Mark ${listOf(days.map(dayLabel))} off?${keep}`);
    }

    case "move_booking": {
      const b = d.bookings[0] ? findBooking(d.bookings[0], ctx) : null;
      if (!b) return refuse("Which booking should I move? Tell me the day and time it's at now.");
      const startAt = hhmm(d.start);
      if (!validDay(d.date, ctx, 180) || !startAt) {
        return refuse(`What new day and time for ${nameOf(b)}?`);
      }
      const start = zonedTime(d.date, startAt, zoneOn(ctx, d.date));
      const end = new Date(start.getTime() + b.minutes * MIN);
      if (start.getTime() < ctx.now.getTime() + 5 * MIN) {
        return refuse("That time has already gone. What time should I move it to?");
      }
      const clash = clashWith(ctx, start, end, b.id);
      if (clash) {
        return refuse(
          `That clashes with ${nameOf(clash)} at ${at(ctx, clash.starts_at).label}. Want a different time?`,
        );
      }
      const from = at(ctx, b.starts_at);
      const to = at(ctx, start);
      const toLabel = to.day === from.day ? clockIn(start, zoneOn(ctx, to.day)) : to.label;
      const ask = d.ask_client;
      const written = oneLine(d.text);
      const fromClock = clockIn(new Date(b.starts_at), zoneOn(ctx, from.day));
      const clientText =
        written || (ask ? askText(fromClock, from.day === to.day ? toLabel : to.label) : "");
      return confirm(
        {
          kind: "move_booking",
          bookingId: b.id,
          clientId: b.clientId,
          who: nameOf(b),
          starts_at: start.toISOString(),
          ends_at: end.toISOString(),
          wasConfirmed: b.status === "confirmed",
          ask,
          fromLabel: from.label,
          clientText: clientText ? signedText(clientText, ctx) : "",
        },
        `Move ${nameOf(b)} from ${from.label} to ${toLabel}?${clientText ? ` I'll text them: ${quoted(signedText(clientText, ctx))}` : ""}`,
      );
    }

    case "cancel_bookings": {
      const found = [...new Set(d.bookings)].map((ref) => findBooking(ref, ctx));
      if (found.length === 0 || found.length > 10 || found.some((b) => !b)) {
        return refuse("Which booking should I cancel? Tell me the day and time.");
      }
      const list = (found as OwnerBooking[]).map((b) => ({
        id: b.id,
        clientId: b.clientId,
        who: nameOf(b),
        label: at(ctx, b.starts_at).label,
      }));
      const clientText = oneLine(d.text);
      const what =
        list.length === 1
          ? `Cancel ${list[0]?.who}'s booking on ${list[0]?.label}?`
          : `Cancel these ${list.length} bookings: ${listOf(list.map((b) => `${b.who} ${b.label}`))}?`;
      return confirm(
        {
          kind: "cancel_bookings",
          bookings: list,
          clientText: clientText ? signedText(clientText, ctx) : "",
        },
        `${what}${clientText ? ` I'll text ${list.length === 1 ? "them" : "each of them"}: ${quoted(signedText(clientText, ctx))}` : ""}`,
        list.length > 1,
      );
    }

    case "add_booking": {
      const client = findClient(d.client, ctx);
      if (!client) return refuse("Who's the booking with? Send me their mobile number.");
      const index = Number(d.service.trim().replace(/^S/i, "")) - 1;
      const service = ctx.services[index];
      if (!service) return refuse("Which service is it for?");
      const startAt = hhmm(d.start);
      if (!validDay(d.date, ctx, 180) || !startAt || d.minutes < 15 || d.minutes > 24 * 60) {
        return refuse(`What day, time and length for ${client.who}?`);
      }
      const kind: "incall" | "outcall" =
        service.incall && service.outcall
          ? d.kind === "outcall"
            ? "outcall"
            : "incall"
          : service.outcall
            ? "outcall"
            : "incall";
      const length = service.lengths.find((l) => l.minutes === d.minutes);
      const listed = length ? lengthPrice(length, kind) : null;
      const price = d.price > 0 ? Math.round(d.price * 100) : listed;
      if (price === null) {
        return refuse(`What's the price for ${durationLabel(d.minutes)} ${service.name}?`);
      }
      const start = zonedTime(d.date, startAt, zoneOn(ctx, d.date));
      const end = new Date(start.getTime() + d.minutes * MIN);
      if (start.getTime() < ctx.now.getTime() + 5 * MIN) {
        return refuse("That time has already gone. What time should I book?");
      }
      const clash = clashWith(ctx, start, end, null);
      if (clash) {
        return refuse(
          `That clashes with ${nameOf(clash)} at ${at(ctx, clash.starts_at).label}. Want a different time?`,
        );
      }
      return confirm(
        {
          kind: "add_booking",
          clientId: client.clientId,
          phone: client.phone,
          who: client.who,
          day: d.date,
          starts_at: start.toISOString(),
          ends_at: end.toISOString(),
          minutes: d.minutes,
          service_id: service.id,
          service_name: service.name,
          booking_kind: kind,
          price_cents: price,
        },
        `Book ${client.who} for ${at(ctx, start).label}, ${durationLabel(d.minutes)} ${service.name}, ${kind}, ${money(price)}?`,
      );
    }

    case "text_client": {
      const client = findClient(d.client, ctx);
      if (!client) return refuse("Who should I text? Send me their mobile number.");
      const text = oneLine(d.text, 450);
      if (!text) return refuse(`What should I say to ${client.who}?`);
      const body = signedText(text, ctx);
      const cost = creditsFor(body);
      if (cost > ctx.credits) return refuse(`You've only got ${ctx.credits} credits left.`);
      return confirm(
        {
          kind: "text_client",
          clientId: client.clientId,
          phone: client.phone,
          who: client.who,
          text: body,
        },
        `Text ${client.who}: ${quoted(body)}?`,
      );
    }

    case "group_text": {
      const text = oneLine(d.text, 160);
      if (!text) return refuse("What should the group text say?");
      const room = bulkRoom(text, ctx.workingName);
      if (room < 0) {
        return refuse(
          `That's ${-room} characters too long for one text (your name and "Reply STOP to opt out" go on the end). Can you make it shorter?`,
        );
      }
      const audience = groupAudience(ctx, d.who, d.where);
      const group = groupName(d.who, d.where);
      if (audience.length === 0) return refuse(`I couldn't find any ${group} to text.`);
      if (audience.length > ctx.credits) {
        return refuse(
          `That's ${audience.length} texts, and you've only got ${ctx.credits} credits left.`,
        );
      }
      const full = bulkMessage(text, ctx.workingName);
      const n = audience.length;
      return confirm(
        { kind: "group_text", clientIds: audience.map((c) => c.id), text: full },
        `Send this to ${n} ${n === 1 ? group.replace(/^clients/, "client").replace(/^regulars/, "regular") : group} (${n} credit${n === 1 ? "" : "s"}): ${quoted(full)}?`,
        true,
      );
    }
  }
}

/**
 * Why a change she said YES to can't be done any more, or null. Up to half an hour can pass
 * before her YES, so a time can have been taken or have gone, and credits can have been used.
 */
export function changeBlocked(change: OwnerChange, ctx: OwnerContext): string | null {
  if (change.kind === "move_booking" || change.kind === "add_booking") {
    const start = new Date(change.starts_at);
    const end = new Date(change.ends_at);
    if (start.getTime() < ctx.now.getTime()) {
      return "That time has gone now, so I haven't changed anything.";
    }
    const clash = clashWith(
      ctx,
      start,
      end,
      change.kind === "move_booking" ? change.bookingId : null,
    );
    if (clash) {
      return `${nameOf(clash)} has that time now (${at(ctx, clash.starts_at).label}), so I haven't changed anything.`;
    }
  }
  if (change.kind === "group_text" && change.clientIds.length > ctx.credits) {
    return `You've only got ${ctx.credits} credits left now, so I haven't sent it.`;
  }
  return null;
}

const YES_WORDS = new Set([
  "yes",
  "yep",
  "yeah",
  "yea",
  "ya",
  "yup",
  "y",
  "ok",
  "okay",
  "k",
  "sure",
  "confirm",
  "confirmed",
  "correct",
  "absolutely",
  "definitely",
  "go",
  "do",
  "send",
]);
const YES_FILLER = new Set([
  ...YES_WORDS,
  "ahead",
  "it",
  "please",
  "pls",
  "plz",
  "thanks",
  "thank",
  "you",
  "thx",
  "ta",
  "x",
  "xx",
  "xxx",
  "cool",
  "great",
  "perfect",
  "sounds",
  "good",
  "babe",
  "hun",
  "that",
  "thats",
  "right",
  "sweet",
  "pin",
  "my",
  "is",
]);
const NO_WORDS = new Set(["no", "nope", "nah", "cancel", "dont", "stop", "never", "leave"]);
const NO_FILLER = new Set([
  ...NO_WORDS,
  "it",
  "mind",
  "thanks",
  "thank",
  "you",
  "x",
  "xx",
  "please",
  "forget",
  "about",
  "not",
  "now",
  "sorry",
  "actually",
  "that",
  "do",
]);

/**
 * Her answer to a change read back to her: YES (with her PIN, if she gave it), NO, just a PIN,
 * or neither (a new instruction).
 */
export function readConfirmation(body: string): {
  answer: "yes" | "no" | "pin_only" | null;
  pin: string | null;
} {
  const pin = /(?<!\d)(\d{4})(?!\d)/.exec(body)?.[1] ?? null;
  const words = body
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/\d+/g, " ")
    .split(/[^a-z]+/)
    .filter(Boolean);
  if (words.length === 0) return { answer: pin ? "pin_only" : null, pin };
  if (words.some((w) => YES_WORDS.has(w)) && words.every((w) => YES_FILLER.has(w))) {
    return { answer: "yes", pin };
  }
  if (words.some((w) => NO_WORDS.has(w)) && words.every((w) => NO_FILLER.has(w))) {
    return { answer: "no", pin: null };
  }
  return { answer: null, pin };
}

const THANKS = new Set([
  ...YES_WORDS,
  "thanks",
  "thank",
  "you",
  "thx",
  "ty",
  "ta",
  "cheers",
  "cool",
  "great",
  "perfect",
  "awesome",
  "nice",
  "sweet",
  "good",
  "legend",
  "lovely",
  "noted",
  "got",
  "lol",
  "haha",
  "x",
  "xx",
  "xxx",
  "babe",
  "hun",
]);

/** Just "ok", "thanks" or similar: nothing to answer unless the assistant asked her something. */
export function isThanks(body: string): boolean {
  const words = body
    .toLowerCase()
    .replace(/[’']/g, "")
    .split(/[^a-z]+/)
    .filter(Boolean);
  return words.length > 0 && words.every((w) => THANKS.has(w));
}

export const validPin = (pin: string) => /^\d{4}$/.test(pin);

/** Her PIN as it's kept: a SHA-256 hash, salted with her id. Works in the browser and on the server. */
export async function pinHash(userId: string, pin: string): Promise<string> {
  const data = new TextEncoder().encode(`bookaah-pin:${userId}:${pin}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Set replies to her own phone. */
export const OWNER_TEXTS = {
  dropped: "Ok, I won't.",
  wrongPin: "That PIN isn't right, so I haven't done it. Ask me again when you're ready.",
  expired:
    "That was waiting more than half an hour, so I've dropped it. Ask me again if you still want it.",
  failed: "Sorry, I couldn't work that out just now. Try me again in a minute.",
  changeFailed:
    "Sorry, that didn't work. Nothing was changed. Try again in a minute, or do it in Bookaah.",
} as const;

/** What she's told once a change is done. */
export function doneText(
  change: OwnerChange,
  ctx: Pick<OwnerContext, "days" | "zone">,
  sent: { ok: number; failed: number } = { ok: 0, failed: 0 },
): string {
  const notSent = sent.failed
    ? ` ${sent.failed} text${sent.failed === 1 ? "" : "s"} didn't go: check Messages in Bookaah.`
    : "";
  const told = sent.ok
    ? sent.ok === 1
      ? " I've texted them."
      : ` I've texted all ${sent.ok}.`
    : "";
  const undo = " Reply UNDO to change it back.";
  switch (change.kind) {
    case "set_hours":
      return `Done, you're working ${clockOf(ctx, change.day, change.start)}–${clockOf(ctx, change.day, change.end)} on ${dayLabel(change.day)}.${undo}`;
    case "day_off":
      return `Done, ${listOf(change.days.map(dayLabel))} ${change.days.length === 1 ? "is" : "are"} off.${undo}`;
    case "move_booking":
      if (change.ask) {
        return sent.ok
          ? `I've asked ${change.who} if ${at(ctx, change.starts_at).label} works instead of ${change.fromLabel}. I'll let you know what they say.`
          : `I couldn't text ${change.who} to ask, so their booking is still ${change.fromLabel}. Check Messages in Bookaah.`;
      }
      return `Done, ${change.who} is now ${at(ctx, change.starts_at).label}.${told}${notSent}${undo}`;
    case "cancel_bookings":
      return `Done, cancelled ${listOf(change.bookings.map((b) => `${b.who} ${b.label}`))}.${told}${notSent}${change.bookings.length === 1 ? undo : ""}`;
    case "add_booking":
      return `Done, ${change.who} is booked for ${at(ctx, change.starts_at).label}. It's in your calendar.${undo}`;
    case "text_client":
      return sent.ok
        ? `Sent to ${change.who}.`
        : `That text to ${change.who} didn't go: check Messages in Bookaah.`;
    case "group_text":
      return `Sent to ${sent.ok} client${sent.ok === 1 ? "" : "s"}.${notSent}`;
  }
}

/** Just "undo" (or "undo that please"): put the last change back. */
export function isUndo(body: string): boolean {
  const words = body
    .toLowerCase()
    .replace(/[’']/g, "")
    .split(/[^a-z]+/)
    .filter(Boolean);
  const filler = new Set([
    "undo",
    "that",
    "it",
    "please",
    "pls",
    "change",
    "back",
    "x",
    "xx",
    "thanks",
    "the",
    "last",
    "one",
  ]);
  return words.includes("undo") && words.every((w) => filler.has(w));
}

/** What she's told once a change is put back. */
export function undoneText(change: OwnerChange, ctx: Pick<OwnerContext, "days" | "zone">): string {
  switch (change.kind) {
    case "set_hours":
      return `Undone, your hours on ${dayLabel(change.day)} are back how they were.`;
    case "day_off":
      return `Undone, ${listOf(change.days.map(dayLabel))} ${change.days.length === 1 ? "is" : "are"} back how ${change.days.length === 1 ? "it was" : "they were"}.`;
    case "move_booking":
      return `Undone, ${change.who} is back at ${change.fromLabel}. They haven't been told.`;
    case "cancel_bookings":
      return `Undone, ${listOf(change.bookings.map((b) => `${b.who} ${b.label}`))} is back in your calendar. They haven't been told.`;
    case "add_booking":
      return `Undone, ${change.who} at ${at(ctx, change.starts_at).label} is off your calendar.`;
    default:
      return "Texts can't be unsent, sorry.";
  }
}

/**
 * When she stops waiting on a client's answer to a move: by 3 hours, or 15 minutes before the
 * booking, whichever comes first (and never sooner than 20 minutes).
 */
export function askUntil(now: Date, oldStart: Date): Date {
  const latest = Math.min(now.getTime() + 3 * 60 * MIN, oldStart.getTime() - 15 * MIN);
  return new Date(Math.max(latest, now.getTime() + 20 * MIN));
}

/** What she's told once the client answers (or doesn't) about moving. */
export function moveAnswerText(
  outcome: "yes" | "no" | "unclear" | "no_reply" | "taken",
  change: Extract<OwnerChange, { kind: "move_booking" }>,
  ctx: Pick<OwnerContext, "days" | "zone">,
  theirWords = "",
): string {
  const to = at(ctx, change.starts_at).label;
  const said = theirWords.trim() ? ` They said: "${oneLine(theirWords, 120)}"` : "";
  switch (outcome) {
    case "yes":
      return `${change.who} said yes to ${to}, so I've updated your calendar. Reply UNDO to change it back.`;
    case "no":
      return `${change.who} can't do ${to}, so they're still ${change.fromLabel}.${said}`;
    case "unclear":
      return `${change.who} replied about moving to ${to}, but I'm not sure it's a yes, so they're still ${change.fromLabel}.${said} Check Messages in Bookaah.`;
    case "no_reply":
      return `${change.who} hasn't replied about moving to ${to}, so they're still ${change.fromLabel}.`;
    case "taken":
      return `${change.who} said yes to ${to}, but that time has been booked since, so they're still ${change.fromLabel}. Check Messages in Bookaah.`;
  }
}

/** A client's answer to "can we move to 2pm?": yes, no, or not sure (she's told and decides). */
export function clientAnswer(body: string): "yes" | "no" | "unclear" {
  const t = body
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/\b(no worries|no problem|no probs|no dramas|no stress|no issues?)\b/g, " fine ");
  const no =
    /\b(no|nope|nah|cant|cannot|wont|unable|busy|unfortunately|rather not|not really)\b/.test(t);
  const yes =
    /\b(yes|yeah|yep|yup|ya|yea|sure|ok|okay|k|fine|works|perfect|good|great|deal|done|cool|sweet|all good|sounds good|can do|see you|see ya|absolutely|definitely|thats fine)\b/.test(
      t,
    );
  if (no && !yes) return "no";
  if (yes && !no) return "yes";
  return "unclear";
}

/** The client's thank-you once they agree to the new time, as her. */
export function movedText(
  change: Extract<OwnerChange, { kind: "move_booking" }>,
  ctx: Pick<OwnerContext, "days" | "zone">,
): string {
  return `Perfect, see you ${at(ctx, change.starts_at).label} x`;
}

/**
 * The text from her Bookaah number to her own mobile once her number is ready (owner's choice of
 * wording, 12 Dec 2026).
 */
export function welcomeText(workingName: string, assistantName: string): string {
  const name = workingName.trim();
  const assistant = assistantName.trim();
  return [
    `Hi${name ? ` ${name}` : ""}, I'm ${assistant ? `${assistant}, ` : ""}your personal assistant x`,
    "Text me anytime to add, move or cancel bookings, check your diary or message your clients.",
    "Switch me on for clients in Bookaah and I'll keep booking for you while you're not working.",
    "Save my number!",
  ].join(" ");
}

/** The text the app suggests she sends to try her assistant (owner's request, 12 Dec 2026). */
export const TEST_BOOKING_TEXT = "Put a test booking in at 12pm tomorrow";
/** A test booking is taken out this long after she asks for it. */
export const TEST_BOOKING_KEEP_MS = 60 * 60 * 1000;

/**
 * "Put a test booking in at 12pm tomorrow": the day and time she asked for, in her time zone.
 * Today or tomorrow (tomorrow if she doesn't say), 12pm if she gives no time. Null if it isn't
 * a test booking.
 */
export function readTestBooking(
  text: string,
  now: Date,
  zone: string,
): { day: string; start: string } | null {
  if (!/\btest\s+booking\b/i.test(text)) return null;
  const today = dayKeyIn(now, zone);
  const day = /\btoday\b/i.test(text) ? today : addDays(today, 1);
  let start = "12:00";
  const m = /\b(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)\b/i.exec(text);
  if (m) {
    let h = Number(m[1]) % 12;
    if ((m[3] ?? "").toLowerCase() === "pm") h += 12;
    const min = Math.min(59, Number(m[2] ?? "0"));
    start = `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
  } else if (/\b(noon|midday)\b/i.test(text)) start = "12:00";
  return { day, start };
}

/** What her assistant texts back once the test booking is in. */
export function testBookingText(when: string, removedAt: string): string {
  return `Done! I've put a test booking in your Calendar for ${when}, for 1 hour. It's only a test, so no client is texted, and I'll take it out at ${removedAt}. Open Bookaah and tap Calendar to see it.`;
}

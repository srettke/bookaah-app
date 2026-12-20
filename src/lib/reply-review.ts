/**
 * Her feedback on her assistant's replies (owner's request, 20 Dec 2026): which replies to offer
 * for checking, how her feedback becomes examples for her own assistant, and what Grok is asked
 * when it writes her style note. Her feedback only ever changes her own assistant.
 */
import type { ToneExample } from "./app-types";

/** Replies offered in one check. */
export const REVIEW_COUNT = 3;
/** Only replies from the last week are offered. */
export const REVIEW_DAYS = 7;
/** Her newest pieces of feedback her assistant uses; older ones are removed. */
export const MAX_LEARNED = 10;
/** New corrections before the style note is rewritten outside a check. */
export const STYLE_NOTE_EVERY = 3;
/** The longest style note. */
export const STYLE_NOTE_MAX = 240;

const HOUR_MS = 60 * 60 * 1000;
/** She texted the client herself this soon after her assistant's reply. */
const JUMPED_IN_MS = 6 * HOUR_MS;
/** The client hasn't answered for this long. */
const QUIET_MS = 12 * HOUR_MS;

export type ReviewMessage = {
  id: string;
  client_id: string;
  direction: string;
  sender: string;
  from_grok: boolean;
  body: string;
  booking_id: string | null;
  created_at: string;
};

export type ReviewWhy = "jumped_in" | "hand_over" | "quiet" | "booked";

export type ReviewItem = {
  messageId: string;
  clientId: string;
  clientText: string;
  aiText: string;
  why: ReviewWhy;
  at: string;
};

const SCORE: Record<ReviewWhy, number> = { jumped_in: 4, hand_over: 3, quiet: 2, booked: 1 };

/** Why a reply is worth checking, or null when it isn't. */
function whyCheck(reply: ReviewMessage, after: ReviewMessage[], now: Date): ReviewWhy | null {
  const at = new Date(reply.created_at).getTime();
  const herself = after.some(
    (m) =>
      m.direction === "out" &&
      m.sender === "user" &&
      new Date(m.created_at).getTime() - at <= JUMPED_IN_MS,
  );
  if (herself) return "jumped_in";
  if (reply.body.trim().startsWith("I’ll get back to you shortly")) return "hand_over";
  if (reply.booking_id) return "booked";
  const answered = after.some((m) => m.direction === "in");
  if (!answered && now.getTime() - at >= QUIET_MS) return "quiet";
  return null;
}

/**
 * The replies most worth checking: ones she jumped in on, hand-overs, ones the client went quiet
 * after, and one that led to a booking. Only replies Grok wrote, from the last week, not checked
 * before, each from a different client, at most {@link REVIEW_COUNT}. Messages may come from any
 * clients; leave her own Me conversation out before calling.
 */
export function pickForReview(
  messages: ReviewMessage[],
  reviewed: ReadonlySet<string>,
  now: Date,
): ReviewItem[] {
  const since = now.getTime() - REVIEW_DAYS * 24 * HOUR_MS;
  const byClient = new Map<string, ReviewMessage[]>();
  for (const m of messages) {
    const list = byClient.get(m.client_id) ?? [];
    list.push(m);
    byClient.set(m.client_id, list);
  }
  const found: ReviewItem[] = [];
  for (const list of byClient.values()) {
    list.sort((a, b) => a.created_at.localeCompare(b.created_at));
    list.forEach((m, i) => {
      if (m.direction !== "out" || m.sender !== "ai" || !m.from_grok) return;
      if (reviewed.has(m.id) || new Date(m.created_at).getTime() < since) return;
      const before = list.slice(0, i).reverse();
      const asked = before.find((x) => x.direction === "in");
      if (!asked || !m.body.trim()) return;
      const why = whyCheck(m, list.slice(i + 1), now);
      if (!why) return;
      found.push({
        messageId: m.id,
        clientId: m.client_id,
        clientText: asked.body.trim(),
        aiText: m.body.trim(),
        why,
        at: m.created_at,
      });
    });
  }
  found.sort((a, b) => SCORE[b.why] - SCORE[a.why] || b.at.localeCompare(a.at));
  const picked: ReviewItem[] = [];
  const clients = new Set<string>();
  let booked = false;
  for (const item of found) {
    if (picked.length >= REVIEW_COUNT) break;
    if (clients.has(item.clientId)) continue;
    if (item.why === "booked" && booked) continue;
    picked.push(item);
    clients.add(item.clientId);
    if (item.why === "booked") booked = true;
  }
  return picked;
}

/** A reply without her signature (her working name added to the end), as she'd edit it. */
export function unsigned(body: string, workingName: string, signatureOn: boolean): string {
  const text = body.trim();
  const name = workingName.trim();
  if (!signatureOn || !name) return text;
  return text.endsWith(` ${name}`) ? text.slice(0, -(name.length + 1)).trim() : text;
}

export type FeedbackRow = {
  client_text: string;
  ai_text: string;
  her_text: string;
  verdict: string;
  created_at: string;
};

/** Her newest feedback as examples for her assistant: her own words, or the reply she approved. */
export function learnedExamples(rows: FeedbackRow[]): ToneExample[] {
  return [...rows]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, MAX_LEARNED)
    .map((r) => ({
      client: r.client_text.trim(),
      reply: (r.verdict === "edited" ? r.her_text : r.ai_text).trim(),
    }))
    .filter((e) => e.client && e.reply);
}

/** A line of hers that changes nothing isn't a correction. */
export function isChange(aiText: string, herText: string): boolean {
  const flat = (s: string) => s.trim().replace(/\s+/g, " ");
  return flat(herText) !== "" && flat(herText) !== flat(aiText);
}

/** What Grok is asked when it writes her style note. */
export function styleNotePrompt(
  rows: FeedbackRow[],
  currentNote: string,
  workingName: string,
): string {
  const name = workingName.trim() || "the provider";
  const lines = [...rows]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, MAX_LEARNED)
    .map((r) =>
      r.verdict === "edited"
        ? `Client: ${r.client_text}\nAssistant wrote: ${r.ai_text}\n${name} would say: ${r.her_text}`
        : `Client: ${r.client_text}\n${name} approved: ${r.ai_text}`,
    );
  return [
    `${name} checked her assistant's text replies to clients. Below are her corrections and the replies she approved.`,
    `Write a short style note for her assistant: one or two sentences, under ${STYLE_NOTE_MAX} characters, on how ${name} likes replies written (length, tone, words she uses or avoids, how she ends a text).`,
    "Style only: never include prices, times, days, services, places, names or phone numbers.",
    currentNote.trim()
      ? `Her current note, which she may have written herself (keep what still fits): ${currentNote.trim()}`
      : "",
    "Use the style_note tool.",
    "",
    ...lines.flatMap((l) => [l, ""]),
  ]
    .filter((l, i, all) => l !== "" || all[i - 1] !== "")
    .join("\n")
    .trim();
}

/** Grok's one tool for the style note. */
export const STYLE_NOTE_TOOL = {
  type: "function",
  function: {
    name: "style_note",
    description: "Save the style note for her assistant.",
    parameters: {
      type: "object",
      properties: {
        note: { type: "string", description: `Under ${STYLE_NOTE_MAX} characters, style only.` },
      },
      required: ["note"],
    },
  },
} as const;

/** Grok's note, tidied to one line, or null when there isn't one. */
export function readStyleNote(args: unknown): string | null {
  const note =
    args && typeof args === "object" && "note" in args && typeof args.note === "string"
      ? args.note
      : "";
  const flat = note.replace(/\s+/g, " ").trim();
  return flat ? flat.slice(0, STYLE_NOTE_MAX) : null;
}

/**
 * Deposit rules (owner's request, 12 Dec 2026): she chooses which bookings need a deposit (all,
 * outcalls, over a price, or clients of a colour), and how much ($ or % per rule). Bookaah never
 * touches the money: the client is texted her PayID and pays her directly; when they say it's paid,
 * she checks her bank and accepts.
 */
import type { Colour } from "./traffic-light";

export type DepositApplies = "all" | "outcall" | "over" | "colour";

export interface DepositRule {
  id: string;
  applies: DepositApplies;
  /** For "colour". */
  colour: Colour;
  /** For "over": bookings priced above this. */
  over_cents: number;
  amount_type: "dollar" | "percent";
  /** Cents for "dollar", whole percent for "percent". */
  amount: number;
}

const COLOURS: Colour[] = ["green", "orange", "red", "grey"];

export function parseDepositRules(v: unknown): DepositRule[] {
  if (!Array.isArray(v)) return [];
  const out: DepositRule[] = [];
  for (const raw of v) {
    if (!raw || typeof raw !== "object") continue;
    const r = raw as Record<string, unknown>;
    const applies = ["all", "outcall", "over", "colour"].includes(String(r["applies"]))
      ? (r["applies"] as DepositApplies)
      : null;
    const amount = Number(r["amount"]);
    if (!applies || !Number.isFinite(amount) || amount <= 0) continue;
    out.push({
      id: typeof r["id"] === "string" && r["id"] ? r["id"] : `d${out.length + 1}`,
      applies,
      colour: COLOURS.includes(r["colour"] as Colour) ? (r["colour"] as Colour) : "red",
      over_cents: Math.max(0, Math.round(Number(r["over_cents"]) || 0)),
      amount_type: r["amount_type"] === "percent" ? "percent" : "dollar",
      amount: Math.round(amount),
    });
    if (out.length >= 10) break;
  }
  return out;
}

function ruleMatches(
  r: DepositRule,
  b: { price_cents: number; kind: string; colour: Colour },
): boolean {
  if (r.applies === "all") return true;
  if (r.applies === "outcall") return b.kind === "outcall";
  if (r.applies === "over") return b.price_cents > r.over_cents;
  return b.colour === r.colour;
}

/** The deposit a booking needs, in cents (whole dollars), or null. The largest matching rule wins. */
export function depositFor(
  rules: readonly DepositRule[],
  b: { price_cents: number; kind: string; colour: Colour },
): number | null {
  let best: number | null = null;
  for (const r of rules) {
    if (!ruleMatches(r, b)) continue;
    const cents =
      r.amount_type === "percent"
        ? Math.round((b.price_cents * r.amount) / 100 / 100) * 100
        : Math.round(r.amount / 100) * 100;
    if (cents > 0 && (best === null || cents > best)) best = cents;
  }
  return best;
}

/** How a rule reads in Settings. */
export function ruleLabel(r: DepositRule): string {
  const amount = r.amount_type === "percent" ? `${r.amount}%` : `$${Math.round(r.amount / 100)}`;
  const who =
    r.applies === "all"
      ? "every booking"
      : r.applies === "outcall"
        ? "outcalls"
        : r.applies === "over"
          ? `bookings over $${Math.round(r.over_cents / 100)}`
          : `${r.colour} clients`;
  return `${amount} deposit for ${who}`;
}

const dollars = (cents: number) => `$${Math.round(cents / 100)}`;

/** What the client is texted: the amount and her PayID, in her voice. */
export function depositAskText(o: {
  amountCents: number;
  payid: string;
  payidName: string;
  when: string;
}): string {
  const name = o.payidName.trim() ? ` (${o.payidName.trim()})` : "";
  return `To lock in ${o.when} I just need a ${dollars(o.amountCents)} deposit to my PayID ${o.payid.trim()}${name}. Let me know once it's sent x`;
}

/** The client saying they've paid. */
export function saysPaid(body: string): boolean {
  return /\b(paid|sent|transferred|done|deposit(?:'s| is)? in|just sent|sent it|payment made)\b/i.test(
    body,
  );
}

export function depositNoticeText(
  kind: "asked" | "paid",
  who: string,
  when: string,
  amountCents: number,
): string {
  return kind === "asked"
    ? `${who} wants ${when} and needs a ${dollars(amountCents)} deposit, so I've texted your PayID. I'll tell you when they say it's paid.`
    : `${who} says the ${dollars(amountCents)} deposit for ${when} is paid. Check your bank, then reply ACCEPT to lock it in, or DECLINE.`;
}

/** Her one-word answer to a booking waiting for her OK. */
export function readApproval(body: string): "accept" | "decline" | "deposit" | null {
  const words = body
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .split(/\s+/)
    .filter(
      (w) => w && !["please", "pls", "it", "thanks", "x", "xx", "ok", "the", "booking"].includes(w),
    );
  if (words.length !== 1) return null;
  const w = words[0];
  if (w === "accept" || w === "accepted" || w === "approve") return "accept";
  if (w === "decline" || w === "declined" || w === "reject") return "decline";
  if (w === "deposit") return "deposit";
  return null;
}

/**
 * Payments (owner's request, 12 Dec 2026), through Stripe: a sign-up payment for the number and
 * the first week, top-ups, and auto top-up from the saved card. The prices, what Stripe is
 * asked for, the webhook signature check and when an auto top-up is due are all here, pure, so
 * they're tested; the calls themselves are in payments.server.ts.
 */

export type PaymentKind = "signup" | "topup" | "auto";

/**
 * Test prices (owner's request, 12 Dec 2026): a tenth of the real prices ($20 to start), and no
 * number is ordered after a sign-up, so testing real payments doesn't buy numbers from Mobile
 * Message ($110 each). The sign-up still gets its messages. Set to false for the real prices.
 */
export const PAYMENT_TRIAL = false;

/**
 * Packs (owner's decision, 13 Dec 2026): the bigger the pack, the cheaper each message. Every
 * pack can be bought at any time; the sign-up is the 1,000 pack with the dedicated number free.
 * Credits never expire (they did after 7 days until 13 Dec 2026). Everything on screen and in
 * texts takes its prices from here.
 */
export type PackId = "p1000" | "p400" | "p100";
export type Pack = { id: PackId; cents: number; credits: number };
const scale = (cents: number) => (PAYMENT_TRIAL ? cents / 10 : cents);
export const PACKS: readonly Pack[] = [
  { id: "p1000", cents: scale(20000), credits: 1000 },
  { id: "p400", cents: scale(10000), credits: 400 },
  { id: "p100", cents: scale(3000), credits: 100 },
];
/**
 * Sign-up (owner's decision, 14 Dec 2026): $129 for her dedicated number and 250 messages, shown
 * as $249 in value. After that she tops up with the packs above.
 */
export const SIGNUP_PACK: Pack = { id: "p1000", cents: scale(12900), credits: 250 };
export const SIGNUP_VALUE_CENTS = scale(24900);
/** What auto top-up buys unless she picks another pack. */
export const DEFAULT_AUTO_PACK: PackId = "p400";

export function packOf(id: string | null | undefined): Pack {
  return PACKS.find((p) => p.id === id) ?? PACKS.find((p) => p.id === DEFAULT_AUTO_PACK)!;
}
export function isPackId(id: unknown): id is PackId {
  return PACKS.some((p) => p.id === id);
}

export const SIGNUP_CENTS = SIGNUP_PACK.cents;
export const SIGNUP_CREDITS = SIGNUP_PACK.credits;
/** "20c" */
export function perMessage(pack: Pack): string {
  const c = pack.cents / pack.credits;
  return Number.isInteger(c) ? `${c}c` : `${c.toFixed(1)}c`;
}
/** The best price of one message, as written everywhere ("from 20c a message"). */
export const PER_MESSAGE = perMessage(PACKS[0]!);
/** "1,000" */
export const count = (n: number) => n.toLocaleString("en-AU");
/** "$100 for 400 messages" */
export function packLine(pack: Pack): string {
  return `${dollars(pack.cents)} for ${count(pack.credits)} messages`;
}
/** "$200 for 1,000, $100 for 400 or $30 for 100" */
export const PACKS_LINE = PACKS.map((p) => `${dollars(p.cents)} for ${count(p.credits)}`)
  .join(", ")
  .replace(/, ([^,]*)$/, " or $1");
/** "$129 to start (valued at $249): your own number and 250 messages" */
export const SIGNUP_LINE = `${dollars(SIGNUP_PACK.cents)} to start (valued at ${dollars(SIGNUP_VALUE_CENTS)}): your own number and ${count(SIGNUP_PACK.credits)} messages`;
/** Whether a paid sign-up orders her number. */
export const ISSUE_NUMBERS = !PAYMENT_TRIAL;

/** "$200", "$10". */
export function dollars(cents: number): string {
  return `$${(cents / 100).toFixed(cents % 100 === 0 ? 0 : 2)}`;
}
/** Auto top-up runs at this many credits left, as the low-credit warning does. */
export const AUTO_TOPUP_AT_CREDITS = 100;
/** After a declined auto top-up, it waits this long before trying the card again. */
export const AUTO_TOPUP_RETRY_MS = 24 * 60 * 60 * 1000;

export function productName(kind: PaymentKind, pack: Pack): string {
  return kind === "signup"
    ? `Bookaah start: ${count(pack.credits)} messages, a free dedicated number and your AI assistant`
    : `Bookaah ${kind === "auto" ? "auto top-up" : "top-up"}: ${count(pack.credits)} messages`;
}

/** What every payment screen says (scope 12: credits and zero-balance reminders). */
export const PAYMENT_TERMS =
  "Your messages never expire. Reminders for booked clients still send at zero and come off your next top-up. Prices in AUD, including GST.";

export function autoTopupRule(pack: Pack): string {
  return `Charges your saved card ${dollars(pack.cents)} for ${count(pack.credits)} messages when you're down to ${AUTO_TOPUP_AT_CREDITS} credits. Switch it off any time.`;
}

/** Where Stripe sends her back to. Only Bookaah's own addresses; anything else gets bookaah.com. */
export function returnOrigin(origin: string | undefined): string {
  const ok = [
    /^https:\/\/bookaah\.com$/,
    /^https:\/\/www\.bookaah\.com$/,
    /^https:\/\/bookaah-app\.[a-z0-9-]+\.workers\.dev$/,
    /^http:\/\/localhost:\d+$/,
  ];
  return origin && ok.some((r) => r.test(origin)) ? origin : "https://bookaah.com";
}

/** Stripe takes form fields, with nested keys written like line_items[0][price_data][currency]. */
export function formBody(params: Record<string, string | number | boolean | undefined>): string {
  const out = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined) out.append(k, String(v));
  return out.toString();
}

/** The Checkout page for a sign-up or a top-up. The card is saved for later top-ups. */
export function checkoutParams(
  kind: "signup" | "topup",
  pack: Pack,
  customer: string,
  paymentId: string,
  origin: string,
): Record<string, string | number> {
  const back = returnOrigin(origin);
  return {
    mode: "payment",
    customer,
    client_reference_id: paymentId,
    "line_items[0][quantity]": 1,
    "line_items[0][price_data][currency]": "aud",
    "line_items[0][price_data][unit_amount]": pack.cents,
    "line_items[0][price_data][product_data][name]": productName(kind, pack),
    "payment_intent_data[setup_future_usage]": "off_session",
    "payment_intent_data[metadata][payment_id]": paymentId,
    "payment_intent_data[metadata][kind]": kind,
    "metadata[payment_id]": paymentId,
    "metadata[kind]": kind,
    "custom_text[submit][message]": PAYMENT_TERMS,
    // Bookaah is the seller (Terms), not Stripe: new Stripe accounts start with Managed Payments
    // on, which also refuses custom_text.
    "managed_payments[enabled]": "false",
    success_url: `${back}/app?paid={CHECKOUT_SESSION_ID}`,
    cancel_url: `${back}/app?paid=cancelled`,
  };
}

/** A charge to the saved card, made while she's away (auto top-up). */
export function autoChargeParams(
  pack: Pack,
  customer: string,
  paymentMethod: string,
  paymentId: string,
): Record<string, string | number | boolean> {
  return {
    amount: pack.cents,
    currency: "aud",
    customer,
    payment_method: paymentMethod,
    off_session: true,
    confirm: true,
    description: productName("auto", pack),
    "metadata[payment_id]": paymentId,
    "metadata[kind]": "auto",
  };
}

export function cardLabel(brand: string | null | undefined, last4: string | null | undefined) {
  if (!last4) return "";
  const name = brand
    ? brand === "amex"
      ? "Amex"
      : brand.charAt(0).toUpperCase() + brand.slice(1)
    : "Card";
  return `${name} ending ${last4}`;
}

/** Whether her account should be topped up from the saved card now. */
export function autoTopupDue(
  a: {
    credits: number;
    bookaah_number: string | null;
    stripe_customer_id: string | null;
    stripe_payment_method: string | null;
    auto_topup_failed_at: string | null;
  },
  autoTopupOn: boolean,
  now: Date,
): boolean {
  if (!autoTopupOn || !a.bookaah_number || !a.stripe_customer_id || !a.stripe_payment_method)
    return false;
  if (a.auto_topup_failed_at) {
    const failed = new Date(a.auto_topup_failed_at).getTime();
    if (now.getTime() - failed < AUTO_TOPUP_RETRY_MS) return false;
  }
  return a.credits <= AUTO_TOPUP_AT_CREDITS;
}

const enc = new TextEncoder();

function hex(buf: ArrayBuffer): string {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function sameText(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** The v1 signature Stripe puts on a webhook: HMAC-SHA256 of "timestamp.body". */
export async function stripeSignature(secret: string, timestamp: string, body: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return hex(await crypto.subtle.sign("HMAC", key, enc.encode(`${timestamp}.${body}`)));
}

/** Checks a Stripe-Signature header, allowing 5 minutes of clock difference. */
export async function stripeSignatureOk(
  secret: string,
  header: string | null,
  body: string,
  nowSeconds: number,
): Promise<boolean> {
  if (!secret || !header) return false;
  const parts = header.split(",").map((p) => p.trim().split("="));
  const t = parts.find(([k]) => k === "t")?.[1];
  const sigs = parts.filter(([k]) => k === "v1").map(([, v]) => v ?? "");
  if (!t || !/^\d+$/.test(t) || sigs.length === 0) return false;
  if (Math.abs(nowSeconds - Number(t)) > 300) return false;
  const want = await stripeSignature(secret, t, body);
  return sigs.some((s) => sameText(s, want));
}

/** The words on a payment in her history. */
export function paymentLine(p: {
  kind: string;
  amount_cents: number;
  status: string;
  credits?: number | null;
}): string {
  const n = p.credits ? `${count(p.credits)} messages` : "";
  const what =
    p.kind === "signup"
      ? `Start: ${n || `${count(SIGNUP_CREDITS)} messages`}`
      : `${p.kind === "auto" ? "Auto top-up" : "Top-up"}${n ? `: ${n}` : ""}`;
  const status =
    p.status === "paid" ? "" : p.status === "failed" ? " · didn’t go through" : " · waiting";
  return `${what} · ${dollars(p.amount_cents)}${status}`;
}

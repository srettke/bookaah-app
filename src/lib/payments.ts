/**
 * Payments (owner's request, 12 Dec 2026), through Stripe: a sign-up payment for the number and
 * the first week, top-ups, and auto top-up from the saved card. The prices, what Stripe is
 * asked for, the webhook signature check and when an auto top-up is due are all here, pure, so
 * they're tested; the calls themselves are in payments.server.ts.
 */

import { FIRST_WEEK_CREDITS } from "./number-order";

export type PaymentKind = "signup" | "topup" | "auto";

/**
 * Test prices (owner's request, 12 Dec 2026): $20 to start and $10 a top-up, and no number is
 * ordered after a sign-up, so testing real payments doesn't buy numbers from Mobile Message ($110
 * each). The sign-up still gets its messages and 7 days. Set to false for the real prices.
 */
export const PAYMENT_TRIAL = false;

/**
 * Sign-up: 20c a message (owner's decision, 13 Dec 2026; it was 10c), so $200 is 1,000 messages for
 * 7 days, with the dedicated number free. A top-up is $100 for 500 messages and a fresh 7 days.
 * Everything on screen and in texts takes the price from here.
 */
export const SIGNUP_CENTS = PAYMENT_TRIAL ? 2000 : 20000;
export const SIGNUP_CREDITS = FIRST_WEEK_CREDITS;
export const PACK_CENTS = PAYMENT_TRIAL ? 1000 : 10000;
export const TOPUP_CENTS = PACK_CENTS;
export const PACK_CREDITS = 500;
/** The price of one message, as written everywhere. */
export const PER_MESSAGE = "20c";
/** "1,000" */
export const count = (n: number) => n.toLocaleString("en-AU");
/** Whether a paid sign-up orders her number. */
export const ISSUE_NUMBERS = !PAYMENT_TRIAL;

/** "$200", "$10". */
export function dollars(cents: number): string {
  return `$${(cents / 100).toFixed(cents % 100 === 0 ? 0 : 2)}`;
}
/** Auto top-up runs at this many credits left, as the low-credit warning does. */
export const AUTO_TOPUP_AT_CREDITS = 100;
/** ...or this close to the end of the 7 days. */
export const AUTO_TOPUP_BEFORE_END_MS = 60 * 60 * 1000;
/** After a declined auto top-up, it waits this long before trying the card again. */
export const AUTO_TOPUP_RETRY_MS = 24 * 60 * 60 * 1000;

export function priceOf(kind: PaymentKind): number {
  return kind === "signup" ? SIGNUP_CENTS : TOPUP_CENTS;
}

export function productName(kind: PaymentKind): string {
  return kind === "signup"
    ? `Bookaah start: ${count(SIGNUP_CREDITS)} messages, a free dedicated number and your AI assistant`
    : `Bookaah top-up: ${count(PACK_CREDITS)} credits and 7 days`;
}

/** What every payment screen says (scope 12: credit expiry and zero-balance reminders). */
export const PAYMENT_TERMS =
  "Messages last 7 days from your latest purchase or until they're used, whichever comes first, and unused messages expire. Reminders for booked clients still send at zero and come off your next top-up. Prices in AUD, including GST.";

export const AUTO_TOPUP_RULE = `Charges your saved card ${dollars(TOPUP_CENTS)} when you're down to 100 credits or your 7 days are about to end. Switch it off any time.`;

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
    "line_items[0][price_data][unit_amount]": priceOf(kind),
    "line_items[0][price_data][product_data][name]": productName(kind),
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
  customer: string,
  paymentMethod: string,
  paymentId: string,
): Record<string, string | number | boolean> {
  return {
    amount: TOPUP_CENTS,
    currency: "aud",
    customer,
    payment_method: paymentMethod,
    off_session: true,
    confirm: true,
    description: productName("auto"),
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
    period_ends_at: string | null;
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
  if (a.credits <= AUTO_TOPUP_AT_CREDITS) return true;
  if (!a.period_ends_at) return false;
  return new Date(a.period_ends_at).getTime() - now.getTime() <= AUTO_TOPUP_BEFORE_END_MS;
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
export function paymentLine(p: { kind: string; amount_cents: number; status: string }): string {
  const what =
    p.kind === "signup"
      ? `Start: ${count(SIGNUP_CREDITS)} messages`
      : p.kind === "auto"
        ? "Auto top-up"
        : "Top-up";
  const status =
    p.status === "paid" ? "" : p.status === "failed" ? " · didn’t go through" : " · waiting";
  return `${what} · ${dollars(p.amount_cents)}${status}`;
}

/**
 * Talking to Stripe (server only): Checkout pages for the sign-up and top-ups, settling
 * a paid page, charging the saved card for auto top-up, and the webhook's events. The secret key
 * is the Worker secret STRIPE_SECRET_KEY; a test key (sk_test_…) means no real money moves.
 * A payment is applied once, by the apply_payment database function, however many times Stripe
 * or the app reports it.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";
import { HER_FIELDS, alertHer } from "./booking-jobs.server";
import { welcomeFor } from "./me.server";
import { orderNumberFor } from "./number.server";
import { emailOwnerPaid } from "./owner-email.server";
import { textNumberReady, textPaidWelcome, textReferrer } from "./onboarding.server";
import {
  autoChargeParams,
  autoTopupDue,
  cardLabel,
  checkoutParams,
  formBody,
  ISSUE_NUMBERS,
  packOf,
  SIGNUP_PACK,
  type PackId,
  type PaymentKind,
} from "./payments";

type Admin = SupabaseClient<Database>;

const STRIPE_API = "https://api.stripe.com/v1";

function secretKey(): string {
  return process.env["STRIPE_SECRET_KEY"]?.trim() ?? "";
}

export function paymentsOn(): boolean {
  return /^(sk|rk)_(test|live)_/.test(secretKey());
}

export function paymentsTestMode(): boolean {
  return /^(sk|rk)_test_/.test(secretKey());
}

type StripeAnswer = { ok: boolean; status: number; body: Record<string, unknown> };

async function stripe(
  method: "GET" | "POST",
  path: string,
  params: Record<string, string | number | boolean | undefined> = {},
  idempotencyKey?: string,
): Promise<StripeAnswer> {
  const body = formBody(params);
  const url = method === "GET" && body ? `${STRIPE_API}${path}?${body}` : `${STRIPE_API}${path}`;
  const headers: Record<string, string> = { Authorization: `Bearer ${secretKey()}` };
  if (method === "POST") headers["Content-Type"] = "application/x-www-form-urlencoded";
  if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey;
  try {
    const res = await fetch(url, {
      method,
      headers,
      body: method === "POST" ? body : null,
      signal: AbortSignal.timeout(30_000),
    });
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) {
      const err = (json["error"] ?? {}) as Record<string, unknown>;
      console.error(`Stripe ${method} ${path} [${res.status}]: ${String(err["message"] ?? "")}`);
    }
    return { ok: res.ok, status: res.status, body: json };
  } catch (e) {
    console.error(`Stripe ${method} ${path}: ${e instanceof Error ? e.message : e}`);
    return { ok: false, status: 599, body: {} };
  }
}

const str = (v: unknown): string => (typeof v === "string" ? v : "");
const obj = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" ? (v as Record<string, unknown>) : {};

/** Her Stripe customer, made the first time she pays. */
async function customerFor(admin: Admin, userId: string): Promise<string | null> {
  const { data: account } = await admin
    .from("accounts")
    .select("stripe_customer_id")
    .eq("user_id", userId)
    .maybeSingle();
  if (!account) return null;
  if (account.stripe_customer_id) return account.stripe_customer_id;
  const { data: her } = await admin
    .from("profiles")
    .select("working_name, primary_mobile")
    .eq("id", userId)
    .maybeSingle();
  const made = await stripe(
    "POST",
    "/customers",
    {
      name: her?.working_name || undefined,
      phone: her?.primary_mobile || undefined,
      "metadata[user_id]": userId,
    },
    `customer-${userId}`,
  );
  const id = str(made.body["id"]);
  if (!id) return null;
  await admin
    .from("accounts")
    .update({ stripe_customer_id: id })
    .eq("user_id", userId)
    .is("stripe_customer_id", null);
  const { data: again } = await admin
    .from("accounts")
    .select("stripe_customer_id")
    .eq("user_id", userId)
    .maybeSingle();
  return again?.stripe_customer_id ?? id;
}

export type CheckoutResult = { url: string } | { error: "off" | "paid" | "no_number" | "failed" };

/** A Stripe Checkout page for her sign-up or a top-up. */
export async function startCheckoutFor(
  admin: Admin,
  userId: string,
  kind: "signup" | "topup",
  origin: string,
  packId?: PackId,
): Promise<CheckoutResult> {
  if (!paymentsOn()) return { error: "off" };
  const { data: account } = await admin
    .from("accounts")
    .select("signup_paid_at, bookaah_number")
    .eq("user_id", userId)
    .maybeSingle();
  if (!account) return { error: "failed" };
  if (kind === "signup" && (account.signup_paid_at || account.bookaah_number))
    return { error: "paid" };
  if (kind === "topup" && !account.bookaah_number && (ISSUE_NUMBERS || !account.signup_paid_at))
    return { error: "no_number" };

  const pack = kind === "signup" ? SIGNUP_PACK : packOf(packId);
  const customer = await customerFor(admin, userId);
  if (!customer) return { error: "failed" };
  const { data: payment, error } = await admin
    .from("payments")
    .insert({ user_id: userId, kind, amount_cents: pack.cents, credits: pack.credits })
    .select("id")
    .single();
  if (error || !payment) {
    console.error("Payment not started", error?.message);
    return { error: "failed" };
  }
  const session = await stripe(
    "POST",
    "/checkout/sessions",
    checkoutParams(kind, pack, customer, payment.id, origin),
    `checkout-${payment.id}`,
  );
  const url = str(session.body["url"]);
  const sessionId = str(session.body["id"]);
  if (!url || !sessionId) {
    // Stripe's own reason, so a refused page can be put right.
    const reason = str(obj(session.body["error"])["message"]).slice(0, 300);
    await admin
      .from("payments")
      .update({
        status: "failed",
        error: `checkout_${session.status}${reason ? `: ${reason}` : ""}`,
      })
      .eq("id", payment.id);
    return { error: "failed" };
  }
  await admin.from("payments").update({ stripe_session_id: sessionId }).eq("id", payment.id);
  return { url };
}

/** Saves the card she paid with, for top-ups. */
async function saveCard(admin: Admin, userId: string, intent: Record<string, unknown>) {
  const method = obj(intent["payment_method"]);
  const methodId = str(method["id"]) || str(intent["payment_method"]);
  if (!methodId) return;
  const card = obj(method["card"]);
  await admin
    .from("accounts")
    .update({
      stripe_payment_method: methodId,
      card_label: cardLabel(str(card["brand"]), str(card["last4"])),
    })
    .eq("user_id", userId);
}

/**
 * Applies a paid payment once (its credits go on straight away, sign-up included); after a
 * sign-up, texts her where to start and gets her number.
 */
async function applyPaid(admin: Admin, paymentId: string, userId: string, intentId: string) {
  const { data: kind, error } = await admin.rpc("apply_payment", {
    p_payment: paymentId,
    p_intent: intentId,
  });
  if (error) {
    console.error("Payment not applied", error.message);
    return;
  }
  if (kind !== "signup") return;
  // Straight after paying, before the number (which can take a while): how to get started.
  try {
    await textPaidWelcome(admin, userId);
  } catch (e) {
    console.error("Paid text not sent", e instanceof Error ? e.message : e);
  }
  // Whoever invited her gets their free messages (apply_payment added them) and is told.
  try {
    await textReferrer(admin, userId);
  } catch (e) {
    console.error("Referral text not sent", e instanceof Error ? e.message : e);
  }
  if (ISSUE_NUMBERS) {
    const result = await orderNumberFor(userId);
    if (result.status === "active") await numberIssued(admin, userId);
  }
  // apply_payment answers "signup" only the first time, so the owner hears once per payment.
  await emailOwnerPaid(admin, paymentId, userId);
}

/** Her number came through: her assistant says hello from it, and Bookaah tells her it's ready. */
export async function numberIssued(admin: Admin, userId: string): Promise<void> {
  try {
    await welcomeFor(admin, userId);
  } catch (e) {
    console.error("Welcome text not sent", e instanceof Error ? e.message : e);
  }
  try {
    await textNumberReady(admin, userId);
  } catch (e) {
    console.error("Number ready text not sent", e instanceof Error ? e.message : e);
  }
}

export type SettleResult = { status: "paid" | "waiting" | "failed"; kind: PaymentKind | null };

/**
 * Settles a Checkout page: if Stripe says it's paid, saves her card and applies the payment.
 * Called by the webhook and when she comes back to the app, whichever is first.
 */
export async function settleCheckout(
  admin: Admin,
  sessionId: string,
  onlyFor?: string,
): Promise<SettleResult> {
  const { data: payment } = await admin
    .from("payments")
    .select("id, user_id, kind, status, applied_at")
    .eq("stripe_session_id", sessionId)
    .maybeSingle();
  if (!payment || (onlyFor && payment.user_id !== onlyFor)) return { status: "failed", kind: null };
  const kind = payment.kind as PaymentKind;
  if (payment.applied_at) return { status: "paid", kind };

  const session = await stripe("GET", `/checkout/sessions/${encodeURIComponent(sessionId)}`, {
    "expand[]": "payment_intent.payment_method",
  });
  if (!session.ok) return { status: "waiting", kind };
  const paid = str(session.body["payment_status"]) === "paid";
  const state = str(session.body["status"]);
  if (!paid) {
    if (state === "expired") {
      await admin
        .from("payments")
        .update({ status: "failed", error: "expired" })
        .eq("id", payment.id)
        .is("applied_at", null);
      return { status: "failed", kind };
    }
    return { status: "waiting", kind };
  }
  const intent = obj(session.body["payment_intent"]);
  await saveCard(admin, payment.user_id, intent);
  await applyPaid(admin, payment.id, payment.user_id, str(intent["id"]));
  return { status: "paid", kind };
}

/** Tops up, from the saved card, every account with auto top-up on that's due. */
export async function runAutoTopups(admin: Admin, now: Date): Promise<void> {
  if (!paymentsOn()) return;
  const { data: accounts } = await admin
    .from("accounts")
    .select(
      "user_id, credits, bookaah_number, stripe_customer_id, stripe_payment_method, auto_topup_failed_at",
    )
    .not("stripe_payment_method", "is", null)
    .eq("number_status", "active")
    .lte("credits", 100)
    .limit(50);
  for (const a of accounts ?? []) {
    const { data: her } = await admin
      .from("profiles")
      .select(`${HER_FIELDS}, auto_topup, auto_topup_pack`)
      .eq("id", a.user_id)
      .maybeSingle();
    if (!her || !autoTopupDue(a, her.auto_topup, now)) continue;
    const pack = packOf(her.auto_topup_pack);
    // Claimed first: only one auto top-up can be waiting per account.
    const { data: payment, error } = await admin
      .from("payments")
      .insert({ user_id: a.user_id, kind: "auto", amount_cents: pack.cents, credits: pack.credits })
      .select("id")
      .single();
    if (error || !payment) continue;
    const charge = await stripe(
      "POST",
      "/payment_intents",
      autoChargeParams(pack, a.stripe_customer_id ?? "", a.stripe_payment_method ?? "", payment.id),
      `auto-${payment.id}`,
    );
    const intentId = str(charge.body["id"]);
    if (intentId) {
      await admin.from("payments").update({ stripe_payment_intent: intentId }).eq("id", payment.id);
    }
    if (str(charge.body["status"]) === "succeeded") {
      await applyPaid(admin, payment.id, a.user_id, intentId);
      continue;
    }
    // Declined, or the bank wants her to confirm: she tops up herself from the app.
    const err = obj(charge.body["error"]);
    await admin
      .from("payments")
      .update({
        status: "failed",
        error: str(err["code"]) || str(charge.body["status"]) || "declined",
      })
      .eq("id", payment.id);
    await admin
      .from("accounts")
      .update({ auto_topup_failed_at: now.toISOString() })
      .eq("user_id", a.user_id);
    const text =
      "Bookaah: your auto top-up didn't go through. Open Bookaah and tap Top up to keep your texts and assistant going.";
    await alertHer(
      admin,
      her,
      "credits",
      {
        title: "Top-up",
        body: text.replace(/^Bookaah: /, ""),
        url: "/app/settings",
        tag: "credits",
      },
      text,
    );
  }
}

/** What the webhook does with each event Stripe sends. */
export async function handleStripeEvent(admin: Admin, event: Record<string, unknown>) {
  const type = str(event["type"]);
  const object = obj(obj(event["data"])["object"]);
  if (
    type === "checkout.session.completed" ||
    type === "checkout.session.async_payment_succeeded" ||
    type === "checkout.session.expired" ||
    type === "checkout.session.async_payment_failed"
  ) {
    const id = str(object["id"]);
    if (id) await settleCheckout(admin, id);
    return;
  }
  const paymentId = str(obj(object["metadata"])["payment_id"]);
  if (!paymentId || str(obj(object["metadata"])["kind"]) !== "auto") return;
  const { data: payment } = await admin
    .from("payments")
    .select("id, user_id, applied_at")
    .eq("id", paymentId)
    .maybeSingle();
  if (!payment || payment.applied_at) return;
  if (type === "payment_intent.succeeded") {
    await applyPaid(admin, payment.id, payment.user_id, str(object["id"]));
  }
}

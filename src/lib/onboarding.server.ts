/**
 * Sends the texts in onboarding.ts to customers, from the sales number (paid by Bookaah, not her
 * credits), kept in a Sales conversation so a reply reaches the sales assistant. Each is claimed
 * in accounts.onboard_sent before it goes, so none goes twice. Runs every 5 minutes.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database, Json } from "@/integrations/supabase/types";
import { parseHours, parseTemplates } from "./app-types";
import { numberReadyText, onboardDue, PAID_TEXT, type OnboardFacts } from "./onboarding";
import { linkAskText, linkHowText } from "./profile-link-ask";
import { referralPaidText } from "./referrals";
import { sendSalesText } from "./sales.server";

type Admin = SupabaseClient<Database>;

const DAY = 24 * 60 * 60 * 1000;

/** Her Sales conversation (made if she hasn't got one), or null if she's replied STOP to it. */
async function leadFor(admin: Admin, userId: string, mobile: string) {
  await admin
    .from("sales_leads")
    .upsert(
      { phone: mobile, source: "Bookaah customer", status: "signed_up", user_id: userId },
      { onConflict: "phone", ignoreDuplicates: true },
    );
  const { data: lead } = await admin
    .from("sales_leads")
    .select("id, phone, status")
    .eq("phone", mobile)
    .maybeSingle();
  return lead && lead.status !== "opted_out" ? lead : null;
}

/** Claims a key in onboard_sent; false if it was claimed already. */
async function claim(admin: Admin, userId: string, key: string, countLast = true) {
  const { data } = await admin.rpc("claim_onboard", {
    p_user: userId,
    p_key: key,
    p_count_last: countLast,
  });
  return data === true;
}

const sentOf = (v: unknown): Record<string, string> =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, string>) : {};

/** Straight after she pays the sign-up: where to start (bookaah.com/start). Once. */
export async function textPaidWelcome(admin: Admin, userId: string): Promise<void> {
  const [{ data: account }, { data: profile }] = await Promise.all([
    admin.from("accounts").select("onboard_sent").eq("user_id", userId).maybeSingle(),
    admin.from("profiles").select("primary_mobile").eq("id", userId).maybeSingle(),
  ]);
  if (!account || !profile?.primary_mobile) return;
  const sent = sentOf(account.onboard_sent);
  const lead = await leadFor(admin, userId, profile.primary_mobile);
  if (!lead) return;
  // "paid" doesn't count towards the one-a-day spacing.
  if (sent["paid"] || !(await claim(admin, userId, "paid", false))) return;
  await sendSalesText(admin, lead, PAID_TEXT, "ai");
}

/** Tells her, from the sales number, that her Bookaah number is ready. Once. */
export async function textNumberReady(admin: Admin, userId: string): Promise<void> {
  const [{ data: account }, { data: profile }] = await Promise.all([
    admin.from("accounts").select("bookaah_number").eq("user_id", userId).maybeSingle(),
    admin.from("profiles").select("primary_mobile").eq("id", userId).maybeSingle(),
  ]);
  if (!account?.bookaah_number || !profile?.primary_mobile) return;
  const lead = await leadFor(admin, userId, profile.primary_mobile);
  if (!lead || !(await claim(admin, userId, "number_ready", false))) return;
  await sendSalesText(admin, lead, numberReadyText(account.bookaah_number), "ai");
}

/** Tells someone that a friend they invited has paid, and their free messages are in. */
export async function textReferrer(admin: Admin, friendId: string): Promise<void> {
  const { data: friend } = await admin
    .from("accounts")
    .select("referred_by, referral_credited_at")
    .eq("user_id", friendId)
    .maybeSingle();
  if (!friend?.referred_by || !friend.referral_credited_at) return;
  // Only just now: apply_payment answers "signup" once, but be sure it's this payment.
  if (Date.now() - new Date(friend.referral_credited_at).getTime() > 10 * 60 * 1000) return;
  const { data: them } = await admin
    .from("profiles")
    .select("primary_mobile")
    .eq("id", friend.referred_by)
    .maybeSingle();
  if (!them?.primary_mobile) return;
  const lead = await leadFor(admin, friend.referred_by, them.primary_mobile);
  if (lead) await sendSalesText(admin, lead, referralPaidText(), "ai");
}

export async function runOnboarding(admin: Admin, now: Date): Promise<void> {
  // Notes when credits run out, for the "we miss you" texts (a top-up clears it).
  await admin
    .from("accounts")
    .update({ out_of_credits_at: now.toISOString() })
    .eq("number_status", "active")
    .lte("credits", 0)
    .is("out_of_credits_at", null);

  const { data: accounts } = await admin
    .from("accounts")
    .select(
      "user_id, bookaah_number, signup_paid_at, credits, out_of_credits_at, onboard_sent, referral_code",
    )
    .or("signup_paid_at.not.is.null,bookaah_number.not.is.null")
    .limit(500);

  for (const a of accounts ?? []) {
    try {
      await onboardOne(admin, a, now);
    } catch (e) {
      console.error("Onboarding text failed", e instanceof Error ? e.message : e);
    }
  }
}

type AccountRow = {
  user_id: string;
  bookaah_number: string | null;
  signup_paid_at: string | null;
  credits: number;
  out_of_credits_at: string | null;
  onboard_sent: Json;
  referral_code: string | null;
};

async function onboardOne(admin: Admin, a: AccountRow, now: Date) {
  const userId = a.user_id;
  const { data: p } = await admin
    .from("profiles")
    .select(
      "id, primary_mobile, ai_on, welcome_sent_at, last_seen_at, templates, payid, assistant_pin_hash, weekly_hours, personal_link, working_name, assistant_name",
    )
    .eq("id", userId)
    .maybeSingle();
  if (!p?.primary_mobile) return;
  // They go on time, day or night (owner's decision, 13 Dec 2026).

  const numberAt = p.welcome_sent_at ? new Date(p.welcome_sent_at) : null;
  // No profile link to send clients who ask for photos: her assistant asks her for one, from her
  // own Bookaah number, once (owner's request, 14 Dec 2026).
  if (a.bookaah_number && numberAt && !p.personal_link.trim()) {
    const asked = sentOf(a.onboard_sent)["link_ask"];
    if (asked && !sentOf(a.onboard_sent)["link_how"]) {
      // She replied after the ask, but without a link: how to send it, once.
      const { data: reply } = await admin
        .from("messages")
        .select("id, clients!inner(is_me)")
        .eq("user_id", userId)
        .eq("direction", "in")
        .eq("clients.is_me", true)
        .gt("created_at", asked)
        .limit(1);
      if (reply?.length && (await claim(admin, userId, "link_how", false))) {
        const { textHer } = await import("./me.server");
        await textHer(admin, { id: p.id, primary_mobile: p.primary_mobile }, linkHowText(), {
          sender: "ai",
        });
        return;
      }
    }
    if (await claim(admin, userId, "link_ask", false)) {
      const { textHer } = await import("./me.server");
      await textHer(
        admin,
        { id: p.id, primary_mobile: p.primary_mobile },
        linkAskText(p.working_name, p.assistant_name),
        { sender: "ai" },
      );
      return;
    }
  }
  const weekEnd = numberAt ? new Date(numberAt.getTime() + 7 * DAY).toISOString() : null;
  const [inbound, me, push, aiBookings, week, services] = await Promise.all([
    admin
      .from("messages")
      .select("id, clients!inner(is_me)")
      .eq("user_id", userId)
      .eq("direction", "in")
      .eq("clients.is_me", false)
      .limit(1),
    admin
      .from("messages")
      .select("id, clients!inner(is_me)")
      .eq("user_id", userId)
      .eq("direction", "in")
      .eq("clients.is_me", true)
      .limit(1),
    admin.from("push_subscriptions").select("id").eq("user_id", userId).limit(1),
    admin
      .from("bookings")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("made_by", "ai")
      .is("demo_until", null)
      .neq("status", "cancelled"),
    numberAt && weekEnd
      ? admin
          .from("bookings")
          .select("price_cents")
          .eq("user_id", userId)
          .is("demo_until", null)
          .in("status", ["booked", "confirmed"])
          .gte("created_at", numberAt.toISOString())
          .lt("created_at", weekEnd)
      : Promise.resolve({ data: [] as { price_cents: number }[] }),
    admin.from("services").select("id").eq("user_id", userId).limit(1),
  ]);

  const sent = sentOf(a.onboard_sent);
  let referralCode = a.referral_code;
  if (!referralCode && numberAt && now.getTime() - numberAt.getTime() >= 8 * DAY) {
    const { data } = await admin.rpc("referral_code_for", { p_user: userId });
    referralCode = data ?? null;
  }
  const weekRows = week.data ?? [];
  const facts: OnboardFacts = {
    now,
    numberAt,
    number: a.bookaah_number,
    paidAt: a.signup_paid_at ? new Date(a.signup_paid_at) : null,
    credits: a.credits,
    outOfCreditsAt: a.out_of_credits_at ? new Date(a.out_of_credits_at) : null,
    lastSeenAt: p.last_seen_at ? new Date(p.last_seen_at) : null,
    aiOn: p.ai_on,
    clientTexted: Boolean(inbound.data?.length),
    pushOn: Boolean(push.data?.length),
    aiBookings: aiBookings.count ?? 0,
    weekBookings: {
      count: weekRows.length,
      cents: weekRows.reduce((sum, b) => sum + (b.price_cents ?? 0), 0),
    },
    has: {
      services: Boolean(services.data?.length),
      hours: parseHours(p.weekly_hours).some((d) => d.on),
      arrival: parseTemplates(p.templates).arrival.trim() !== "",
      payid: p.payid.trim() !== "",
      pin: p.assistant_pin_hash !== "",
      textedAssistant: Boolean(me.data?.length),
    },
    referralCode,
    sent,
  };
  const due = onboardDue(facts);
  if (!due) return;
  const lead = await leadFor(admin, userId, p.primary_mobile);
  if (!(await claim(admin, userId, due.key))) return;
  if (lead) await sendSalesText(admin, lead, due.text, "ai");
  // The owner hears about each customer's first booking by email (owner's request, 14 Dec 2026).
  if (due.key === "first_booking") {
    try {
      await emailFirstBooking(admin, userId, p, a.bookaah_number);
    } catch (e) {
      console.error("First booking email not sent", e instanceof Error ? e.message : e);
    }
  }
}

async function emailFirstBooking(
  admin: Admin,
  userId: string,
  p: { primary_mobile: string; working_name: string },
  number: string | null,
) {
  const { data: b } = await admin
    .from("bookings")
    .select("starts_at, minutes, service_name, price_cents, status")
    .eq("user_id", userId)
    .eq("made_by", "ai")
    .is("demo_until", null)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (!b) return;
  const { emailOwner } = await import("./owner-email.server");
  const { firstBookingEmail } = await import("./owner-email");
  const when = new Date(b.starts_at).toLocaleString("en-AU", {
    timeZone: "Australia/Sydney",
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
  await emailOwner(
    firstBookingEmail({
      name: p.working_name,
      mobile: p.primary_mobile,
      number,
      when: `${when} (Sydney time)${b.status === "pending" ? ", waiting for her OK" : ""}`,
      what: `${b.minutes} min ${b.service_name}`.trim(),
      priceCents: b.price_cents ?? 0,
    }),
  );
}

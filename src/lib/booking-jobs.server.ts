/**
 * Runs the clock-based booking texts every minute (booking-jobs.ts), reads clients' answers to
 * "just confirming our 1pm?", and sends credit warnings. All of it runs whether her assistant is on
 * or off for clients, because it's about bookings already in her calendar.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database, Json } from "@/integrations/supabase/types";
import type { Provider } from "./ai-reply.server";
import { parseNotifications, parseTemplates, type NotificationKey } from "./app-types";
import {
  confirmAskText,
  confirmNoticeText,
  creditWarningDue,
  creditWarningText,
  jobsDue,
  reminderAskText,
  whenLabel,
  type BookingJob,
} from "./booking-jobs";
import { creditsFor } from "./credits";
import {
  depositAskText,
  depositFor,
  depositNoticeText,
  parseDepositRules,
  saysPaid,
} from "./deposits";
import { textHer } from "./me.server";
import { parsePreview } from "./notify";
import { clientAnswer } from "./owner-assistant";
import { formatPhone } from "./phone";
import { badgeFor, pushToUser } from "./push.server";
import { ALERT_SMS_ON } from "./sending";
import { deliverTextFor } from "./sending.server";
import { networkColour, type Colour } from "./traffic-light";
import { providerTimeZone } from "./zoned-time";

type Admin = SupabaseClient<Database>;
type Her = {
  id: string;
  primary_mobile: string;
  notifications: Json;
  notify_preview: string;
  templates: Json;
  time_zone: string;
  home_state: string | null;
  signature_on: boolean;
  working_name: string;
};

const MIN = 60_000;
export const HER_FIELDS =
  "id, primary_mobile, notifications, notify_preview, templates, time_zone, home_state, signature_on, working_name";

/**
 * Tells her something: a push when she has notifications on for this kind, otherwise a text to
 * her phone (1 credit; owner's decision, 11 Dec 2026). Pushes respect her lock-screen choice.
 */
export async function alertHer(
  admin: Admin,
  her: Her,
  key: NotificationKey,
  what: { title: string; body: string; url: string; tag: string },
  sms: string,
): Promise<void> {
  if (!parseNotifications(her.notifications)[key]) return;
  const hidden = parsePreview(her.notify_preview) === "private";
  try {
    const pushed = await pushToUser(admin, her.id, {
      title: hidden ? "Bookaah" : what.title,
      body: hidden ? "Something needs your attention" : what.body,
      url: what.url,
      tag: what.tag,
      badge: await badgeFor(admin, her.id),
    });
    if (pushed.sent > 0) return;
  } catch (e) {
    console.error("Alert push failed", e instanceof Error ? e.message : e);
  }
  if (ALERT_SMS_ON) await textHer(admin, her, sms);
}

/** A set text to a client about their booking, from her number, signed like her own texts. */
async function textClient(
  admin: Admin,
  her: Her,
  clientId: string,
  body: string,
  bookingId: string,
): Promise<boolean> {
  const text =
    her.signature_on && her.working_name.trim() ? `${body} ${her.working_name.trim()}` : body;
  const { data: message } = await admin
    .from("messages")
    .insert({
      user_id: her.id,
      client_id: clientId,
      direction: "out",
      sender: "ai",
      body: text,
      credits: creditsFor(text),
      delivery: "waiting",
      booking_id: bookingId,
    })
    .select("id")
    .single();
  if (!message) return false;
  return (await deliverTextFor(her.id, message.id)).status === "sent";
}

const COLUMN: Record<
  BookingJob,
  "confirm_sent_at" | "reminder_sent_at" | "unconfirmed_alert_at" | "rate_prompt_at"
> = {
  confirm: "confirm_sent_at",
  remind: "reminder_sent_at",
  unconfirmed: "unconfirmed_alert_at",
  rate: "rate_prompt_at",
};

/** Every booking's due texts: asks to confirm, reminders, not-confirmed alerts, rate prompts. */
export async function runBookingJobs(admin: Admin, now: Date): Promise<void> {
  const { data: bookings } = await admin
    .from("bookings")
    .select(
      "id, user_id, client_id, status, attendance, rating, starts_at, ends_at, created_at, confirm_sent_at, reminder_sent_at, unconfirmed_alert_at, rate_prompt_at",
    )
    .in("status", ["booked", "confirmed"])
    // Test bookings never text anyone.
    .is("demo_until", null)
    .gt("ends_at", new Date(now.getTime() - 6 * 60 * MIN).toISOString())
    .lt("starts_at", new Date(now.getTime() + 65 * MIN).toISOString())
    .limit(300);
  const people = new Map<string, Her | null>();
  for (const b of bookings ?? []) {
    const jobs = jobsDue(b, now);
    if (!jobs.length) continue;
    if (!people.has(b.user_id)) {
      const { data } = await admin
        .from("profiles")
        .select(HER_FIELDS)
        .eq("id", b.user_id)
        .maybeSingle();
      people.set(b.user_id, data);
    }
    const her = people.get(b.user_id);
    if (!her) continue;
    const { data: client } = await admin
      .from("clients")
      .select("phone, nickname")
      .eq("id", b.client_id)
      .maybeSingle();
    if (!client) continue;
    const zone = providerTimeZone(her.time_zone, her.home_state);
    const when = whenLabel(new Date(b.starts_at), now, zone);
    const who = client.nickname.trim() || formatPhone(client.phone);
    const templates = parseTemplates(her.templates);
    for (const job of jobs) {
      // Claimed first, so each text goes once even if two runs overlap.
      const stamp: Database["public"]["Tables"]["bookings"]["Update"] = {
        [COLUMN[job]]: now.toISOString(),
      };
      const { data: mine } = await admin
        .from("bookings")
        .update(stamp)
        .eq("id", b.id)
        .is(COLUMN[job], null)
        .select("id")
        .maybeSingle();
      if (!mine) continue;
      try {
        if (job === "confirm") {
          await textClient(
            admin,
            her,
            b.client_id,
            confirmAskText(templates.confirmation, when),
            b.id,
          );
        } else if (job === "remind") {
          await textClient(
            admin,
            her,
            b.client_id,
            reminderAskText(templates.reminder, when),
            b.id,
          );
        } else if (job === "unconfirmed") {
          await alertHer(
            admin,
            her,
            "cancelled",
            {
              title: "Not confirmed yet",
              body: `${who} hasn't confirmed ${when}.`,
              url: `/app/messages/${b.client_id}`,
              tag: `unconfirmed-${b.id}`,
            },
            confirmNoticeText("unconfirmed", who, when),
          );
        } else {
          await alertHer(
            admin,
            her,
            "rate",
            {
              title: "How did it go?",
              body: `Did ${who} show? Rate them in Bookaah.`,
              url: "/app/calendar",
              tag: `rate-${b.id}`,
            },
            confirmNoticeText("rate", who, when),
          );
        }
      } catch (e) {
        console.error(`Booking ${job} failed`, e instanceof Error ? e.message : e);
      }
    }
  }
}

/**
 * A client's reply while their booking is waiting on "just confirming?". YES confirms it, texts
 * her and sends her Arrival template; a no is passed to her; anything else goes on to the usual
 * reply. Null when no confirmation is waiting on them.
 */
export async function answerConfirmation(
  admin: Admin,
  me: Provider,
  clientId: string,
  now: Date,
): Promise<"sent" | null> {
  const userId = me.profile.id;
  const { data: booking } = await admin
    .from("bookings")
    .select("id, starts_at, confirm_sent_at, reminder_sent_at")
    .eq("user_id", userId)
    .eq("client_id", clientId)
    .eq("status", "booked")
    .or("confirm_sent_at.not.is.null,reminder_sent_at.not.is.null")
    .gt("ends_at", now.toISOString())
    .order("starts_at")
    .limit(1)
    .maybeSingle();
  if (!booking) return null;
  const asked = [booking.confirm_sent_at, booking.reminder_sent_at]
    .filter(Boolean)
    .sort()[0] as string;
  const { data: reply } = await admin
    .from("messages")
    .select("body")
    .eq("client_id", clientId)
    .eq("user_id", userId)
    .eq("direction", "in")
    .gt("created_at", asked)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!reply) return null;
  const answer = clientAnswer(reply.body);
  if (answer === "unclear") return null;
  const her = me.profile as unknown as Her;
  const { data: client } = await admin
    .from("clients")
    .select("phone, nickname")
    .eq("id", clientId)
    .maybeSingle();
  const who = client ? client.nickname.trim() || formatPhone(client.phone) : "Your client";
  const when = whenLabel(new Date(booking.starts_at), now, me.zone);
  const notify = parseNotifications(me.profile.notifications);
  if (answer === "no") {
    if (notify.cancelled)
      await textHer(admin, her, confirmNoticeText("cant", who, when, reply.body));
    return "sent";
  }
  const { data: done } = await admin
    .from("bookings")
    .update({ status: "confirmed" })
    .eq("id", booking.id)
    .eq("status", "booked")
    .select("id")
    .maybeSingle();
  if (!done) return null;
  if (notify.confirmed) await textHer(admin, her, confirmNoticeText("confirmed", who, when));
  // Where to go: her Arrival template, sent once they've confirmed (owner's rule).
  const arrival = parseTemplates(me.profile.templates).arrival.trim();
  if (arrival) await textClient(admin, her, clientId, arrival, booking.id);
  return "sent";
}

/** Credit warnings at 100 credits left, 2 days left and 1 day left (scope 12). */
export async function runCreditWarnings(admin: Admin, now: Date): Promise<void> {
  const soon = new Date(now.getTime() + 2 * 24 * 60 * MIN).toISOString();
  const { data: accounts } = await admin
    .from("accounts")
    .select("user_id, credits, period_ends_at, warned")
    .eq("number_status", "active")
    .or(`credits.lte.100,period_ends_at.lte.${soon}`)
    .limit(100);
  for (const a of accounts ?? []) {
    const warned = (a.warned ?? {}) as { period?: string | null; sent?: string[] };
    const sent = warned.period === a.period_ends_at ? (warned.sent ?? []) : [];
    const due = creditWarningDue(
      a.credits,
      a.period_ends_at ? new Date(a.period_ends_at) : null,
      now,
      sent,
    );
    if (!due) continue;
    await admin
      .from("accounts")
      .update({ warned: { period: a.period_ends_at, sent: [...sent, due] } })
      .eq("user_id", a.user_id);
    const { data: her } = await admin
      .from("profiles")
      .select(HER_FIELDS)
      .eq("id", a.user_id)
      .maybeSingle();
    if (!her) continue;
    const text = creditWarningText(due, a.credits);
    await alertHer(
      admin,
      her,
      "credits",
      {
        title: "Credits",
        body: text.replace(/^Bookaah: /, ""),
        url: "/app/settings",
        tag: "credits",
      },
      text,
    );
  }
}

/**
 * A client saying they've paid while their booking waits on her deposit: she's asked to check her
 * bank and reply ACCEPT, and they're told she'll confirm shortly. Null otherwise.
 */
export async function answerDeposit(
  admin: Admin,
  me: Provider,
  clientId: string,
  now: Date,
): Promise<"sent" | null> {
  const userId = me.profile.id;
  const { data: booking } = await admin
    .from("bookings")
    .select("id, starts_at, deposit_cents, deposit_requested_at")
    .eq("user_id", userId)
    .eq("client_id", clientId)
    .eq("status", "pending")
    .not("deposit_requested_at", "is", null)
    .is("deposit_paid_at", null)
    .gt("ends_at", now.toISOString())
    .order("starts_at")
    .limit(1)
    .maybeSingle();
  if (!booking?.deposit_requested_at) return null;
  const { data: reply } = await admin
    .from("messages")
    .select("body")
    .eq("client_id", clientId)
    .eq("user_id", userId)
    .eq("direction", "in")
    .gt("created_at", booking.deposit_requested_at)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!reply || !saysPaid(reply.body)) return null;
  const { data: mine } = await admin
    .from("bookings")
    .update({ deposit_paid_at: now.toISOString() })
    .eq("id", booking.id)
    .is("deposit_paid_at", null)
    .select("id")
    .maybeSingle();
  if (!mine) return null;
  const her = me.profile as unknown as Her;
  const { data: client } = await admin
    .from("clients")
    .select("phone, nickname")
    .eq("id", clientId)
    .maybeSingle();
  const who = client ? client.nickname.trim() || formatPhone(client.phone) : "Your client";
  const when = whenLabel(new Date(booking.starts_at), now, me.zone);
  await textHer(admin, her, depositNoticeText("paid", who, when, booking.deposit_cents ?? 0), {
    bookingId: booking.id,
  });
  await textClient(admin, her, clientId, "Thank you! I'll check and confirm shortly x", booking.id);
  return "sent";
}

/**
 * Her one-word answer to the booking waiting for her OK: ACCEPT, DECLINE or DEPOSIT. Null when
 * nothing is waiting (her text goes to her assistant as usual).
 */
export async function answerApproval(
  admin: Admin,
  me: Provider,
  kind: "accept" | "decline" | "deposit",
  now: Date,
): Promise<string | null> {
  const userId = me.profile.id;
  const { data: booking } = await admin
    .from("bookings")
    .select("id, client_id, starts_at, price_cents, kind, deposit_cents")
    .eq("user_id", userId)
    .eq("status", "pending")
    .gt("ends_at", now.toISOString())
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!booking) return null;
  const her = me.profile as unknown as Her;
  const { data: client } = await admin
    .from("clients")
    .select("phone, nickname")
    .eq("id", booking.client_id)
    .maybeSingle();
  const who = client ? client.nickname.trim() || formatPhone(client.phone) : "your client";
  const when = whenLabel(new Date(booking.starts_at), now, me.zone);
  if (kind === "deposit") {
    const rules = parseDepositRules(me.profile.deposit_rules);
    const payid = me.profile.payid.trim();
    const colour = await colourFor(admin, userId, client?.phone ?? "");
    const amount =
      depositFor(rules, { price_cents: booking.price_cents, kind: booking.kind, colour }) ??
      depositFor(
        rules.map((r) => ({ ...r, applies: "all" as const })),
        { price_cents: booking.price_cents, kind: booking.kind, colour },
      );
    if (!payid || !amount) {
      return "Add your PayID and a deposit amount in Bookaah under Settings › Deposits first, then reply DEPOSIT again.";
    }
    await admin
      .from("bookings")
      .update({
        deposit_cents: amount,
        deposit_requested_at: now.toISOString(),
        deposit_paid_at: null,
      })
      .eq("id", booking.id);
    await textClient(
      admin,
      her,
      booking.client_id,
      depositAskText({ amountCents: amount, payid, payidName: me.profile.payid_name, when }),
      booking.id,
    );
    return `I've asked ${who} for a $${Math.round(amount / 100)} deposit for ${when}. I'll tell you when they say it's paid.`;
  }
  const { data: done } = await admin
    .from("bookings")
    .update({ status: kind === "accept" ? "booked" : "cancelled" })
    .eq("id", booking.id)
    .eq("status", "pending")
    .select("id")
    .maybeSingle();
  if (!done) return null;
  if (kind === "accept") {
    await textClient(admin, her, booking.client_id, `All locked in for ${when} x`, booking.id);
    return `Done, ${who} is booked for ${when}. It's in your calendar, and I've told them.`;
  }
  await textClient(
    admin,
    her,
    booking.client_id,
    `Sorry, I can't do ${when} after all x`,
    booking.id,
  );
  return `Done, I've let ${who} know you can't do ${when}.`;
}

/** A number's network colour, for deposit rules by colour. */
async function colourFor(admin: Admin, userId: string, phone: string): Promise<Colour> {
  const { data } = await admin.rpc("network_stats", { p_user: userId });
  const row = (data ?? []).find((r) => r.phone === phone);
  if (!row) return "grey";
  return networkColour({
    bookings: row.bookings,
    providers: row.providers,
    attended: row.attended,
    noShows: row.no_shows,
    redProviders: row.red_providers,
    orangeRatings: row.orange_ratings,
    ratings: row.ratings,
  });
}

/**
 * Runs the AI assistant (scope 5 and 6). A client's text sets when the AI should answer
 * (scheduleReply). A job every minute answers each conversation that's due (runDueReplies): it
 * gathers her services, hours, bookings and the conversation, asks Grok, checks Grok's answer
 * (ai-reply.ts), then texts the reply through deliverTextFor, makes any booking, and tells her.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { asksForPhotos, photosAskedText } from "./profile-link-ask";

import type { Database, Json } from "@/integrations/supabase/types";
import { CLIENT_TYPES, isAuState, type AuState } from "./service-list";
import {
  parseExamples,
  parseHours,
  parseNotifications,
  parseTemplates,
  parseTone,
  type NotificationKey,
} from "./app-types";
import { learnedExamples, MAX_LEARNED } from "./reply-review";
import {
  bookingAlertText,
  chatMessages,
  clientChangedText,
  clientLabel,
  conversationFrom,
  parseDecision,
  planReply,
  RESPOND_TOOL,
  signed,
  skipReason,
  stuckText,
  type AiAlert,
  type AiContext,
  type AiMessageRow,
  type AiPreview,
  type AiService,
  type ReplyPlan,
} from "./ai-reply";
import { assistantOn } from "./assistant";
import { freeTimes, hoursOn, nextWorkStart, type Busy } from "./availability";
import { creditsFor } from "./credits";
import { durationLabel, money } from "./format";
import { askGrok, grokModel } from "./grok.server";
import { aiAlertNotification, parsePreview } from "./notify";
import { formatPhone } from "./phone";
import { badgeFor, pushToUser } from "./push.server";
import { BOOKING_TEXTS_ON, sendBlock, STUCK_TEXTS_ON } from "./sending";
import { deliverTextFor } from "./sending.server";
import { textHer } from "./me.server";
import {
  answerConfirmation,
  answerDeposit,
  runBookingJobs,
  runCreditWarnings,
} from "./booking-jobs.server";
import { whenLabel } from "./booking-jobs";
import { depositNoticeText, parseDepositRules } from "./deposits";
import { answerMoveRequest, answerOwner, expireMoveRequests } from "./owner-assistant.server";
import {
  allowedIn,
  bookableExtras,
  includedRefs,
  itemFlagged,
  itemLabel,
  parseWhoISee,
  parseWontSee,
} from "./service-rules";
import { networkColour, type Colour } from "./traffic-light";
import {
  addDays,
  clockIn,
  dayKeyIn,
  dayLabel,
  providerTimeZone,
  stateTimeZone,
} from "./zoned-time";

type Admin = SupabaseClient<Database>;
type Profile = Database["public"]["Tables"]["profiles"]["Row"];

/** How long the AI waits after a client's text, so several texts in a row get one answer (scope 5.1). */
export const REPLY_WAIT_MS = 15_000;
/** Her own texts to the assistant are answered on the next run. */
const OWNER_WAIT_MS = 5_000;
/** A failed answer is tried again on the next run, then she's told instead. */
const RETRY_FOR_MS = 150_000;
const DAY_MS = 24 * 60 * 60_000;

/**
 * After a client's text is saved: sets when the AI answers, if it answers this conversation. A
 * verification code or other automated text is never answered: the AI is switched off for that
 * sender, and she reads the code in Messages.
 */
export async function scheduleReply(
  admin: Admin,
  text: { to: string; from: string; stop: boolean; automated: boolean },
): Promise<void> {
  if (text.stop) return;
  const { data: account } = await admin
    .from("accounts")
    .select("user_id")
    .eq("bookaah_number", text.to)
    .maybeSingle();
  if (!account) return;
  // Texts from her own mobile are instructions to the assistant (scope 7), never client texts:
  // always answered, even while the assistant is off for clients.
  const { data: owner } = await admin
    .from("profiles")
    .select("primary_mobile")
    .eq("id", account.user_id)
    .maybeSingle();
  if (owner?.primary_mobile && owner.primary_mobile === text.from) {
    const { error } = await admin
      .from("clients")
      .update({
        is_me: true,
        ai_on: false,
        ai_due_at: new Date(Date.now() + OWNER_WAIT_MS).toISOString(),
      })
      .eq("user_id", account.user_id)
      .eq("phone", text.from);
    if (error) console.error("Assistant reply not scheduled", error.message);
    return;
  }
  if (text.automated) {
    await admin
      .from("clients")
      .update({ ai_on: false, ai_due_at: null })
      .eq("user_id", account.user_id)
      .eq("phone", text.from);
    return;
  }
  const [{ data: profile }, { data: client }] = await Promise.all([
    admin.from("profiles").select("ai_on, ai_switch_at").eq("id", account.user_id).maybeSingle(),
    admin
      .from("clients")
      .select("id, ai_on, ai_booking_only, blocked, is_spam")
      .eq("user_id", account.user_id)
      .eq("phone", text.from)
      .maybeSingle(),
  ]);
  if (!profile || !client) return;
  // A client answering her "can we move to 2pm?" is always read, even with the AI off for them.
  const { count: asking } = await admin
    .from("assistant_actions")
    .select("id", { count: "exact", head: true })
    .eq("client_id", client.id)
    .eq("status", "asking");
  // So is a client answering "just confirming our 1pm?", or changing a booking after the AI
  // stopped for them (it still handles their booking).
  const { count: awaiting } = await admin
    .from("bookings")
    .select("id", { count: "exact", head: true })
    .eq("client_id", client.id)
    .in("status", ["booked", "confirmed", "pending"])
    .gt("ends_at", new Date().toISOString());
  const confirming =
    awaiting && !client.blocked
      ? (
          await admin
            .from("bookings")
            .select("id", { count: "exact", head: true })
            .eq("client_id", client.id)
            .eq("status", "booked")
            .or("confirm_sent_at.not.is.null,reminder_sent_at.not.is.null")
            .gt("ends_at", new Date().toISOString())
        ).count
      : 0;
  const bookedOnly =
    !!awaiting && !client.ai_on && client.ai_booking_only && assistantOn(profile, new Date());
  const depositWaiting = awaiting
    ? (
        await admin
          .from("bookings")
          .select("id", { count: "exact", head: true })
          .eq("client_id", client.id)
          .eq("status", "pending")
          .not("deposit_requested_at", "is", null)
          .is("deposit_paid_at", null)
      ).count
    : 0;
  if (asking || confirming || bookedOnly || depositWaiting) {
    await admin
      .from("clients")
      .update({ ai_due_at: new Date(Date.now() + OWNER_WAIT_MS).toISOString() })
      .eq("id", client.id);
    return;
  }
  if (!assistantOn(profile, new Date()) || !client.ai_on || client.blocked || client.is_spam)
    return;
  const { error } = await admin
    .from("clients")
    .update({ ai_due_at: new Date(Date.now() + REPLY_WAIT_MS).toISOString() })
    .eq("id", client.id);
  if (error) console.error("AI reply not scheduled", error.message);
}

/** Answers every conversation that's due, a few at a time. Returns how many were answered. */
export async function runDueReplies(admin: Admin, now: Date = new Date()): Promise<number> {
  try {
    await expireMoveRequests(admin, now);
  } catch (e) {
    console.error("Move requests not checked", e instanceof Error ? e.message : e);
  }
  try {
    await runBookingJobs(admin, now);
    // Auto top-ups first, so a topped-up account isn't warned about low credits.
    try {
      const { runAutoTopups } = await import("./payments.server");
      await runAutoTopups(admin, now);
    } catch (e) {
      console.error("Auto top-ups not run", e instanceof Error ? e.message : e);
    }
    await runCreditWarnings(admin, now);
  } catch (e) {
    console.error("Booking texts not run", e instanceof Error ? e.message : e);
  }
  // Test bookings come out an hour after she asked for them.
  try {
    const { error: demoError } = await admin
      .from("bookings")
      .delete()
      .lt("demo_until", now.toISOString());
    if (demoError) console.error("Test bookings not removed", demoError.message);
  } catch (e) {
    console.error("Test bookings not removed", e instanceof Error ? e.message : e);
  }
  try {
    const { runSales } = await import("./sales.server");
    await runSales(admin, now);
  } catch (e) {
    console.error("Sales not run", e instanceof Error ? e.message : e);
  }
  // Offer to block clients sending explicit or abusive texts (owner's request, 16 Dec 2026).
  try {
    const { runBlockAsks } = await import("./block-ask.server");
    await runBlockAsks(admin, now);
  } catch (e) {
    console.error("Block asks not run", e instanceof Error ? e.message : e);
  }
  // Texts to customers as they get going, every 5 minutes.
  if (now.getUTCMinutes() % 5 === 0) {
    try {
      const { runOnboarding } = await import("./onboarding.server");
      await runOnboarding(admin, now);
    } catch (e) {
      console.error("Onboarding texts not run", e instanceof Error ? e.message : e);
    }
  }
  const { data, error } = await admin
    .from("clients")
    .select("id, user_id")
    .not("ai_due_at", "is", null)
    .lte("ai_due_at", now.toISOString())
    .order("ai_due_at")
    .limit(25);
  if (error) {
    console.error("AI replies: due conversations not read", error.message);
    return 0;
  }
  let answered = 0;
  const due = data ?? [];
  for (let i = 0; i < due.length; i += 5) {
    const results = await Promise.all(
      due.slice(i, i + 5).map((c) =>
        answerOne(admin, c.user_id, c.id, new Date()).catch((e: unknown) => {
          console.error("AI reply failed", e instanceof Error ? e.message : e);
          return false;
        }),
      ),
    );
    answered += results.filter(Boolean).length;
  }
  return answered;
}

/** Takes one conversation's due reply, so it's answered once even when two runs overlap. */
async function claim(admin: Admin, clientId: string, now: Date): Promise<string | null> {
  const nowIso = now.toISOString();
  const stale = new Date(now.getTime() - 3 * 60_000).toISOString();
  const { data, error } = await admin
    .from("clients")
    .update({ ai_claimed_at: nowIso })
    .eq("id", clientId)
    .lte("ai_due_at", nowIso)
    .or(`ai_claimed_at.is.null,ai_claimed_at.lt."${stale}"`)
    .select("ai_due_at")
    .maybeSingle();
  if (error) {
    console.error("AI reply not claimed", error.message);
    return null;
  }
  return data?.ai_due_at ?? null;
}

/** Done with a conversation: clears its due time, unless a newer text has moved it on. */
async function finish(admin: Admin, clientId: string, due: string, retry: boolean) {
  if (retry) {
    await admin.from("clients").update({ ai_claimed_at: null }).eq("id", clientId);
    return;
  }
  const { data } = await admin
    .from("clients")
    .update({ ai_due_at: null, ai_claimed_at: null })
    .eq("id", clientId)
    .eq("ai_due_at", due)
    .select("id");
  if (!data?.length) await admin.from("clients").update({ ai_claimed_at: null }).eq("id", clientId);
}

async function answerOne(admin: Admin, userId: string, clientId: string, now: Date) {
  const due = await claim(admin, clientId, now);
  if (!due) return false;
  let outcome: "sent" | "skipped" | "retry" = "skipped";
  try {
    outcome = await answer(admin, userId, clientId, now, due);
  } finally {
    await finish(admin, clientId, due, outcome === "retry");
  }
  return outcome === "sent";
}

export interface Provider {
  profile: Profile;
  /** Her usual time zone. */
  zone: string;
  /** The time zone on a day: a tour's, or her usual one. */
  zoneOn: (day: string) => string;
  state: AuState | null;
  /** The work period's state on each day, for bookings away from home. */
  stateOn: (day: string) => AuState | null;
  ctx: Omit<AiContext, "client" | "conversation">;
}

/** Everything about her that the AI needs: services, prices, hours, bookings and where she is. */
async function provider(admin: Admin, userId: string, now: Date): Promise<Provider | null> {
  const { data: profile } = await admin.from("profiles").select("*").eq("id", userId).maybeSingle();
  if (!profile) return null;
  const zone = providerTimeZone(profile.time_zone, profile.home_state);
  const today = dayKeyIn(now, zone);
  const from = new Date(now.getTime() - DAY_MS).toISOString();
  const to = new Date(now.getTime() + 9 * DAY_MS).toISOString();

  const [services, lengths, items, own, fees, bookings, overrides, periods, feedback] =
    await Promise.all([
      admin
        .from("services")
        .select("id, name, description, incall, outcall, created_at")
        .eq("user_id", userId)
        .order("created_at"),
      admin
        .from("service_lengths")
        .select("service_id, minutes, incall_price_cents, outcall_price_cents")
        .eq("user_id", userId),
      admin
        .from("service_items")
        .select("service_id, kind, item_key, own_item_id, extra_price_cents")
        .eq("user_id", userId),
      admin.from("own_items").select("id, name, words, no_protection").eq("user_id", userId),
      admin.from("fees").select("name, price_cents, charge").eq("user_id", userId),
      admin
        .from("bookings")
        .select("client_id, starts_at, ends_at, status, service_name, kind")
        .eq("user_id", userId)
        .neq("status", "cancelled")
        .lt("starts_at", to)
        .gt("ends_at", from),
      admin
        .from("day_overrides")
        .select("day, is_off, start_time, end_time")
        .eq("user_id", userId)
        .gte("day", addDays(today, -1))
        .lte("day", addDays(today, 9)),
      admin
        .from("work_periods")
        .select("start_date, end_date, location, ai_description, state")
        .eq("user_id", userId)
        .gte("end_date", today)
        .lte("start_date", addDays(today, 8)),
      admin
        .from("reply_feedback")
        .select("client_text, ai_text, her_text, verdict, created_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(MAX_LEARNED),
    ]);

  const periodOn = (day: string) =>
    (periods.data ?? []).find((p) => p.start_date <= day && p.end_date >= day);
  const home = isAuState(profile.home_state) ? profile.home_state : null;
  const stateOn = (day: string): AuState | null => {
    const s = periodOn(day)?.state;
    return isAuState(s) ? s : home;
  };
  const state = stateOn(today);
  // Her usual time zone, or a tour's on the days it covers.
  const zoneOn = (day: string): string => {
    const s = periodOn(day)?.state;
    return isAuState(s) ? stateTimeZone(s) : zone;
  };
  const ownItems = own.data ?? [];
  const allowed = (ref: Parameters<typeof itemFlagged>[0]) =>
    allowedIn(itemFlagged(ref, ownItems), state);

  const aiServices: AiService[] = (services.data ?? []).map((s) => {
    const mine = (items.data ?? []).filter((i) => i.service_id === s.id);
    return {
      id: s.id,
      name: s.name,
      description: s.description,
      incall: s.incall,
      outcall: s.outcall,
      lengths: (lengths.data ?? []).filter((l) => l.service_id === s.id),
      included: includedRefs({ items: mine })
        .filter(allowed)
        .map((r) => itemLabel(r, ownItems)),
      extras: bookableExtras({ items: mine })
        .filter((x) => allowed(x.ref))
        .map((x) => ({ label: itemLabel(x.ref, ownItems), price_cents: x.price_cents })),
    };
  });
  const busy: Busy[] = (bookings.data ?? []).map((b) => ({
    starts_at: b.starts_at,
    ends_at: b.ends_at,
    status: b.status,
  }));
  const freeDays = freeTimes({
    weekly: parseHours(profile.weekly_hours),
    overrides: overrides.data ?? [],
    busy,
    bufferMinutes: profile.buffer_minutes,
    now,
    zone,
    zoneOn,
    days: 7,
  });
  const whoISee = parseWhoISee(profile.who_i_see);
  const weekly = parseHours(profile.weekly_hours);
  const nowSpan = [addDays(today, -1), today]
    .map((day) => hoursOn(day, weekly, overrides.data ?? [], zoneOn(day)))
    .find((h) => h && h.start <= now && h.end > now);
  const nextStart =
    freeDays.map((d) => d.hours?.start).find((start) => start && start > now) ??
    nextWorkStart(weekly, overrides.data ?? [], now, zone, zoneOn);

  return {
    profile,
    zone,
    zoneOn,
    state,
    stateOn,
    ctx: {
      now,
      zone,
      workingName: profile.working_name,
      assistantName: profile.assistant_name,
      tone: parseTone(profile.tone_style),
      examples: parseExamples(profile.tone_examples),
      learned: learnedExamples(feedback.data ?? []),
      styleNote: profile.style_note,
      personalLink: profile.personal_link,
      templates: parseTemplates(profile.templates),
      services: aiServices,
      fees: fees.data ?? [],
      sees: CLIENT_TYPES.filter((t) => whoISee[t.key]).map((t) => t.label),
      wontSee: parseWontSee(profile.who_i_see),
      freeDays,
      whereabouts: freeDays.map((d) => {
        const p = periodOn(d.day);
        const text = p
          ? p.ai_description.trim() || p.location.trim()
          : profile.location_text.trim() || profile.home_city.trim();
        return { day: d.day, text };
      }),
      busy,
      bufferMinutes: profile.buffer_minutes,
      deposit: {
        rules: parseDepositRules(profile.deposit_rules),
        payid: profile.payid,
        payidName: profile.payid_name,
      },
      workingUntil: nowSpan ? nowSpan.end : null,
      nextStart: nowSpan ? null : (nextStart ?? null),
    },
  };
}

/** The client's network colour, from the shared history (colours only). */
async function colourOf(admin: Admin, userId: string, phone: string): Promise<Colour> {
  const { data, error } = await admin.rpc("network_stats", { p_user: userId });
  if (error) {
    console.error("AI reply: network colours not read", error.message);
    return "grey";
  }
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

async function answer(
  admin: Admin,
  userId: string,
  clientId: string,
  now: Date,
  due: string,
): Promise<"sent" | "skipped" | "retry"> {
  const [{ data: client }, { data: recent }, { data: account }, me] = await Promise.all([
    admin
      .from("clients")
      .select(
        "id, phone, nickname, address, ai_on, ai_booking_only, blocked, is_spam, opted_out, is_me",
      )
      .eq("id", clientId)
      .eq("user_id", userId)
      .maybeSingle(),
    admin
      .from("messages")
      .select("direction, sender, body, created_at")
      .eq("client_id", clientId)
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(30),
    admin
      .from("accounts")
      .select("bookaah_number, number_status, credits")
      .eq("user_id", userId)
      .maybeSingle(),
    provider(admin, userId, now),
  ]);
  if (!client || !me) return "skipped";
  // Her own phone: the assistant answers her as her assistant, never as a client.
  if (client.is_me) return answerOwner(admin, me, account, clientId, now, due);
  // Her assistant asked this client to move: their reply is the answer.
  const moved = await answerMoveRequest(admin, me, account, clientId, now);
  if (moved) return moved;
  // Their answer to "just confirming our 1pm?", whether or not the AI is on for them.
  const confirmed = await answerConfirmation(admin, me, clientId, now);
  if (confirmed) return confirmed;
  // "Paid" while a booking waits on her deposit: she's asked to check her bank.
  const paid = await answerDeposit(admin, me, clientId, now);
  if (paid) return paid;
  // The AI stopped after booking them: it still handles their booking, and nothing else.
  const bookedOnly = !client.ai_on && client.ai_booking_only;
  const messages: AiMessageRow[] = [...(recent ?? [])].reverse();
  const skip = skipReason({
    assistantOn: assistantOn(me.profile, now),
    client: bookedOnly ? { ...client, ai_on: true } : client,
    clientPhone: client.phone,
    messages,
    now,
  });
  if (skip) {
    console.log(`AI reply skipped (${skip})`);
    return "skipped";
  }
  // A client wants photos and there's no profile link to send: her assistant asks her for one
  // (owner's request, 14 Dec 2026), at most once a day. The client still gets a reply.
  const lastIn = [...messages].reverse().find((m) => m.direction === "in");
  if (lastIn && !me.profile.personal_link.trim() && asksForPhotos(lastIn.body)) {
    try {
      const { data: first } = await admin.rpc("claim_onboard", {
        p_user: userId,
        p_key: `photos_asked:${now.toISOString().slice(0, 10)}`,
        p_count_last: false,
      });
      if (first === true) {
        await textHer(
          admin,
          me.profile,
          photosAskedText(me.profile.working_name, me.profile.assistant_name),
          { sender: "ai" },
        );
      }
    } catch (e) {
      console.error("Profile link ask not sent", e instanceof Error ? e.message : e);
    }
  }
  // No credits or no number: the reply couldn't go, so Grok isn't asked.
  const block = sendBlock(account, client, 1, now);
  if (block) {
    console.log(`AI reply skipped (${block})`);
    return "skipped";
  }

  const ctx: AiContext = {
    ...me.ctx,
    client: {
      nickname: client.nickname,
      colour: await colourOf(admin, userId, client.phone),
      address: client.address,
      bookings: [],
    },
    conversation: conversationFrom(messages),
  };
  const { data: theirs } = await admin
    .from("bookings")
    .select("id, starts_at, ends_at, service_name, kind, status")
    .eq("user_id", userId)
    .eq("client_id", clientId)
    .gt("ends_at", now.toISOString())
    .order("starts_at")
    .limit(5);
  ctx.client.bookings = theirs ?? [];
  if (bookedOnly) {
    if (!ctx.client.bookings.some((b) => b.status !== "cancelled")) return "skipped";
    ctx.bookedOnly = true;
  }

  const result = await askGrok(chatMessages(ctx), RESPOND_TOOL);
  const decision = result.ok ? parseDecision(result.args) : null;
  if (!decision) {
    if (!result.ok && result.error === "no_key") {
      console.error("AI reply: Grok isn't connected (Worker secret XAI_API_KEY)");
      return "skipped";
    }
    if (now.getTime() - new Date(due).getTime() < RETRY_FOR_MS) return "retry";
    // Grok couldn't answer twice: the AI stops for this client and she's told; the client hears
    // nothing odd.
    await admin
      .from("clients")
      .update({ ai_on: false, ai_booking_only: false })
      .eq("id", client.id);
    await alert(admin, me.profile, client, "hand_over");
    await textStuck(admin, me, client);
    return "skipped";
  }
  const plan = planReply(decision, ctx, { stopsAfterBooking: me.profile.ai_stops_after_booking });
  if (plan.kind === "quiet") return "skipped";

  await carryOut(admin, me, client, plan);
  return plan.kind === "send" ? "sent" : "skipped";
}

/** Does what the plan says: marks spam, or makes the booking, texts the reply and tells her. */
async function carryOut(
  admin: Admin,
  me: Provider,
  client: { id: string; phone: string; nickname: string; address: string },
  plan: ReplyPlan,
) {
  const userId = me.profile.id;
  if (plan.kind === "quiet") return;
  if (plan.kind === "spam") {
    await admin.from("clients").update({ is_spam: true }).eq("id", client.id).eq("user_id", userId);
    return;
  }

  let bookingId: string | null = null;
  let text = plan.text;
  let alertKind = plan.alert;
  let stopAi = plan.stopAi;
  if (plan.booking) {
    const b = plan.booking;
    const { data, error } = await admin
      .from("bookings")
      .insert({
        user_id: userId,
        client_id: client.id,
        starts_at: b.starts_at,
        ends_at: b.ends_at,
        minutes: b.minutes,
        kind: b.kind,
        service_id: b.service_id,
        service_name: b.service_name,
        price_cents: b.price_cents,
        address: b.address,
        extras: b.extras as unknown as NonNullable<Json>,
        status: b.status,
        made_by: "ai",
        deposit_cents: b.deposit_cents ?? null,
        deposit_requested_at: b.deposit_cents ? new Date().toISOString() : null,
        state: me.stateOn(dayKeyIn(new Date(b.starts_at), me.zone)),
      })
      .select("id")
      .single();
    if (error || !data) {
      console.error("AI booking not saved", error?.message);
      text = "I’ll get back to you shortly.";
      alertKind = "hand_over";
      stopAi = true;
    } else {
      bookingId = data.id;
      if (b.address && b.address !== client.address) {
        await admin.from("clients").update({ address: b.address }).eq("id", client.id);
      }
    }
  }

  const body = signed(text, me.profile.working_name, me.profile.signature_on);
  const { data: message, error } = await admin
    .from("messages")
    .insert({
      user_id: userId,
      client_id: client.id,
      direction: "out",
      sender: "ai",
      body,
      credits: creditsFor(body),
      delivery: "waiting",
      booking_id: bookingId,
      // Grok's own words (not a set text swapped in because the booking didn't save), so it can
      // be offered to her for checking.
      from_grok: text === plan.text,
    })
    .select("id")
    .single();
  if (error || !message) console.error("AI reply not saved", error?.message);
  else await deliverTextFor(userId, message.id);

  if (stopAi) {
    // After a booking it still handles their booking; after a hand-over it's hers alone.
    await admin
      .from("clients")
      .update({ ai_on: false, ai_booking_only: Boolean(plan.booking && bookingId) })
      .eq("id", client.id);
  }

  // Their existing booking moved or cancelled: she's told.
  if (plan.move || plan.cancel) {
    const zone = me.zone;
    const who = client.nickname.trim() || formatPhone(client.phone);
    let note = "";
    if (plan.move) {
      const { data: moved } = await admin
        .from("bookings")
        .update({ starts_at: plan.move.starts_at, ends_at: plan.move.ends_at, status: "booked" })
        .eq("id", plan.move.bookingId)
        .eq("user_id", userId)
        .neq("status", "cancelled")
        .select("id");
      if (moved?.length) {
        note = clientChangedText(
          who,
          "moved",
          new Date(plan.move.fromStart),
          new Date(plan.move.starts_at),
          zone,
        );
      }
    } else if (plan.cancel) {
      const { data: gone } = await admin
        .from("bookings")
        .update({ status: "cancelled" })
        .eq("id", plan.cancel.bookingId)
        .eq("user_id", userId)
        .neq("status", "cancelled")
        .select("id");
      if (gone?.length)
        note = clientChangedText(who, "cancelled", new Date(plan.cancel.starts_at), null, zone);
    }
    if (note && BOOKING_TEXTS_ON) await textHer(admin, me.profile, note);
  }
  if (alertKind) await alert(admin, me.profile, client, alertKind);
  if (alertKind === "hand_over") await textStuck(admin, me, client);

  // She's texted the booking too: who, when, what and the price, and that the AI has stopped.
  if (plan.booking && bookingId && BOOKING_TEXTS_ON) {
    const b = plan.booking;
    const start = new Date(b.starts_at);
    if (b.deposit_cents) {
      const startAt = new Date(b.starts_at);
      await textHer(
        admin,
        me.profile,
        depositNoticeText(
          "asked",
          client.nickname.trim() || formatPhone(client.phone),
          whenLabel(startAt, new Date(), me.zoneOn(dayKeyIn(startAt, me.zone))),
          b.deposit_cents,
        ),
        { bookingId },
      );
      return;
    }
    await textHer(
      admin,
      me.profile,
      bookingAlertText({
        who: client.nickname.trim() || formatPhone(client.phone),
        start,
        zone: me.zoneOn(dayKeyIn(start, me.zone)),
        minutes: b.minutes,
        service: b.service_name,
        kind: b.kind,
        extras: b.extras.map((x) => x.name),
        priceCents: b.price_cents,
        status: b.status,
        aiStopped: stopAi,
        heldBecause: plan.heldBecause,
      }),
      { bookingId },
    );
  }
}

/** Texts her that the AI is stuck with a client and has handed the conversation to her. */
async function textStuck(admin: Admin, me: Provider, client: { phone: string; nickname: string }) {
  if (!STUCK_TEXTS_ON) return;
  await textHer(
    admin,
    me.profile,
    stuckText(me.profile.assistant_name, clientLabel(client.nickname, formatPhone(client.phone))),
  );
}

const ALERT_SETTING: Record<AiAlert, NotificationKey> = {
  new_booking: "new_booking",
  approval: "approval",
  ai_question: "ai_question",
  hand_over: "new_text",
};

/** Tells her by push notification, if she has that kind switched on. */
async function alert(
  admin: Admin,
  profile: Profile,
  client: { id: string; phone: string; nickname: string },
  kind: AiAlert,
) {
  if (!parseNotifications(profile.notifications)[ALERT_SETTING[kind]]) return;
  try {
    const name = client.nickname.trim() || formatPhone(client.phone);
    await pushToUser(
      admin,
      profile.id,
      aiAlertNotification(
        kind,
        parsePreview(profile.notify_preview),
        { clientId: client.id, name },
        await badgeFor(admin, profile.id),
      ),
    );
  } catch (e) {
    console.error("AI alert not sent", e instanceof Error ? e.message : e);
  }
}

/**
 * What the AI would reply to a sample text from a new client, with her real settings. Nothing is
 * texted or booked: it's for trying the AI out in Settings.
 */
export async function previewReply(
  admin: Admin,
  userId: string,
  sample: string,
): Promise<AiPreview> {
  const now = new Date();
  const me = await provider(admin, userId, now);
  const model = grokModel();
  if (!me) return { ok: false, error: "Your profile isn’t set up yet.", model };
  const ctx: AiContext = {
    ...me.ctx,
    client: { nickname: "", colour: "grey", address: "", bookings: [] },
    conversation: [{ from: "client", body: sample }],
  };
  const result = await askGrok(chatMessages(ctx), RESPOND_TOOL);
  if (!result.ok) return { ok: false, error: result.error, model: result.model };
  const decision = parseDecision(result.args);
  if (!decision) return { ok: false, error: "Grok’s answer couldn’t be read.", model };
  const plan = planReply(decision, ctx, { stopsAfterBooking: me.profile.ai_stops_after_booking });
  if (plan.kind === "spam") {
    return { ok: true, reply: "", outcome: "It would treat this as spam and not reply.", model };
  }
  if (plan.kind === "quiet") {
    return {
      ok: true,
      reply: "",
      outcome: "It would stay quiet and leave this one to you.",
      model,
    };
  }
  let outcome = "Just replies.";
  if (plan.booking) {
    const start = new Date(plan.booking.starts_at);
    const day = dayKeyIn(start, me.zone);
    const what = `${dayLabel(day)} ${clockIn(start, me.zoneOn(day))}, ${durationLabel(plan.booking.minutes)}, ${plan.booking.service_name}, ${plan.booking.kind}, ${money(plan.booking.price_cents)}`;
    outcome =
      plan.booking.status === "booked"
        ? `It would book: ${what}.`
        : `It would hold for your OK: ${what}.`;
  } else if (plan.alert === "hand_over") {
    outcome = "It would hand this chat over to you.";
  } else if (plan.alert === "ai_question") {
    outcome = "It would tell you the client asked if it’s an AI.";
  }
  return {
    ok: true,
    reply: signed(plan.text, me.profile.working_name, me.profile.signature_on),
    outcome,
    model: result.model,
  };
}

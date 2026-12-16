/**
 * Answers texts from her own phone (scope 7). The every-minute job calls answerOwner for her Me
 * conversation, whether or not the assistant is on for clients. A YES (and PIN, when needed) to the
 * change waiting for her is carried out here; anything else goes to Grok, and any change it
 * proposes is checked (owner-assistant.ts), saved as waiting and read back to her.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database, Json } from "@/integrations/supabase/types";
import type { Provider } from "./ai-reply.server";
import { allTemplates } from "./app-types";
import { clientStats, placesOf } from "./client-filters";
import { creditsFor } from "./credits";
import { isLooping } from "./ai-reply";
import { answerApproval } from "./booking-jobs.server";
import { readApproval } from "./deposits";
import { askGrok } from "./grok.server";
import { textHer } from "./me.server";
import {
  askUntil,
  ASSIST_TOOL,
  changeBlocked,
  clientAnswer,
  isUndo,
  moveAnswerText,
  movedText,
  undoneText,
  UNDO_FOR_MS,
  CONFIRM_FOR_MS,
  doneText,
  isThanks,
  OWNER_TEXTS,
  ownerMessages,
  parseOwnerDecision,
  pinHash,
  planOwner,
  readConfirmation,
  readTestBooking,
  TEST_BOOKING_KEEP_MS,
  TEST_BOOKING_TEXT,
  testBookingText,
  validPin,
  type OwnerBooking,
  type OwnerChange,
  type OwnerClient,
  type OwnerContext,
} from "./owner-assistant";
import { blockedText, readBlockReply } from "./block-ask";
import { blockFromReply } from "./block-ask.server";
import { linkHowText, linkSavedText, readProfileLink } from "./profile-link-ask";
import { BULK_SENDING_ON, sendBlock } from "./sending";
import { deliverTextFor } from "./sending.server";
import { networkColour, type Colour } from "./traffic-light";
import { clockIn, dayLabel, providerTimeZone, zonedTime } from "./zoned-time";

type Admin = SupabaseClient<Database>;
type Account = {
  bookaah_number: string | null;
  number_status: string;
  credits: number;
} | null;
type Row = { direction: string; sender: string; body: string; created_at: string };

const MIN = 60_000;
/** A failed answer is tried again on the next run, then she's told. */
const RETRY_FOR_MS = 150_000;

/** Answers her latest text from her own phone. */
export async function answerOwner(
  admin: Admin,
  me: Provider,
  account: Account,
  clientId: string,
  now: Date,
  due: string,
): Promise<"sent" | "skipped" | "retry"> {
  const userId = me.profile.id;
  const [{ data: recent }, { data: waiting }] = await Promise.all([
    admin
      .from("messages")
      .select("direction, sender, body, created_at")
      .eq("client_id", clientId)
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(20),
    admin
      .from("assistant_actions")
      .select("id, change, needs_pin, created_at")
      .eq("user_id", userId)
      .eq("status", "waiting")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  const rows: Row[] = [...(recent ?? [])].reverse();
  const last = rows[rows.length - 1];
  if (!last || last.direction !== "in") return "skipped";
  const t = now.getTime();
  if (t - Date.parse(last.created_at) > 3 * 60 * MIN) return "skipped";
  if (isLooping(rows)) {
    console.log("Assistant reply skipped (the same text keeps repeating)");
    return "skipped";
  }
  const mobile = me.profile.primary_mobile;
  const block = sendBlock(account, { opted_out: false, blocked: false }, 1, now);
  if (!mobile || block) {
    console.log(`Assistant reply skipped (${block ?? "no mobile"})`);
    return "skipped";
  }
  const say = (text: string) => textHer(admin, me.profile, text, { sender: "ai" });
  const drop = (id: string) =>
    admin
      .from("assistant_actions")
      .update({ status: "dropped" })
      .eq("id", id)
      .eq("status", "waiting");

  if (isUndo(last.body)) {
    await say(await undoLast(admin, me, now));
    return "sent";
  }
  // Her answer to "want me to block them and rate them red?" (owner's request, 16 Dec 2026).
  const blockReply = readBlockReply(last.body);
  // A plain "yes" belongs to a change waiting for her YES and PIN, if there is one.
  if (blockReply && (blockReply.word === "block" || !waiting)) {
    const phone = await blockFromReply(admin, me.profile.id, blockReply.digits, new Date(t));
    if (phone) {
      await say(blockedText(phone));
      return "sent";
    }
  }
  // A link to her ad: saved as her profile link, which her assistant sends clients who ask for
  // more info or photos (owner's request, 14 Dec 2026).
  const link = readProfileLink(last.body);
  // Only when it's mostly the link, or she has none yet, so "text Tom my link …" still goes to Grok.
  if (
    link &&
    (!me.profile.personal_link.trim() || last.body.trim().length <= link.length + 40) &&
    !/\b(text|send|tell|message)\b/i.test(last.body)
  ) {
    const { error } = await admin
      .from("profiles")
      .update({ personal_link: link })
      .eq("id", me.profile.id);
    if (!error) {
      await say(linkSavedText(link));
      return "sent";
    }
  }
  // Her answer to "can you add your profile link?" without a link in it: how to send one.
  if (!me.profile.personal_link.trim()) {
    const { data: acct } = await admin
      .from("accounts")
      .select("onboard_sent")
      .eq("user_id", me.profile.id)
      .maybeSingle();
    const sent = (acct?.onboard_sent ?? {}) as Record<string, string>;
    const asked = sent["link_ask"] ? Date.parse(sent["link_ask"]) : 0;
    if (asked && t - asked < 2 * 24 * 60 * MIN && !sent["link_how"]) {
      const { data: first } = await admin.rpc("claim_onboard", {
        p_user: me.profile.id,
        p_key: "link_how",
        p_count_last: false,
      });
      if (first === true) {
        await say(linkHowText());
        return "sent";
      }
    }
  }
  // ACCEPT, DECLINE or DEPOSIT: her answer to the booking waiting for her OK.
  const approval = readApproval(last.body);
  if (approval) {
    const answer = await answerApproval(admin, me, approval, now);
    if (answer) {
      await say(answer);
      return "sent";
    }
  }

  // "Put a test booking in at 12pm tomorrow": the try-it text the app suggests. It goes in her
  // Calendar for an hour, texts no one, and is taken out an hour from now.
  const test = readTestBooking(last.body, now, me.zone);
  if (test) {
    await say(await addTestBooking(admin, me, clientId, test, now));
    return "sent";
  }

  const heard = readConfirmation(last.body);
  const pending = waiting && t - Date.parse(waiting.created_at) < CONFIRM_FOR_MS ? waiting : null;
  if (waiting && !pending) {
    await drop(waiting.id);
    if (heard.answer === "yes" || heard.answer === "pin_only") {
      await say(OWNER_TEXTS.expired);
      return "sent";
    }
  }

  if (!pending && (heard.answer === "yes" || heard.answer === "no" || isThanks(last.body))) {
    // Just "ok" or "thanks" to an alert or a done text: nothing to answer, and no credit spent,
    // unless the assistant had asked her a question.
    const prev = [...rows].reverse().find((r) => r.direction === "out");
    const askedHer = prev?.sender === "ai" && /\?\s*$/.test(prev.body);
    if (!askedHer) return "skipped";
  }

  if (pending) {
    if (heard.answer === "no") {
      await drop(pending.id);
      await say(OWNER_TEXTS.dropped);
      return "sent";
    }
    if (heard.answer === "yes" || (heard.answer === "pin_only" && pending.needs_pin)) {
      if (pending.needs_pin) {
        const kept = me.profile.assistant_pin_hash;
        const right =
          !!heard.pin &&
          validPin(heard.pin) &&
          !!kept &&
          (await pinHash(userId, heard.pin)) === kept;
        if (!right) {
          await drop(pending.id);
          await say(OWNER_TEXTS.wrongPin);
          return "sent";
        }
      }
      // Claimed first, so the change is done once even if two runs overlap.
      const { data: claimed } = await admin
        .from("assistant_actions")
        .update({ status: "done", done_at: now.toISOString() })
        .eq("id", pending.id)
        .eq("status", "waiting")
        .select("id")
        .maybeSingle();
      if (!claimed) return "skipped";
      const change = pending.change as unknown as OwnerChange;
      const ctx = await ownerContext(admin, me, account, rows, now);
      const blocked = changeBlocked(change, ctx);
      if (blocked) {
        await admin.from("assistant_actions").update({ status: "failed" }).eq("id", pending.id);
        await say(blocked);
        return "sent";
      }
      let text: string;
      try {
        const done = await carryOut(admin, me, change, ctx, say);
        text = done.text;
        if (done.undo) {
          await admin
            .from("assistant_actions")
            .update({ undo: done.undo as NonNullable<Json> })
            .eq("id", pending.id);
        }
      } catch (e) {
        console.error("Assistant change failed", e instanceof Error ? e.message : e);
        await admin.from("assistant_actions").update({ status: "failed" }).eq("id", pending.id);
        text = OWNER_TEXTS.changeFailed;
      }
      await say(text);
      return "sent";
    }
    // Anything else is a new instruction, so the change waiting for her is dropped.
    await drop(pending.id);
  }

  const ctx = await ownerContext(admin, me, account, rows, now);
  const result = await askGrok(ownerMessages(ctx), ASSIST_TOOL);
  const decision = result.ok ? parseOwnerDecision(result.args) : null;
  if (!decision) {
    if (!result.ok && result.error === "no_key") {
      console.error("Assistant: Grok isn't connected (Worker secret XAI_API_KEY)");
      return "skipped";
    }
    if (t - Date.parse(due) < RETRY_FOR_MS) return "retry";
    await say(OWNER_TEXTS.failed);
    return "sent";
  }
  const plan = planOwner(decision, ctx);
  if (plan.kind === "do") {
    // Everyday changes happen straight away; she's told what was done and can reply UNDO.
    let text: string;
    try {
      const done = await carryOut(admin, me, plan.change, ctx, say);
      text = done.text;
      const asking = plan.change.kind === "move_booking" && plan.change.ask && done.asked;
      const { error } = await admin.from("assistant_actions").insert({
        user_id: userId,
        change: plan.change as unknown as NonNullable<Json>,
        summary: text,
        status: asking ? "asking" : "done",
        done_at: asking ? null : now.toISOString(),
        undo: (done.undo ?? null) as Json,
        client_id: plan.change.kind === "move_booking" ? plan.change.clientId : null,
        expires_at:
          asking && plan.change.kind === "move_booking"
            ? askUntil(now, new Date(done.oldStart ?? plan.change.starts_at)).toISOString()
            : null,
      });
      if (error) console.error("Assistant change not recorded", error.message);
    } catch (e) {
      console.error("Assistant change failed", e instanceof Error ? e.message : e);
      text = OWNER_TEXTS.changeFailed;
    }
    await say(text);
    return "sent";
  }
  if (plan.kind === "confirm") {
    const { error } = await admin.from("assistant_actions").insert({
      user_id: userId,
      change: plan.change as unknown as NonNullable<Json>,
      summary: plan.text,
      needs_pin: plan.needsPin,
    });
    if (error) {
      console.error("Assistant change not saved", error.message);
      await say(OWNER_TEXTS.failed);
      return "sent";
    }
  }
  await say(plan.text);
  return "sent";
}

/** Everything the assistant needs to answer her: her calendar, clients, services and credits. */
async function ownerContext(
  admin: Admin,
  me: Provider,
  account: Account,
  rows: Row[],
  now: Date,
): Promise<OwnerContext> {
  const userId = me.profile.id;
  const [clientsQ, bookingsQ, historyQ, statsQ, periodsQ] = await Promise.all([
    admin
      .from("clients")
      .select("id, phone, nickname, location, opted_out, blocked, is_spam")
      .eq("user_id", userId)
      .eq("is_me", false)
      .order("last_message_at", { ascending: false, nullsFirst: false })
      .limit(1000),
    admin
      .from("bookings")
      .select("id, client_id, starts_at, ends_at, minutes, service_name, kind, price_cents, status")
      .eq("user_id", userId)
      .neq("status", "cancelled")
      .gt("ends_at", new Date(now.getTime() - 12 * 60 * MIN).toISOString())
      .lt("starts_at", new Date(now.getTime() + 120 * 24 * 60 * MIN).toISOString())
      .order("starts_at")
      .limit(80),
    admin
      .from("bookings")
      .select("client_id, status, attendance, rating, starts_at")
      .eq("user_id", userId)
      .limit(5000),
    admin.rpc("network_stats", { p_user: userId }),
    admin.from("work_periods").select("location").eq("user_id", userId).limit(200),
  ]);
  const clients = clientsQ.data ?? [];
  const stats = clientStats(historyQ.data ?? []);
  const colours = new Map<string, Colour>(
    (statsQ.data ?? []).map((r) => [
      r.phone,
      networkColour({
        bookings: r.bookings,
        providers: r.providers,
        attended: r.attended,
        noShows: r.no_shows,
        redProviders: r.red_providers,
        orangeRatings: r.orange_ratings,
        ratings: r.ratings,
      }),
    ]),
  );
  const byId = new Map(clients.map((c) => [c.id, c]));
  const ownerClients: OwnerClient[] = clients.map((c) => ({
    id: c.id,
    phone: c.phone,
    nickname: c.nickname,
    location: c.location,
    seen: stats.get(c.id)?.seen ?? 0,
    booked: stats.get(c.id)?.booked ?? 0,
    colour: colours.get(c.phone) ?? "grey",
    opted_out: c.opted_out,
    blocked: c.blocked,
    is_spam: c.is_spam,
  }));
  const bookings: OwnerBooking[] = (bookingsQ.data ?? []).map((b) => ({
    id: b.id,
    clientId: b.client_id,
    starts_at: b.starts_at,
    ends_at: b.ends_at,
    minutes: b.minutes,
    nickname: byId.get(b.client_id)?.nickname ?? "",
    phone: byId.get(b.client_id)?.phone ?? "",
    service_name: b.service_name,
    kind: b.kind,
    price_cents: b.price_cents,
    status: b.status,
  }));
  return {
    now,
    zone: me.zone,
    workingName: me.profile.working_name,
    assistantName: me.profile.assistant_name,
    homeCity: me.profile.home_city,
    usualLocation: me.profile.location_text,
    primaryMobile: me.profile.primary_mobile,
    signatureOn: me.profile.signature_on,
    days: me.ctx.freeDays,
    bookings,
    clients: ownerClients,
    services: me.ctx.services,
    bufferMinutes: me.profile.buffer_minutes,
    credits: account?.credits ?? 0,
    pinSet: me.profile.assistant_pin_hash !== "",
    templates: allTemplates(me.profile.templates).map((t) => ({ name: t.name, text: t.text })),
    places: placesOf(periodsQ.data ?? [], clients),
    conversation: rows
      .filter((r) => r.body.trim())
      .map((r) => ({ from: r.direction === "in" ? "her" : "assistant", body: r.body })),
  };
}

/** Texts one client from her Bookaah number on her say-so. True when it went. */
async function textClient(
  admin: Admin,
  userId: string,
  to: { clientId: string | null; phone: string },
  body: string,
  bookingId: string | null = null,
): Promise<boolean> {
  let clientId = to.clientId;
  if (!clientId) {
    const { data: existing } = await admin
      .from("clients")
      .select("id, is_me")
      .eq("user_id", userId)
      .eq("phone", to.phone)
      .maybeSingle();
    if (existing?.is_me) return false;
    clientId = existing?.id ?? null;
    if (!clientId) {
      const { data: made } = await admin
        .from("clients")
        .insert({ user_id: userId, phone: to.phone })
        .select("id")
        .single();
      clientId = made?.id ?? null;
    }
  }
  if (!clientId) return false;
  const { data: message, error } = await admin
    .from("messages")
    .insert({
      user_id: userId,
      client_id: clientId,
      direction: "out",
      sender: "ai",
      body,
      credits: creditsFor(body),
      delivery: "waiting",
      booking_id: bookingId,
    })
    .select("id")
    .single();
  if (error || !message) return false;
  return (await deliverTextFor(userId, message.id)).status === "sent";
}

type Done = {
  text: string;
  /** What UNDO needs to put it back, or nothing when it can't be undone. */
  undo?: Record<string, unknown> | null;
  /** A move: the client was asked. */
  asked?: boolean;
  /** A move: when the booking was. */
  oldStart?: string;
};

type DayRow = { day: string; is_off: boolean; start_time: string | null; end_time: string | null };

/** Does a change, and says how it went (with what UNDO needs). */
async function carryOut(
  admin: Admin,
  me: Provider,
  change: OwnerChange,
  ctx: OwnerContext,
  say: (text: string) => Promise<unknown>,
): Promise<Done> {
  const userId = me.profile.id;
  const fail = (what: string, error: { message: string } | null) => {
    if (error) throw new Error(`${what}: ${error.message}`);
  };
  const daysBefore = async (days: string[]): Promise<DayRow[]> => {
    const { data } = await admin
      .from("day_overrides")
      .select("day, is_off, start_time, end_time")
      .eq("user_id", userId)
      .in("day", days);
    return data ?? [];
  };
  switch (change.kind) {
    case "set_hours": {
      const before = await daysBefore([change.day]);
      const { error } = await admin.from("day_overrides").upsert(
        {
          user_id: userId,
          day: change.day,
          is_off: false,
          start_time: change.start,
          end_time: change.end,
        },
        { onConflict: "user_id,day" },
      );
      fail("Hours not saved", error);
      return { text: doneText(change, ctx), undo: { days: [change.day], before } };
    }
    case "day_off": {
      const before = await daysBefore(change.days);
      const { error } = await admin.from("day_overrides").upsert(
        change.days.map((day) => ({
          user_id: userId,
          day,
          is_off: true,
          start_time: null,
          end_time: null,
        })),
        { onConflict: "user_id,day" },
      );
      fail("Days off not saved", error);
      return { text: doneText(change, ctx), undo: { days: change.days, before } };
    }
    case "move_booking": {
      const { data: old } = await admin
        .from("bookings")
        .select("starts_at, ends_at, status")
        .eq("id", change.bookingId)
        .eq("user_id", userId)
        .maybeSingle();
      if (!old || old.status === "cancelled") {
        return { text: "That booking's been cancelled, so I haven't moved it." };
      }
      if (change.ask) {
        // Ask the client first; the booking moves only when they say yes.
        const ok = await textClient(
          admin,
          userId,
          { clientId: change.clientId, phone: "" },
          change.clientText,
          change.bookingId,
        );
        return {
          text: doneText(change, ctx, ok ? { ok: 1, failed: 0 } : { ok: 0, failed: 1 }),
          asked: ok,
          oldStart: old.starts_at,
        };
      }
      const moved = await moveBooking(admin, userId, change);
      if (!moved) return { text: "That booking's been cancelled, so I haven't moved it." };
      let sent = { ok: 0, failed: 0 };
      if (change.clientText) {
        const ok = await textClient(
          admin,
          userId,
          { clientId: change.clientId, phone: "" },
          change.clientText,
          change.bookingId,
        );
        sent = ok ? { ok: 1, failed: 0 } : { ok: 0, failed: 1 };
      }
      return {
        text: doneText(change, ctx, sent),
        undo: { booking: { id: change.bookingId, ...old } },
      };
    }
    case "cancel_bookings": {
      const { data: before } = await admin
        .from("bookings")
        .select("id, status")
        .in(
          "id",
          change.bookings.map((b) => b.id),
        )
        .eq("user_id", userId);
      const { data, error } = await admin
        .from("bookings")
        .update({ status: "cancelled" })
        .in(
          "id",
          change.bookings.map((b) => b.id),
        )
        .eq("user_id", userId)
        .neq("status", "cancelled")
        .select("id");
      fail("Bookings not cancelled", error);
      const done = new Set((data ?? []).map((b) => b.id));
      const cancelled = change.bookings.filter((b) => done.has(b.id));
      if (cancelled.length === 0) return { text: "Those bookings were already cancelled." };
      const sent = { ok: 0, failed: 0 };
      if (change.clientText) {
        for (const b of cancelled) {
          const ok = await textClient(
            admin,
            userId,
            { clientId: b.clientId, phone: "" },
            change.clientText,
            b.id,
          );
          if (ok) sent.ok += 1;
          else sent.failed += 1;
        }
      }
      return {
        text: doneText({ ...change, bookings: cancelled }, ctx, sent),
        undo:
          cancelled.length === 1
            ? { bookings: (before ?? []).filter((b) => done.has(b.id)) }
            : null,
      };
    }
    case "add_booking": {
      let clientId = change.clientId;
      if (!clientId) {
        const { data: existing } = await admin
          .from("clients")
          .select("id, is_me")
          .eq("user_id", userId)
          .eq("phone", change.phone)
          .maybeSingle();
        if (existing?.is_me) return { text: "That's your own number, so I haven't booked it." };
        clientId = existing?.id ?? null;
        if (!clientId) {
          const { data: made, error } = await admin
            .from("clients")
            .insert({ user_id: userId, phone: change.phone })
            .select("id")
            .single();
          fail("Client not saved", error);
          clientId = made?.id ?? null;
        }
      }
      if (!clientId) throw new Error("Client not saved");
      const { data: booking, error } = await admin
        .from("bookings")
        .insert({
          user_id: userId,
          client_id: clientId,
          made_by: "assistant",
          starts_at: change.starts_at,
          ends_at: change.ends_at,
          minutes: change.minutes,
          kind: change.booking_kind,
          service_id: change.service_id,
          service_name: change.service_name,
          price_cents: change.price_cents,
          status: "booked",
          state: me.stateOn(change.day),
        })
        .select("id")
        .single();
      fail("Booking not saved", error);
      return { text: doneText(change, ctx), undo: booking ? { added: booking.id } : null };
    }
    case "text_client": {
      const ok = await textClient(
        admin,
        userId,
        { clientId: change.clientId, phone: change.phone },
        change.text,
      );
      return { text: doneText(change, ctx, ok ? { ok: 1, failed: 0 } : { ok: 0, failed: 1 }) };
    }
    case "group_text": {
      if (!BULK_SENDING_ON)
        return { text: "Group texts aren't switched on yet, so I haven't sent it." };
      const n = change.clientIds.length;
      // She hears it's under way first: a big group takes a while to send.
      if (n > 10) await say(`Sending to ${n} clients now. I'll let you know when it's done.`);
      const { data: messages, error } = await admin
        .from("messages")
        .insert(
          change.clientIds.map((clientId) => ({
            user_id: userId,
            client_id: clientId,
            direction: "out",
            sender: "ai",
            body: change.text,
            credits: creditsFor(change.text),
            delivery: "waiting",
          })),
        )
        .select("id");
      fail("Group text not saved", error);
      const sent = { ok: 0, failed: 0 };
      for (const m of messages ?? []) {
        const result = await deliverTextFor(userId, m.id, true);
        if (result.status === "sent") sent.ok += 1;
        else sent.failed += 1;
      }
      return { text: doneText(change, ctx, sent) };
    }
  }
}

/** Moves a booking to its new time. False if it has been cancelled. */
async function moveBooking(
  admin: Admin,
  userId: string,
  change: Extract<OwnerChange, { kind: "move_booking" }>,
): Promise<boolean> {
  const { data, error } = await admin
    .from("bookings")
    .update({
      starts_at: change.starts_at,
      ends_at: change.ends_at,
      // The client confirmed the old time, not the new one.
      ...(change.wasConfirmed ? { status: "booked" } : {}),
    })
    .eq("id", change.bookingId)
    .eq("user_id", userId)
    .neq("status", "cancelled")
    .select("id");
  if (error) throw new Error(`Booking not moved: ${error.message}`);
  return Boolean(data?.length);
}

/** Puts back her last change, if it's within 15 minutes and can be undone. */
async function undoLast(admin: Admin, me: Provider, now: Date): Promise<string> {
  const userId = me.profile.id;
  const { data: last } = await admin
    .from("assistant_actions")
    .select("id, change, undo, done_at")
    .eq("user_id", userId)
    .eq("status", "done")
    .not("undo", "is", null)
    .gt("done_at", new Date(now.getTime() - UNDO_FOR_MS).toISOString())
    .order("done_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!last) return "There's nothing I can undo right now. Changes can be undone for 15 minutes.";
  const { data: claimed } = await admin
    .from("assistant_actions")
    .update({ status: "undone" })
    .eq("id", last.id)
    .eq("status", "done")
    .select("id")
    .maybeSingle();
  if (!claimed) return "That's already been undone.";
  const change = last.change as unknown as OwnerChange;
  const undo = (last.undo ?? {}) as {
    days?: string[];
    before?: DayRow[];
    booking?: { id: string; starts_at: string; ends_at: string; status: string };
    bookings?: { id: string; status: string }[];
    added?: string;
  };
  try {
    if (undo.days) {
      const kept = new Set((undo.before ?? []).map((d) => d.day));
      const gone = undo.days.filter((d) => !kept.has(d));
      if (gone.length) {
        await admin.from("day_overrides").delete().eq("user_id", userId).in("day", gone);
      }
      if (undo.before?.length) {
        await admin.from("day_overrides").upsert(
          undo.before.map((d) => ({ user_id: userId, ...d })),
          { onConflict: "user_id,day" },
        );
      }
    } else if (undo.booking) {
      const { id, ...was } = undo.booking;
      await admin.from("bookings").update(was).eq("id", id).eq("user_id", userId);
    } else if (undo.bookings) {
      for (const b of undo.bookings) {
        await admin
          .from("bookings")
          .update({ status: b.status })
          .eq("id", b.id)
          .eq("user_id", userId);
      }
    } else if (undo.added) {
      await admin
        .from("bookings")
        .update({ status: "cancelled" })
        .eq("id", undo.added)
        .eq("user_id", userId);
    }
  } catch (e) {
    console.error("Undo failed", e instanceof Error ? e.message : e);
    return OWNER_TEXTS.changeFailed;
  }
  const zone = providerTimeZone(me.profile.time_zone, me.profile.home_state);
  return undoneText(change, { days: me.ctx.freeDays, zone });
}

/**
 * A client's reply while she's waiting on their answer to a move. Returns null when there's no
 * move waiting on them (the usual client reply runs instead).
 */
export async function answerMoveRequest(
  admin: Admin,
  me: Provider,
  account: Account,
  clientId: string,
  now: Date,
): Promise<"sent" | "skipped" | null> {
  const userId = me.profile.id;
  const { data: ask } = await admin
    .from("assistant_actions")
    .select("id, change, created_at")
    .eq("user_id", userId)
    .eq("client_id", clientId)
    .eq("status", "asking")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!ask) return null;
  const { data: reply } = await admin
    .from("messages")
    .select("body, created_at")
    .eq("client_id", clientId)
    .eq("user_id", userId)
    .eq("direction", "in")
    .gt("created_at", ask.created_at)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!reply) return null;
  const change = ask.change as unknown as Extract<OwnerChange, { kind: "move_booking" }>;
  const answer = clientAnswer(reply.body);
  const say = (text: string) => textHer(admin, me.profile, text, { sender: "ai" });
  const settle = (status: string, extra: Record<string, unknown> = {}) =>
    admin
      .from("assistant_actions")
      .update({ status, ...extra })
      .eq("id", ask.id)
      .eq("status", "asking")
      .select("id")
      .maybeSingle();
  const ctx = await ownerContext(admin, me, account, [], now);
  if (answer !== "yes") {
    const { data: mine } = await settle("dropped");
    if (!mine) return "skipped";
    await say(moveAnswerText(answer, change, ctx, reply.body));
    return "sent";
  }
  if (changeBlocked(change, ctx)) {
    const { data: mine } = await settle("failed");
    if (!mine) return "skipped";
    await say(moveAnswerText("taken", change, ctx, reply.body));
    return "sent";
  }
  const { data: old } = await admin
    .from("bookings")
    .select("starts_at, ends_at, status")
    .eq("id", change.bookingId)
    .eq("user_id", userId)
    .maybeSingle();
  const { data: mine } = await settle("done", { done_at: now.toISOString() });
  if (!mine) return "skipped";
  if (!old || !(await moveBooking(admin, userId, change))) {
    await say(
      `${change.who} said yes, but that booking has been cancelled since, so nothing moved.`,
    );
    return "sent";
  }
  await admin
    .from("assistant_actions")
    .update({ undo: { booking: { id: change.bookingId, ...old } } })
    .eq("id", ask.id);
  const thanks = movedText(change, ctx);
  await textClient(
    admin,
    userId,
    { clientId, phone: "" },
    ctx.signatureOn && ctx.workingName.trim() ? `${thanks} ${ctx.workingName.trim()}` : thanks,
    change.bookingId,
  );
  await say(moveAnswerText("yes", change, ctx));
  return "sent";
}

/** Moves nobody answered in time: she's told the booking hasn't changed. */
export async function expireMoveRequests(admin: Admin, now: Date): Promise<void> {
  const { data: stale } = await admin
    .from("assistant_actions")
    .select("id, user_id, change")
    .eq("status", "asking")
    .lt("expires_at", now.toISOString())
    .limit(20);
  for (const ask of stale ?? []) {
    const { data: mine } = await admin
      .from("assistant_actions")
      .update({ status: "expired" })
      .eq("id", ask.id)
      .eq("status", "asking")
      .select("id")
      .maybeSingle();
    if (!mine) continue;
    const { data: profile } = await admin
      .from("profiles")
      .select("id, primary_mobile, time_zone, home_state")
      .eq("id", ask.user_id)
      .maybeSingle();
    if (!profile) continue;
    const change = ask.change as unknown as Extract<OwnerChange, { kind: "move_booking" }>;
    const zone = providerTimeZone(profile.time_zone, profile.home_state);
    await textHer(admin, profile, moveAnswerText("no_reply", change, { days: [], zone }), {
      sender: "ai",
    });
  }
}

/** Puts her test booking in (on her own Me conversation, so no client is involved). */
async function addTestBooking(
  admin: Admin,
  me: Provider,
  clientId: string,
  test: { day: string; start: string },
  now: Date,
): Promise<string> {
  const zone = me.zoneOn(test.day);
  const start = zonedTime(test.day, test.start, zone);
  if (start.getTime() < now.getTime() + 5 * MIN) {
    return `That time has already gone. Try: "${TEST_BOOKING_TEXT}"`;
  }
  const end = new Date(start.getTime() + 60 * MIN);
  const removeAt = new Date(now.getTime() + TEST_BOOKING_KEEP_MS);
  const { error } = await admin.from("bookings").insert({
    user_id: me.profile.id,
    client_id: clientId,
    starts_at: start.toISOString(),
    ends_at: end.toISOString(),
    minutes: 60,
    kind: "incall",
    service_name: "Test booking",
    price_cents: 0,
    status: "booked",
    state: me.stateOn(test.day),
    demo_until: removeAt.toISOString(),
  });
  if (error) {
    console.error("Test booking not saved", error.message);
    return "Sorry, I couldn't put the test booking in just now. Please try again in a minute.";
  }
  return testBookingText(
    `${dayLabel(test.day)} at ${clockIn(start, zone)}`,
    clockIn(removeAt, me.zone),
  );
}

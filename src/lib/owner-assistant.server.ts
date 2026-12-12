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
import { askGrok } from "./grok.server";
import { textHer } from "./me.server";
import {
  ASSIST_TOOL,
  changeBlocked,
  CONFIRM_FOR_MS,
  doneText,
  isThanks,
  OWNER_REPLIES_PER_HOUR,
  OWNER_TEXTS,
  ownerMessages,
  parseOwnerDecision,
  pinHash,
  planOwner,
  readConfirmation,
  validPin,
  type OwnerBooking,
  type OwnerChange,
  type OwnerClient,
  type OwnerContext,
} from "./owner-assistant";
import { BULK_SENDING_ON, sendBlock } from "./sending";
import { deliverTextFor } from "./sending.server";
import { networkColour, type Colour } from "./traffic-light";

type Admin = SupabaseClient<Database>;
type Account = {
  bookaah_number: string | null;
  number_status: string;
  credits: number;
  period_ends_at: string | null;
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
  const lately = rows.filter(
    (r) => r.direction === "out" && r.sender === "ai" && t - Date.parse(r.created_at) <= 60 * MIN,
  ).length;
  if (lately >= OWNER_REPLIES_PER_HOUR) {
    console.log("Assistant reply skipped (too many this hour)");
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
        text = await carryOut(admin, me, change, ctx, say);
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
    primaryMobile: me.profile.primary_mobile,
    signatureOn: me.profile.signature_on,
    days: me.ctx.freeDays,
    bookings,
    clients: ownerClients,
    services: me.ctx.services,
    bufferMinutes: me.profile.buffer_minutes,
    credits: account?.credits ?? 0,
    periodEnds: account?.period_ends_at ? new Date(account.period_ends_at) : null,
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

/** Does a change she said YES to, and says how it went. */
async function carryOut(
  admin: Admin,
  me: Provider,
  change: OwnerChange,
  ctx: OwnerContext,
  say: (text: string) => Promise<unknown>,
): Promise<string> {
  const userId = me.profile.id;
  const fail = (what: string, error: { message: string } | null) => {
    if (error) throw new Error(`${what}: ${error.message}`);
  };
  switch (change.kind) {
    case "set_hours": {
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
      return doneText(change, ctx);
    }
    case "day_off": {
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
      return doneText(change, ctx);
    }
    case "move_booking": {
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
      fail("Booking not moved", error);
      if (!data?.length) return "That booking's been cancelled, so I haven't moved it.";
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
      return doneText(change, ctx, sent);
    }
    case "cancel_bookings": {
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
      if (cancelled.length === 0) return "Those bookings were already cancelled.";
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
      return doneText({ ...change, bookings: cancelled }, ctx, sent);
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
        if (existing?.is_me) return "That's your own number, so I haven't booked it.";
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
      const { error } = await admin.from("bookings").insert({
        user_id: userId,
        client_id: clientId,
        starts_at: change.starts_at,
        ends_at: change.ends_at,
        minutes: change.minutes,
        kind: change.booking_kind,
        service_id: change.service_id,
        service_name: change.service_name,
        price_cents: change.price_cents,
        status: "booked",
        state: me.stateOn(change.day),
      });
      fail("Booking not saved", error);
      return doneText(change, ctx);
    }
    case "text_client": {
      const ok = await textClient(
        admin,
        userId,
        { clientId: change.clientId, phone: change.phone },
        change.text,
      );
      return doneText(change, ctx, ok ? { ok: 1, failed: 0 } : { ok: 0, failed: 1 });
    }
    case "group_text": {
      if (!BULK_SENDING_ON) return "Group texts aren't switched on yet, so I haven't sent it.";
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
      return doneText(change, ctx, sent);
    }
  }
}

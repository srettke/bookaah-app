/**
 * The Sales area's server side: who may use it, texting from the sales number, saving replies,
 * and the every-minute work (queued first messages, the sales AI's answers, linking leads who
 * signed up, the 3-day follow-up, and nudges to people who registered but haven't paid). Texts go straight through Mobile Message from SALES_NUMBER and are paid
 * from the Mobile Message balance, not from any provider's credits.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";
import { askGrok, grokConnected } from "./grok.server";
import { MOBILE_MESSAGE_API, mobileMessageAuth } from "./mobile-message.server";
import { pushToUser } from "./push.server";
import { sha256Hex, type InboundText } from "./replies";
import {
  readSalesAnswer,
  SALES_ADMIN_MOBILES,
  SALES_NUMBER,
  SALES_PER_MINUTE,
  FOLLOW_UP_AFTER_MS,
  FOLLOW_UP_MESSAGE,
  followUpDue,
  withPersonalLink,
  VIDEO_AFTER_MS,
  videoDue,
  videoMessage,
  SALES_REPLY_WAIT_MS,
  SALES_TOOL,
  salesChat,
  statusAfter,
  type LeadStatus,
} from "./sales";
import { sendOutcome, supplierNumber } from "./sending";

type Admin = SupabaseClient<Database>;

/** Whether this signed-in person is the owner (by the mobile they sign in with). */
export async function isSalesAdmin(admin: Admin, userId: string): Promise<boolean> {
  const { data } = await admin
    .from("profiles")
    .select("primary_mobile")
    .eq("id", userId)
    .maybeSingle();
  return Boolean(data?.primary_mobile && SALES_ADMIN_MOBILES.includes(data.primary_mobile));
}

/** Texts any Australian mobile from the sales number. True when Mobile Message took it. */
export async function textFromSalesNumber(
  phone: string,
  body: string,
  id: string,
): Promise<boolean> {
  const auth = mobileMessageAuth();
  const from = supplierNumber(SALES_NUMBER);
  const to = supplierNumber(phone);
  if (!auth || !from || !to) return false;
  let status = 599;
  let json: unknown = null;
  try {
    const res = await fetch(`${MOBILE_MESSAGE_API}/v1/messages`, {
      method: "POST",
      headers: { Authorization: auth, "Content-Type": "application/json", "Idempotency-Key": id },
      body: JSON.stringify({
        enable_unicode: true,
        messages: [{ to, message: body, sender: from, custom_ref: id }],
      }),
    });
    status = res.status;
    const text = await res.text();
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
    if (!res.ok) console.error(`Sales text failed [${status}]: ${text.slice(0, 300)}`);
  } catch (e) {
    console.error("Sales text: request failed", e instanceof Error ? e.message : e);
  }
  return sendOutcome(status, json).ok;
}

/** Texts one lead from the sales number and keeps the text in their thread. */
export async function sendSalesText(
  admin: Admin,
  lead: { id: string; phone: string },
  body: string,
  author: "sam" | "ai",
): Promise<boolean> {
  const id = crypto.randomUUID();
  const ok = await textFromSalesNumber(lead.phone, body, id);
  await admin.from("sales_messages").insert({
    id,
    lead_id: lead.id,
    direction: "out",
    author,
    body,
    delivery: ok ? "sent" : "failed",
  });
  await admin
    .from("sales_leads")
    .update({ last_message_at: new Date().toISOString() })
    .eq("id", lead.id);
  return ok;
}

async function notifySam(admin: Admin, title: string, body: string) {
  const { data: owners } = await admin
    .from("profiles")
    .select("id")
    .in("primary_mobile", SALES_ADMIN_MOBILES);
  for (const o of owners ?? []) {
    try {
      await pushToUser(admin, o.id, { title, body, url: "/app/sales", tag: "sales", badge: 0 });
    } catch (e) {
      console.error("Sales notification not sent", e instanceof Error ? e.message : e);
    }
  }
}

const QUIET: LeadStatus[] = ["new", "queued", "sent", "failed"];

/** A text to the sales number: saved in the lead's thread, STOP honoured, the AI's answer scheduled. */
export async function receiveSalesText(admin: Admin, text: InboundText): Promise<void> {
  let { data: lead } = await admin
    .from("sales_leads")
    .select("id, status, ai_on")
    .eq("phone", text.from)
    .maybeSingle();
  if (!lead) {
    const made = await admin
      .from("sales_leads")
      .insert({ phone: text.from, source: "Texted the sales number first", status: "replied" })
      .select("id, status, ai_on")
      .single();
    lead = made.data;
  }
  if (!lead) return;
  const ref = await sha256Hex(text.key);
  const { error } = await admin
    .from("sales_messages")
    .insert({ lead_id: lead.id, direction: "in", author: "lead", body: text.body, ref });
  // Already saved (the supplier sent it again).
  if (error) return;

  const now = new Date();
  if (text.stop) {
    await admin
      .from("sales_leads")
      .update({
        status: "opted_out",
        ai_on: false,
        ai_due_at: null,
        last_message_at: now.toISOString(),
        unread: true,
      })
      .eq("id", lead.id);
    return;
  }
  const status = lead.status as LeadStatus;
  const answer = lead.ai_on && !text.automated && status !== "opted_out" && grokConnected();
  await admin
    .from("sales_leads")
    .update({
      status: QUIET.includes(status) ? "replied" : status,
      last_message_at: now.toISOString(),
      unread: true,
      ai_due_at: answer ? new Date(now.getTime() + SALES_REPLY_WAIT_MS).toISOString() : null,
    })
    .eq("id", lead.id);
  if (!answer) await notifySam(admin, "Bookaah sales", "A lead replied and needs you.");
}

async function sendQueued(admin: Admin) {
  for (let i = 0; i < SALES_PER_MINUTE; i++) {
    const { data: id } = await admin.rpc("claim_sales_send");
    if (!id) return;
    const { data: lead } = await admin
      .from("sales_leads")
      .select("id, phone, first_message")
      .eq("id", id)
      .maybeSingle();
    if (!lead?.first_message) continue;
    const ok = await sendSalesText(admin, lead, lead.first_message, "sam");
    if (!ok) await admin.from("sales_leads").update({ status: "failed" }).eq("id", lead.id);
  }
}

async function answerDue(admin: Admin, now: Date) {
  const { data: due } = await admin
    .from("sales_leads")
    .select("id")
    .not("ai_due_at", "is", null)
    .lte("ai_due_at", now.toISOString())
    .limit(5);
  for (const d of due ?? []) {
    const { data: claimed } = await admin.rpc("claim_sales_reply", { p_lead: d.id });
    if (!claimed) continue;
    const { data: lead } = await admin
      .from("sales_leads")
      .select("id, phone, name, status, ai_on, code")
      .eq("id", d.id)
      .maybeSingle();
    if (!lead?.ai_on || lead.status === "opted_out") continue;
    const { data: thread } = await admin
      .from("sales_messages")
      .select("direction, body")
      .eq("lead_id", lead.id)
      .order("created_at")
      .limit(60);
    const result = await askGrok(
      salesChat(
        lead.name,
        (thread ?? []).map((m) => ({
          direction: m.direction === "in" ? "in" : "out",
          body: m.body,
        })),
        lead.code,
      ),
      SALES_TOOL,
    );
    if (!result.ok) {
      await admin
        .from("sales_leads")
        .update({ status: "handover", ai_on: false })
        .eq("id", lead.id);
      await notifySam(admin, "Bookaah sales", "The sales AI couldn’t answer a lead. Over to you.");
      continue;
    }
    const answer = readSalesAnswer(result.args);
    const sent = await sendSalesText(admin, lead, answer.reply, "ai");
    const before = lead.status as LeadStatus;
    const next = statusAfter(before, answer);
    await admin
      .from("sales_leads")
      .update({
        status: next,
        ai_on: answer.action === "reply" && sent,
      })
      .eq("id", lead.id);
    if (next === "handover" || !sent) {
      await notifySam(admin, "Bookaah sales", `${lead.name || "A lead"} needs you.`);
    } else if (next === "interested" && before !== "interested") {
      await notifySam(admin, "Bookaah sales", `${lead.name || "A lead"} is interested.`);
    }
  }
}

/** Links leads to the accounts they signed up with, and marks them signed up and paid. */
export async function refreshSignUps(admin: Admin) {
  const { error } = await admin.rpc("refresh_sales_signups");
  if (error) console.error("Sales sign-ups not refreshed", error.message);
}

/** The video text, 24 hours after the first text, to leads who haven't replied or registered. */
async function sendVideoTexts(admin: Admin, now: Date) {
  const { data: due } = await admin
    .from("sales_leads")
    .select("id, phone, code, status, sent_at, video_sent_at")
    .eq("status", "sent")
    .is("video_sent_at", null)
    .lte("sent_at", new Date(now.getTime() - VIDEO_AFTER_MS).toISOString())
    .limit(200);
  for (const lead of due ?? []) {
    if (!videoDue(lead, now)) continue;
    const { data: claimed } = await admin
      .from("sales_leads")
      .update({ video_sent_at: now.toISOString() })
      .eq("id", lead.id)
      .eq("status", "sent")
      .is("video_sent_at", null)
      .select("id");
    if (!claimed?.length) continue;
    await sendSalesText(admin, lead, videoMessage(lead.code), "ai");
  }
}

/** One follow-up, 3 days after the first text, to leads who never replied. */
async function sendFollowUps(admin: Admin, now: Date) {
  const { data: due } = await admin
    .from("sales_leads")
    .select("id, phone, code, status, sent_at, followed_up_at")
    .eq("status", "sent")
    .is("followed_up_at", null)
    .lte("sent_at", new Date(now.getTime() - FOLLOW_UP_AFTER_MS).toISOString())
    .limit(100);
  for (const lead of due ?? []) {
    if (!followUpDue(lead, now)) continue;
    // Claimed first, so two runs never send the same follow-up.
    const { data: claimed } = await admin
      .from("sales_leads")
      .update({ followed_up_at: now.toISOString() })
      .eq("id", lead.id)
      .eq("status", "sent")
      .is("followed_up_at", null)
      .select("id");
    if (!claimed?.length) continue;
    await sendSalesText(admin, lead, withPersonalLink(FOLLOW_UP_MESSAGE, lead.code), "ai");
  }
}

/** The Sales area's every-minute work. */
export async function runSales(admin: Admin, now: Date): Promise<void> {
  await sendQueued(admin);
  await answerDue(admin, now);
  await refreshSignUps(admin);
  await sendVideoTexts(admin, now);
  await sendFollowUps(admin, now);
  const { runSignupNudges } = await import("./signup-nudges.server");
  await runSignupNudges(admin, now);
}

/**
 * Her "Me" conversation (scope 4.2 and 7): the texts between her own mobile and her Bookaah
 * number. Booking and stuck texts, the welcome text, her instructions and the assistant's answers
 * all go through it, so they take credits and are sent once, like any text. It's a clients row
 * marked is_me, never a client: it's left out of client lists, bulk sends and unread counts.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";
import { creditsFor } from "./credits";
import { welcomeText } from "./owner-assistant";
import { deliverTextFor, type DeliverResult } from "./sending.server";

type Admin = SupabaseClient<Database>;

/** Her Me conversation's id: found by her mobile (and marked as hers), or made. */
export async function meConversation(
  admin: Admin,
  userId: string,
  mobile: string,
): Promise<string | null> {
  const { data: existing } = await admin
    .from("clients")
    .select("id, is_me")
    .eq("user_id", userId)
    .eq("phone", mobile)
    .maybeSingle();
  if (existing) {
    if (!existing.is_me) {
      await admin.from("clients").update({ is_me: true, ai_on: false }).eq("id", existing.id);
    }
    return existing.id;
  }
  const { data: made, error } = await admin
    .from("clients")
    .insert({ user_id: userId, phone: mobile, nickname: "Me", is_me: true, ai_on: false })
    .select("id")
    .single();
  if (error || !made) {
    console.error("Her own conversation not made", error?.message);
    return null;
  }
  return made.id;
}

/**
 * Texts her own mobile from her Bookaah number. Booking and stuck alerts are "system" texts; the
 * assistant's own words (its answers and the welcome) are "ai".
 */
export async function textHer(
  admin: Admin,
  profile: { id: string; primary_mobile: string },
  body: string,
  opts: { bookingId?: string | null; sender?: "system" | "ai" } = {},
): Promise<DeliverResult | null> {
  if (!profile.primary_mobile) return null;
  const clientId = await meConversation(admin, profile.id, profile.primary_mobile);
  if (!clientId) return null;
  const { data: message, error } = await admin
    .from("messages")
    .insert({
      user_id: profile.id,
      client_id: clientId,
      direction: "out",
      sender: opts.sender ?? "system",
      body,
      credits: creditsFor(body),
      delivery: "waiting",
      booking_id: opts.bookingId ?? null,
    })
    .select("id")
    .single();
  if (error || !message) {
    console.error("Text to her not saved", error?.message);
    return null;
  }
  const result = await deliverTextFor(profile.id, message.id);
  if (result.status !== "sent") console.error(`Text to her not sent (${result.reason})`);
  return result;
}

/**
 * The welcome text from her Bookaah number, once her number is ready (owner's request, 12 Dec
 * 2026). Sent once: claimed in the database first, so two screens asking together send one.
 */
export async function welcomeFor(admin: Admin, userId: string): Promise<boolean> {
  const [{ data: profile }, { data: account }] = await Promise.all([
    admin
      .from("profiles")
      .select("id, working_name, assistant_name, primary_mobile, welcome_sent_at")
      .eq("id", userId)
      .maybeSingle(),
    admin
      .from("accounts")
      .select("bookaah_number, number_status")
      .eq("user_id", userId)
      .maybeSingle(),
  ]);
  if (!profile?.primary_mobile || profile.welcome_sent_at) return false;
  if (!account?.bookaah_number || account.number_status !== "active") return false;
  const { data: claimed } = await admin
    .from("profiles")
    .update({ welcome_sent_at: new Date().toISOString() })
    .eq("id", userId)
    .is("welcome_sent_at", null)
    .select("id")
    .maybeSingle();
  if (!claimed) return false;
  const result = await textHer(
    admin,
    profile,
    welcomeText(profile.working_name, profile.assistant_name),
    { sender: "ai" },
  );
  return result?.status === "sent";
}

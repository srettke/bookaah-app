/**
 * Sends the nudges in signup-nudges.ts: to people who registered but haven't paid, from the sales
 * number, kept in a Sales conversation so the sales assistant sees them if she replies. Each
 * nudge is claimed on the account (nudges_sent) before it goes, so none goes twice. Nobody who
 * has replied STOP to the sales number is texted.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";
import { paymentsOn } from "./payments.server";
import { SALES_ADMIN_MOBILES } from "./sales";
import { sendSalesText } from "./sales.server";
import { NUDGE_OFFSETS_MS, nudgeDue, nudgeText, quietHours } from "./signup-nudges";
import { providerTimeZone } from "./zoned-time";

type Admin = SupabaseClient<Database>;

const LOOK_BACK_MS = NUDGE_OFFSETS_MS[NUDGE_OFFSETS_MS.length - 1]! + 2 * 24 * 60 * 60 * 1000;

export async function runSignupNudges(admin: Admin, now: Date): Promise<void> {
  if (!paymentsOn()) return;
  const { data: accounts } = await admin
    .from("accounts")
    .select("user_id, created_at, nudges_sent")
    .is("signup_paid_at", null)
    .is("bookaah_number", null)
    .lt("nudges_sent", NUDGE_OFFSETS_MS.length)
    .gte("created_at", new Date(now.getTime() - LOOK_BACK_MS).toISOString())
    .limit(200);
  for (const a of accounts ?? []) {
    const plan = nudgeDue(new Date(a.created_at), a.nudges_sent, now);
    if (!plan) continue;
    const { data: profile } = await admin
      .from("profiles")
      .select("primary_mobile, setup_done_at, time_zone, home_state")
      .eq("id", a.user_id)
      .maybeSingle();
    const mobile = profile?.primary_mobile;
    if (!mobile || SALES_ADMIN_MOBILES.includes(mobile)) continue;
    if (plan.send && quietHours(now, providerTimeZone(profile.time_zone, profile.home_state))) {
      continue; // Waits for the morning.
    }

    // Her Sales conversation: made if she hasn't got one, so a reply reaches the sales assistant.
    await admin
      .from("sales_leads")
      .upsert(
        { phone: mobile, source: "Registered on Bookaah", status: "signed_up", user_id: a.user_id },
        { onConflict: "phone", ignoreDuplicates: true },
      );
    const { data: lead } = await admin
      .from("sales_leads")
      .select("id, phone, status, code")
      .eq("phone", mobile)
      .maybeSingle();
    const optedOut = lead?.status === "opted_out";

    const { data: claimed } = await admin
      .from("accounts")
      .update({
        nudges_sent: optedOut ? NUDGE_OFFSETS_MS.length : plan.nextCount,
        nudged_at: now.toISOString(),
      })
      .eq("user_id", a.user_id)
      .eq("nudges_sent", a.nudges_sent)
      .select("user_id");
    if (!claimed?.length || optedOut || !plan.send || !lead) continue;
    await sendSalesText(
      admin,
      lead,
      nudgeText(plan.index, Boolean(profile.setup_done_at), lead.code),
      "ai",
    );
  }
}

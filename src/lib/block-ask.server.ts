import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";
import { blockAskText } from "./block-ask";

type Admin = SupabaseClient<Database>;

/**
 * A one-off (owner's request, 16 Dec 2026): Amber's assistant asks her, once, whether to block the
 * client whose number ends in 089 and rate them red. Nothing else is checked automatically.
 */
const ONE_OFF = { mobile: "+61466643405", endsWith: "089" };

export async function runBlockAsks(admin: Admin, _now: Date): Promise<void> {
  const { data: p } = await admin
    .from("profiles")
    .select("id, primary_mobile, working_name, assistant_name")
    .eq("primary_mobile", ONE_OFF.mobile)
    .maybeSingle();
  if (!p?.primary_mobile) return;
  const { data: client } = await admin
    .from("clients")
    .select("id, phone")
    .eq("user_id", p.id)
    .eq("is_me", false)
    .eq("blocked", false)
    .like("phone", `%${ONE_OFF.endsWith}`)
    .limit(1)
    .maybeSingle();
  if (!client) return;
  const { data: first } = await admin.rpc("claim_onboard", {
    p_user: p.id,
    p_key: `block_ask:${client.id}`,
    p_count_last: false,
  });
  if (first !== true) return;
  const { textHer } = await import("./me.server");
  await textHer(
    admin,
    { id: p.id, primary_mobile: p.primary_mobile },
    blockAskText({
      workingName: p.working_name,
      assistantName: p.assistant_name,
      phone: client.phone,
    }),
    { sender: "ai" },
  );
}

/**
 * Her reply to an ask: blocks the number and rates it red. Returns the number blocked, or null if
 * there was no matching ask in the last 2 days.
 */
export async function blockFromReply(
  admin: Admin,
  userId: string,
  digits: string | null,
  now: Date,
): Promise<string | null> {
  const { data: account } = await admin
    .from("accounts")
    .select("onboard_sent")
    .eq("user_id", userId)
    .maybeSingle();
  const sent = (account?.onboard_sent ?? {}) as Record<string, string>;
  const asks = Object.entries(sent)
    .filter(([k, v]) => k.startsWith("block_ask:") && now.getTime() - Date.parse(v) < 2 * 86400000)
    .sort((a, b) => Date.parse(b[1]) - Date.parse(a[1]))
    .map(([k]) => k.slice("block_ask:".length));
  if (!asks.length) return null;
  const { data: clients } = await admin
    .from("clients")
    .select("id, phone")
    .eq("user_id", userId)
    .in("id", asks);
  const ordered = asks
    .map((id) => clients?.find((c) => c.id === id))
    .filter((c): c is { id: string; phone: string } => Boolean(c));
  const target = digits
    ? ordered.find((c) => c.phone.replace(/\D/g, "").endsWith(digits))
    : ordered.length === 1 || !digits
      ? ordered[0]
      : undefined;
  if (!target) return null;
  await admin.from("clients").update({ blocked: true, ai_on: false }).eq("id", target.id);
  await admin.from("client_ratings").upsert(
    {
      user_id: userId,
      client_id: target.id,
      phone: target.phone,
      colour: "red",
      updated_at: now.toISOString(),
    },
    { onConflict: "user_id,phone" },
  );
  return target.phone;
}

/**
 * Every minute: client texts from the last 3 days that are explicit or abusive get one ask to her,
 * from her own Bookaah number, about blocking that number (once per number, claimed in
 * accounts.onboard_sent as block_ask:<client id>). Owner's request, 16 Dec 2026.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";
import { blockAskText, isExplicit } from "./block-ask";

type Admin = SupabaseClient<Database>;

export async function runBlockAsks(admin: Admin, now: Date): Promise<void> {
  const since = new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000).toISOString();
  const { data: rows } = await admin
    .from("messages")
    .select("user_id, client_id, body, clients!inner(phone, blocked, is_me, is_spam)")
    .eq("direction", "in")
    .eq("clients.is_me", false)
    .eq("clients.blocked", false)
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(500);
  const seen = new Set<string>();
  for (const r of rows ?? []) {
    if (!r.client_id || seen.has(r.client_id) || !isExplicit(r.body)) continue;
    seen.add(r.client_id);
    try {
      const { data: account } = await admin
        .from("accounts")
        .select("bookaah_number, onboard_sent")
        .eq("user_id", r.user_id)
        .maybeSingle();
      const sent = (account?.onboard_sent ?? {}) as Record<string, string>;
      const key = `block_ask:${r.client_id}`;
      if (!account?.bookaah_number || sent[key]) continue;
      const { data: first } = await admin.rpc("claim_onboard", {
        p_user: r.user_id,
        p_key: key,
        p_count_last: false,
      });
      if (first !== true) continue;
      const { data: p } = await admin
        .from("profiles")
        .select("id, primary_mobile, working_name, assistant_name")
        .eq("id", r.user_id)
        .maybeSingle();
      if (!p?.primary_mobile) continue;
      const client = r.clients as unknown as { phone: string };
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
    } catch (e) {
      console.error("Block ask not sent", e instanceof Error ? e.message : e);
    }
  }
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

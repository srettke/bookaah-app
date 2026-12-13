import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function admin() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}

/**
 * The invite link on her phone, from someone else's bookaah.com/r/<code>: links her account to
 * them once, before she pays the sign-up, and never to herself.
 */
export const claimReferral = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ code: z.string().regex(/^[0-9a-f]{4}[a-z]{0,2}$/) }).parse(d))
  .handler(async ({ data, context }): Promise<{ linked: boolean }> => {
    const db = await admin();
    const { data: referrer } = await db
      .from("accounts")
      .select("user_id")
      .eq("referral_code", data.code)
      .maybeSingle();
    if (!referrer || referrer.user_id === context.userId) return { linked: false };
    const { data: rows } = await db
      .from("accounts")
      .update({ referred_by: referrer.user_id })
      .eq("user_id", context.userId)
      .is("referred_by", null)
      .is("signup_paid_at", null)
      .select("user_id");
    return { linked: Boolean(rows?.length) };
  });

/** Her own invite code, made the first time she asks. */
export const myReferralCode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ code: string | null }> => {
    const db = await admin();
    const { data } = await db.rpc("referral_code_for", { p_user: context.userId });
    return { code: data ?? null };
  });

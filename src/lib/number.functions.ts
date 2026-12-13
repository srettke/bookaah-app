import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { welcomeFor } from "./me.server";
import { orderNumberFor, type NumberResult } from "./number.server";
import { ISSUE_NUMBERS } from "./payments";
import { paymentsOn } from "./payments.server";

/** Gets the signed-in person their Bookaah number and first week of credits, once setup is finished. */
export const activateNumber = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<NumberResult> => {
    const { data: profile } = await context.supabase
      .from("profiles")
      .select("setup_done_at")
      .eq("id", context.userId)
      .maybeSingle();
    if (!profile?.setup_done_at) return { status: "failed", number: null };
    // With payments on, a new number comes only after the $200 is paid (owner's decision, 10 Dec 2026).
    if (paymentsOn()) {
      const { data: account } = await context.supabase
        .from("accounts")
        .select("signup_paid_at, bookaah_number")
        .eq("user_id", context.userId)
        .maybeSingle();
      if (!account?.bookaah_number && !account?.signup_paid_at)
        return { status: "unpaid", number: null };
      // Test prices: numbers aren't bought while payments are being tested.
      if (!account?.bookaah_number && !ISSUE_NUMBERS) return { status: "held", number: null };
    }
    const result = await orderNumberFor(context.userId);
    // Her assistant says hello from her new number (owner's request, 12 Dec 2026).
    if (result.status === "active") {
      try {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        await welcomeFor(supabaseAdmin, context.userId);
        const { textNumberReady } = await import("./onboarding.server");
        await textNumberReady(supabaseAdmin, context.userId);
      } catch (e) {
        console.error("Welcome text not sent", e instanceof Error ? e.message : e);
      }
    }
    return result;
  });

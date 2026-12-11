import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { orderNumberFor, type NumberResult } from "./number.server";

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
    return orderNumberFor(context.userId);
  });

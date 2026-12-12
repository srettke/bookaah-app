import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { welcomeFor } from "./me.server";

/** Sends her the welcome text from her Bookaah number, if her number is ready and it hasn't gone. */
export const sendWelcome = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<boolean> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    return welcomeFor(supabaseAdmin, context.userId);
  });

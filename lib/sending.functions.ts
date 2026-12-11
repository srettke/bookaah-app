import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { deliverBulkFor, deliverTextFor, type DeliverResult } from "./sending.server";

/** Sends one of the signed-in person's waiting texts as an SMS. */
export const deliverText = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ messageId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }): Promise<DeliverResult> =>
    deliverTextFor(context.userId, data.messageId),
  );

/** How many bulk texts one call sends; the screen calls again for the rest. */
const BULK_CHUNK = 5;

/** Sends a handful of the signed-in person's waiting bulk texts. */
export const deliverBulk = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ messageIds: z.array(z.string().uuid()).min(1).max(BULK_CHUNK) }).parse(d),
  )
  .handler(async ({ data, context }) => deliverBulkFor(context.userId, data.messageIds));

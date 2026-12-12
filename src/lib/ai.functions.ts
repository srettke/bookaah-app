import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { AiPreview } from "./ai-reply";
import { previewReply } from "./ai-reply.server";
import { grokConnected, grokModel } from "./grok.server";

/** Whether Grok's key is in the Worker's settings, and which model answers. Never the key itself. */
export const getAiStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async (): Promise<{ connected: boolean; model: string }> => ({
    connected: grokConnected(),
    model: grokModel(),
  }));

/** What the AI would reply to a sample text, with her real settings. Nothing is sent or booked. */
export const tryAiReply = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ text: z.string().trim().min(1).max(320) }).parse(d))
  .handler(async ({ data, context }): Promise<AiPreview> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    return previewReply(supabaseAdmin, context.userId, data.text);
  });

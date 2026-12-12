import { definePlugin } from "nitro";

/**
 * Runs once a minute on Cloudflare (the cron in wrangler.jsonc). The AI answers each client
 * conversation whose reply is due (src/lib/ai-reply.server.ts).
 */
export default definePlugin((nitroApp) => {
  nitroApp.hooks.hook("cloudflare:scheduled", async () => {
    const { supabaseAdmin } = await import("../integrations/supabase/client.server");
    const { runDueReplies } = await import("../lib/ai-reply.server");
    const answered = await runDueReplies(supabaseAdmin);
    if (answered) console.log(`AI replies sent: ${answered}`);
  });
});

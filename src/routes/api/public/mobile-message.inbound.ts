import { createFileRoute } from "@tanstack/react-router";
import { readInbound, sha256Hex, signatureOk } from "@/lib/replies";

/** Mobile Message calls this when someone texts a Bookaah number. Only signed calls are accepted. */
export const Route = createFileRoute("/api/public/mobile-message/inbound")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env["MOBILE_MESSAGE_WEBHOOK_SECRET"];
        if (!secret) return new Response("Not set up", { status: 503 });

        const raw = await request.text();
        const ok = await signatureOk(
          secret,
          request.headers.get("x-mm-timestamp") ?? "",
          raw,
          request.headers.get("x-mm-signature") ?? "",
          Date.now(),
        );
        if (!ok) return new Response("Invalid signature", { status: 401 });

        let payload: unknown = null;
        try {
          payload = JSON.parse(raw);
        } catch {
          return new Response("ok");
        }
        const text = readInbound(payload);
        if (!text) return new Response("ok");

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        // Texts to the owner's sales number belong to the Sales area, not a provider.
        const { SALES_NUMBER } = await import("@/lib/sales");
        if (text.to === SALES_NUMBER) {
          try {
            const { receiveSalesText } = await import("@/lib/sales.server");
            await receiveSalesText(supabaseAdmin, text);
          } catch (e) {
            console.error("Sales text not saved", e instanceof Error ? e.message : e);
            return new Response("Try again", { status: 500 });
          }
          return new Response("ok");
        }
        const { data: outcome, error } = await supabaseAdmin.rpc("receive_text", {
          p_to: text.to,
          p_from: text.from,
          p_body: text.body,
          p_ref: await sha256Hex(text.key),
          p_stop: text.stop,
        });
        if (error) {
          console.error("Inbound text not saved", error.message);
          return new Response("Try again", { status: 500 });
        }
        if (outcome === "saved") {
          // The text is saved either way; a notification that fails mustn't make the supplier resend it.
          try {
            const { notifyNewText } = await import("@/lib/push.server");
            await notifyNewText(supabaseAdmin, text);
          } catch (e) {
            console.error("New-text notification not sent", e instanceof Error ? e.message : e);
          }
          // The AI answers a minute or so later, from the job that runs every minute.
          try {
            const { scheduleReply } = await import("@/lib/ai-reply.server");
            await scheduleReply(supabaseAdmin, text);
          } catch (e) {
            console.error("AI reply not scheduled", e instanceof Error ? e.message : e);
          }
        }
        return new Response("ok");
      },
    },
  },
});

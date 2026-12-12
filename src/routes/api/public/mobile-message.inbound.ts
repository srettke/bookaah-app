import { createFileRoute } from "@tanstack/react-router";
import { readInbound, sha256Hex, signatureOk } from "@/lib/replies";
import { generateBookingReply } from "@/lib/ai.server";
import { deliverTextFor } from "@/lib/sending.server";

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
          // Push notification (non-blocking)
          try {
            const { notifyNewText } = await import("@/lib/push.server");
            await notifyNewText(supabaseAdmin, text);
          } catch (e) {
            console.error("New-text notification not sent", e instanceof Error ? e.message : e);
          }

          // AI auto-reply if enabled for this client
          try {
            const { data: account } = await supabaseAdmin
              .from("accounts")
              .select("user_id")
              .eq("bookaah_number", text.to)
              .eq("number_status", "active")
              .maybeSingle();

            if (account && !text.stop) {
              const { data: client } = await supabaseAdmin
                .from("clients")
                .select("id, ai_on")
                .eq("user_id", account.user_id)
                .eq("phone", text.from)
                .maybeSingle();

              const { data: profile } = await supabaseAdmin
                .from("profiles")
                .select("ai_on")
                .eq("id", account.user_id)
                .maybeSingle();

              if (client?.ai_on && profile?.ai_on !== false) {
                const delayMs = 15_000 + Math.floor(Math.random() * 105_000); // 15–120s
                console.log(`AI reply scheduled for client ${client.id} in ${Math.round(delayMs / 1000)}s`);

                void (async () => {
                  await new Promise((r) => setTimeout(r, delayMs));
                  try {
                    const reply = await generateBookingReply(supabaseAdmin, account.user_id, client.id);
                    if (reply) {
                      const messageId = crypto.randomUUID();
                      await supabaseAdmin.from("messages").insert({
                        id: messageId,
                        user_id: account.user_id,
                        client_id: client.id,
                        direction: "out",
                        sender: "ai",
                        body: reply.slice(0, 1600),
                        credits: 1,
                        delivery: "waiting",
                      });
                      await deliverTextFor(account.user_id, messageId);
                      console.log("AI booking reply sent", client.id);
                    }
                  } catch (e) {
                    console.error("Delayed AI reply failed", e);
                  }
                })();
              }
            }
          } catch (e) {
            console.error("AI auto-reply setup failed", e);
          }
        }

        return new Response("ok");
      },
    },
  },
});

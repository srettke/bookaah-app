import { createFileRoute } from "@tanstack/react-router";

import { stripeSignatureOk } from "@/lib/payments";
import { handleStripeEvent } from "@/lib/payments.server";

/**
 * Stripe calls this when a payment completes or fails. Only calls signed with the webhook's
 * secret (STRIPE_WEBHOOK_SECRET) are read; each payment is applied once however often it's sent.
 */
export const Route = createFileRoute("/api/public/stripe/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env["STRIPE_WEBHOOK_SECRET"]?.trim() ?? "";
        const raw = await request.text();
        const ok = await stripeSignatureOk(
          secret,
          request.headers.get("stripe-signature"),
          raw,
          Math.floor(Date.now() / 1000),
        );
        if (!ok) return new Response("Bad signature", { status: 400 });
        let event: Record<string, unknown>;
        try {
          event = JSON.parse(raw) as Record<string, unknown>;
        } catch {
          return new Response("Bad body", { status: 400 });
        }
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        try {
          await handleStripeEvent(supabaseAdmin, event);
        } catch (e) {
          console.error("Stripe event failed", e instanceof Error ? e.message : e);
          // Stripe tries again later.
          return new Response("Not handled", { status: 500 });
        }
        return Response.json({ received: true });
      },
    },
  },
});

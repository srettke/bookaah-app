import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  paymentsOn,
  paymentsTestMode,
  settleCheckout,
  startCheckoutFor,
  type CheckoutResult,
  type SettleResult,
} from "./payments.server";

async function admin() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}

/** Whether payments are switched on (a Stripe key is set), and whether they're test payments. */
export const billingStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async (): Promise<{ on: boolean; test: boolean }> => ({
    on: paymentsOn(),
    test: paymentsTestMode(),
  }));

/** A Stripe Checkout page for her sign-up or a top-up of one of the packs. */
export const startCheckout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        kind: z.enum(["signup", "topup"]),
        origin: z.string().max(200),
        pack: z.enum(["p1000", "p400", "p100"]).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }): Promise<CheckoutResult> =>
    startCheckoutFor(await admin(), context.userId, data.kind, data.origin, data.pack),
  );

/** When she's back from Stripe: settles the page if it's paid (the webhook may not have yet). */
export const confirmCheckout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        sessionId: z
          .string()
          .regex(/^cs_[A-Za-z0-9_]+$/)
          .max(200),
      })
      .parse(d),
  )
  .handler(async ({ data, context }): Promise<SettleResult> =>
    settleCheckout(await admin(), data.sessionId, context.userId),
  );

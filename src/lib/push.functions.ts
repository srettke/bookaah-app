import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { testNotification } from "./notify";
import { badgeFor, pushToUser, vapidKeys, type PushResult } from "./push.server";
import { pushEndpointOk } from "./web-push";

async function admin() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}

/** Bookaah's public push key, which a phone needs to turn notifications on. */
export const getPushKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async (): Promise<{ publicKey: string }> => ({
    publicKey: (await vapidKeys(await admin())).publicKey,
  }));

const subscription = z.object({
  endpoint: z.string().url().max(2000),
  p256dh: z.string().min(80).max(100),
  auth: z.string().min(16).max(44),
});

/** Saves this phone's notifications for the signed-in provider. */
export const savePushSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => subscription.parse(d))
  .handler(async ({ data, context }): Promise<{ ok: boolean }> => {
    if (!pushEndpointOk(data.endpoint)) return { ok: false };
    const db = await admin();
    // A phone's notifications belong to whoever turned them on there last.
    await db.from("push_subscriptions").delete().eq("endpoint", data.endpoint);
    const { error } = await db
      .from("push_subscriptions")
      .insert({ user_id: context.userId, ...data });
    if (error) console.error("Push subscription not saved", error.message);
    return { ok: !error };
  });

/** Stops notifications to this phone. */
export const removePushSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ endpoint: z.string().url().max(2000) }).parse(d))
  .handler(async ({ data, context }): Promise<{ ok: boolean }> => {
    const { error } = await (
      await admin()
    )
      .from("push_subscriptions")
      .delete()
      .eq("endpoint", data.endpoint)
      .eq("user_id", context.userId);
    return { ok: !error };
  });

/** Sends a test notification to every phone the provider has turned notifications on for. */
export const sendTestPush = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<PushResult> => {
    const db = await admin();
    return pushToUser(db, context.userId, testNotification(await badgeFor(db, context.userId)), {
      evenIfPaused: true,
    });
  });

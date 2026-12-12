import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database, Json } from "@/integrations/supabase/types";
import { notificationsPaused, parseNotifications } from "./app-types";
import { newTextNotification, parsePreview, type PushMessage } from "./notify";
import { formatPhone } from "./phone";
import {
  encryptPush,
  isVapidKeys,
  newVapidKeys,
  pushEndpointOk,
  vapidAuthorization,
  type VapidKeys,
} from "./web-push";

type Admin = SupabaseClient<Database>;

const VAPID_NAME = "vapid";
/** Who push services contact about Bookaah's pushes. */
const VAPID_SUBJECT = "https://bookaah.com";
/** How long a push service keeps trying a phone that's off. */
const KEEP_SECONDS = 24 * 60 * 60;

let cachedKeys: VapidKeys | null = null;

/**
 * Bookaah's push signing key. Made by the server the first time it's needed and kept in
 * server_keys, which only server code can read, so no one ever copies a private key around.
 */
export async function vapidKeys(admin: Admin): Promise<VapidKeys> {
  if (cachedKeys) return cachedKeys;
  const read = async (): Promise<VapidKeys | null> => {
    const { data, error } = await admin
      .from("server_keys")
      .select("value")
      .eq("name", VAPID_NAME)
      .maybeSingle();
    if (error) throw new Error(`server_keys: ${error.message}`);
    return isVapidKeys(data?.value) ? data.value : null;
  };
  let keys = await read();
  if (!keys) {
    // If two calls make a key at the same moment, the first one saved is the one both use.
    const { error } = await admin
      .from("server_keys")
      .upsert(
        { name: VAPID_NAME, value: (await newVapidKeys()) as unknown as NonNullable<Json> },
        { onConflict: "name", ignoreDuplicates: true },
      );
    if (error) throw new Error(`server_keys: ${error.message}`);
    keys = await read();
  }
  if (!keys) throw new Error("no_push_key");
  cachedKeys = keys;
  return keys;
}

export type PushResult = { sent: number; failed: number; removed: number };

/**
 * Sends one notification to every phone the provider has turned notifications on for. Nothing
 * goes while she has notifications switched off (`notificationsPaused`), except a test she asks
 * for. Callers that must reach her anyway text her instead when nothing was sent.
 */
export async function pushToUser(
  admin: Admin,
  userId: string,
  message: PushMessage,
  opts: { evenIfPaused?: boolean } = {},
): Promise<PushResult> {
  if (!opts.evenIfPaused) {
    const { data: profile } = await admin
      .from("profiles")
      .select("notifications")
      .eq("id", userId)
      .maybeSingle();
    if (notificationsPaused(profile?.notifications)) return { sent: 0, failed: 0, removed: 0 };
  }
  const { data: subs, error } = await admin
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .eq("user_id", userId);
  if (error) throw new Error(`push_subscriptions: ${error.message}`);
  if (!subs.length) return { sent: 0, failed: 0, removed: 0 };

  const keys = await vapidKeys(admin);
  const body = new TextEncoder().encode(JSON.stringify(message));
  const now = Math.floor(Date.now() / 1000);

  const outcomes = await Promise.all(
    subs.map(async (s): Promise<"sent" | "failed" | "gone"> => {
      if (!pushEndpointOk(s.endpoint)) return "gone";
      try {
        const response = await fetch(s.endpoint, {
          method: "POST",
          headers: {
            Authorization: await vapidAuthorization(keys, s.endpoint, VAPID_SUBJECT, now),
            "Content-Encoding": "aes128gcm",
            "Content-Type": "application/octet-stream",
            TTL: String(KEEP_SECONDS),
            Urgency: "high",
          },
          body: await encryptPush(body, s.p256dh, s.auth),
        });
        // 404 and 410 mean the phone has unsubscribed or the app was removed.
        if (response.status === 404 || response.status === 410) return "gone";
        if (response.ok) return "sent";
        console.error(
          `Push refused (${response.status}) by ${new URL(s.endpoint).hostname}: ${(await response.text()).slice(0, 200)}`,
        );
        return "failed";
      } catch (e) {
        console.error("Push not sent", e instanceof Error ? e.message : e);
        return "failed";
      }
    }),
  );

  const gone = subs.filter((_, i) => outcomes[i] === "gone").map((s) => s.id);
  const sent = subs.filter((_, i) => outcomes[i] === "sent").map((s) => s.id);
  if (gone.length) await admin.from("push_subscriptions").delete().in("id", gone);
  if (sent.length) {
    await admin
      .from("push_subscriptions")
      .update({ last_sent_at: new Date().toISOString() })
      .in("id", sent);
  }
  return {
    sent: sent.length,
    removed: gone.length,
    failed: outcomes.filter((o) => o === "failed").length,
  };
}

/** The number for the app icon: unread client texts plus booking requests waiting for an OK. */
export async function badgeFor(admin: Admin, userId: string): Promise<number> {
  const { data, error } = await admin.rpc("badge_count", { p_user: userId });
  if (error) {
    console.error("badge_count", error.message);
    return 0;
  }
  return typeof data === "number" ? data : 0;
}

/**
 * Tells the provider a client has texted her Bookaah number, if she has that alert on.
 * New client texts never become texts to her own mobile: incoming texts are free.
 */
export async function notifyNewText(
  admin: Admin,
  text: { to: string; from: string; body: string },
): Promise<void> {
  const { data: account } = await admin
    .from("accounts")
    .select("user_id")
    .eq("bookaah_number", text.to)
    .maybeSingle();
  if (!account) return;
  const userId = account.user_id;

  const [{ data: profile }, { data: client }] = await Promise.all([
    admin
      .from("profiles")
      .select("notifications, notify_preview, primary_mobile")
      .eq("id", userId)
      .maybeSingle(),
    admin
      .from("clients")
      .select("id, nickname, phone, blocked, is_spam, is_me")
      .eq("user_id", userId)
      .eq("phone", text.from)
      .maybeSingle(),
  ]);
  // Her own mobile (a reply to a booking text) is her hidden "Me" conversation, not a client.
  if (!profile || !client || client.blocked || client.is_spam || client.is_me) return;
  if (profile.primary_mobile && profile.primary_mobile === text.from) return;
  if (!parseNotifications(profile.notifications).new_text) return;

  const name = client.nickname.trim() || formatPhone(client.phone);
  await pushToUser(
    admin,
    userId,
    newTextNotification(
      parsePreview(profile.notify_preview),
      { clientId: client.id, name },
      text.body,
      await badgeFor(admin, userId),
    ),
  );
}

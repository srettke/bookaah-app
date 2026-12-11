import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import {
  getPushKey,
  removePushSubscription,
  savePushSubscription,
  sendTestPush,
} from "@/lib/push.functions";
import { keyChanged, pushSupport, SERVICE_WORKER_URL, type PushSupport } from "@/lib/push-support";
import { fromB64url } from "@/lib/web-push";

export type PushState = "checking" | "on" | "off" | "blocked" | Exclude<PushSupport, "supported">;

/** Turning this phone's notifications on and off, and sending a test. */
export function usePush() {
  const getKey = useServerFn(getPushKey);
  const save = useServerFn(savePushSubscription);
  const remove = useServerFn(removePushSubscription);
  const test = useServerFn(sendTestPush);
  const [state, setState] = useState<PushState>("checking");
  const [busy, setBusy] = useState(false);
  const key = useRef<string | null>(null);

  useEffect(() => {
    const support = pushSupport();
    if (support !== "supported") {
      setState(support);
      return;
    }
    let live = true;
    // Fetched now, so a tap can ask for permission straight away: iPhones only ask from a tap.
    getKey()
      .then((r) => {
        key.current = r.publicKey;
      })
      .catch(() => undefined);
    (async () => {
      if (Notification.permission === "denied") return "blocked" as const;
      const reg = await navigator.serviceWorker.register(SERVICE_WORKER_URL);
      const sub = await reg.pushManager.getSubscription();
      return sub && Notification.permission === "granted" ? ("on" as const) : ("off" as const);
    })()
      .then((s) => live && setState(s))
      .catch(() => live && setState("off"));
    return () => {
      live = false;
    };
  }, [getKey]);

  async function turnOn() {
    setBusy(true);
    try {
      // First thing in the tap, before anything else is awaited.
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "blocked" : "off");
        return;
      }
      const reg = await navigator.serviceWorker.register(SERVICE_WORKER_URL);
      await navigator.serviceWorker.ready;
      const wanted = fromB64url(key.current ?? (key.current = (await getKey()).publicKey));
      let sub = await reg.pushManager.getSubscription();
      if (sub && keyChanged(sub.options.applicationServerKey, wanted)) {
        await sub.unsubscribe();
        sub = null;
      }
      sub ??= await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: wanted,
      });
      const keys = sub.toJSON().keys ?? {};
      const saved = await save({
        data: { endpoint: sub.endpoint, p256dh: keys["p256dh"] ?? "", auth: keys["auth"] ?? "" },
      });
      if (!saved.ok) {
        await sub.unsubscribe().catch(() => undefined);
        toast.error("Notifications couldn’t be turned on for this phone. Please try again.");
        setState("off");
        return;
      }
      setState("on");
      toast.success("Notifications are on for this phone");
    } catch (e) {
      console.error(e);
      toast.error("Notifications couldn’t be turned on. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function turnOff() {
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration(SERVICE_WORKER_URL);
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await remove({ data: { endpoint: sub.endpoint } });
        await sub.unsubscribe();
      }
      setState("off");
      toast.success("Notifications are off for this phone");
    } catch (e) {
      console.error(e);
      toast.error("That didn’t work. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function sendTest() {
    setBusy(true);
    try {
      const r = await test();
      if (r.sent > 0) toast.success("Sent. It should pop up in a few seconds.");
      else
        toast.error("No notification went out. Turn notifications off and on again, then retry.");
    } catch (e) {
      console.error(e);
      toast.error("The test didn’t send. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return { state, busy, turnOn, turnOff, sendTest };
}

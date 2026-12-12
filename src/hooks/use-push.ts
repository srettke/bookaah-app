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

type TurnOnStep = "permission" | "worker" | "key" | "subscribe" | "save";

/** What she's told when turning notifications on doesn't work, by the step it stopped at. */
export const TURN_ON_ERRORS: Record<TurnOnStep | "blocked" | "dismissed", string> = {
  blocked:
    "Notifications are blocked for Bookaah on this phone. Turn them on in your phone’s settings (on an iPhone: Settings › Notifications › Bookaah), then try again.",
  dismissed: "Notifications weren’t turned on. Tap again and choose Allow.",
  permission:
    "Your phone didn’t ask about notifications. Open Bookaah from your Home Screen and try again.",
  worker:
    "Bookaah couldn’t get this phone ready for notifications. Close Bookaah fully, open it again and retry.",
  key: "Bookaah couldn’t get ready to send notifications. Please try again in a minute.",
  subscribe:
    "Your phone didn’t let Bookaah turn notifications on. Close Bookaah fully, open it from your Home Screen and retry.",
  save: "Notifications couldn’t be turned on for this phone. Please try again.",
};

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
    let step: TurnOnStep = "permission";
    try {
      // First thing in the tap, before anything else is awaited.
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "blocked" : "off");
        // Never silent: say why nothing happened.
        if (permission === "denied") toast.error(TURN_ON_ERRORS.blocked);
        else toast(TURN_ON_ERRORS.dismissed);
        return;
      }
      step = "worker";
      const reg = await navigator.serviceWorker.register(SERVICE_WORKER_URL);
      await navigator.serviceWorker.ready;
      step = "key";
      const wanted = fromB64url(key.current ?? (key.current = (await getKey()).publicKey));
      step = "subscribe";
      let sub = await reg.pushManager.getSubscription();
      if (sub && keyChanged(sub.options.applicationServerKey, wanted)) {
        await sub.unsubscribe();
        sub = null;
      }
      sub ??= await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: wanted,
      });
      step = "save";
      const keys = sub.toJSON().keys ?? {};
      const saved = await save({
        data: { endpoint: sub.endpoint, p256dh: keys["p256dh"] ?? "", auth: keys["auth"] ?? "" },
      });
      if (!saved.ok) {
        await sub.unsubscribe().catch(() => undefined);
        toast.error(TURN_ON_ERRORS.save);
        setState("off");
        return;
      }
      setState("on");
      toast.success("Notifications are on for this phone");
    } catch (e) {
      console.error(`Notifications not turned on (${step})`, e);
      toast.error(TURN_ON_ERRORS[step]);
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

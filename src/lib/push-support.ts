/**
 * Whether this phone can get Bookaah's notifications, and the number on the app icon.
 * iPhones only allow notifications for apps added to the Home Screen (iOS 16.4 or later).
 */

export type PushSupport = "supported" | "install-first" | "update-phone" | "unsupported";

export type PushEnv = {
  serviceWorker: boolean;
  pushManager: boolean;
  notification: boolean;
  ios: boolean;
  standalone: boolean;
};

export function pushSupportFrom(env: PushEnv): PushSupport {
  if (env.serviceWorker && env.pushManager && env.notification) return "supported";
  // In Safari on an iPhone the parts only appear once Bookaah is opened from the Home Screen.
  if (env.ios) return env.standalone ? "update-phone" : "install-first";
  return "unsupported";
}

export function pushEnv(): PushEnv {
  if (typeof window === "undefined") {
    return {
      serviceWorker: false,
      pushManager: false,
      notification: false,
      ios: false,
      standalone: false,
    };
  }
  const nav = navigator as Navigator & { standalone?: boolean };
  const ios =
    /iPad|iPhone|iPod/.test(nav.userAgent) ||
    (nav.platform === "MacIntel" && nav.maxTouchPoints > 1);
  return {
    serviceWorker: "serviceWorker" in nav,
    pushManager: "PushManager" in window,
    notification: "Notification" in window,
    ios,
    standalone:
      window.matchMedia?.("(display-mode: standalone)").matches === true || nav.standalone === true,
  };
}

export const pushSupport = (): PushSupport => pushSupportFrom(pushEnv());

/** Puts the count on the app icon, or clears it. Quietly does nothing where icons can't show one. */
export function showBadge(count: number): void {
  if (typeof navigator === "undefined") return;
  const nav = navigator as Navigator & {
    setAppBadge?: (n?: number) => Promise<void>;
    clearAppBadge?: () => Promise<void>;
  };
  try {
    const done = count > 0 ? nav.setAppBadge?.(count) : nav.clearAppBadge?.();
    void done?.catch(() => undefined);
  } catch {
    // Some browsers have the function but refuse outside an installed app.
  }
}

/** Where the service worker lives. It must be at the top of the site to cover every screen. */
export const SERVICE_WORKER_URL = "/sw.js";

/** True when a phone's existing subscription was made with a different Bookaah key. */
export function keyChanged(existing: ArrayBuffer | null | undefined, wanted: Uint8Array): boolean {
  if (!existing) return false;
  const have = new Uint8Array(existing);
  if (have.length !== wanted.length) return true;
  return have.some((b, i) => b !== wanted[i]);
}

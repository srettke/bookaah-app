/**
 * Putting Bookaah on the Home Screen. Notifications and the number on the app icon only work in
 * the Home Screen app, so the app shows how straight after setup and keeps a reminder on Home.
 */

import { pushEnv } from "./push-support";

/** Where the person is opening Bookaah, which decides the steps they're shown. */
export type InstallPlatform = "installed" | "ios-safari" | "ios-other" | "android" | "desktop";

export type InstallEnv = {
  standalone: boolean;
  ios: boolean;
  iosSafari: boolean;
  android: boolean;
};

export function installPlatformFrom(env: InstallEnv): InstallPlatform {
  if (env.standalone) return "installed";
  if (env.ios) return env.iosSafari ? "ios-safari" : "ios-other";
  if (env.android) return "android";
  return "desktop";
}

/** Browsers on an iPhone other than Safari, and apps that open links inside themselves. */
const NOT_SAFARI = /CriOS|FxiOS|EdgiOS|OPiOS|GSA\/|Instagram|FBAN|FBAV|Snapchat|Line\//;

export function installEnv(): InstallEnv {
  const { ios, standalone } = pushEnv();
  const ua = typeof navigator === "undefined" ? "" : navigator.userAgent;
  return {
    standalone,
    ios,
    iosSafari: ios && /Safari\//.test(ua) && !NOT_SAFARI.test(ua),
    android: /Android/.test(ua),
  };
}

export const installPlatform = (): InstallPlatform => installPlatformFrom(installEnv());

const DONE_KEY = "bk-home-screen";
const LATER_KEY = "bk-home-screen-later";

function readStore(store: "local" | "session", key: string): string | null {
  try {
    return (store === "local" ? localStorage : sessionStorage).getItem(key);
  } catch {
    return null;
  }
}

function writeStore(store: "local" | "session", key: string, value: string): void {
  try {
    (store === "local" ? localStorage : sessionStorage).setItem(key, value);
  } catch {
    // Private browsing can refuse storage; the guide then just shows again next time.
  }
}

/** True once they've said it's on their Home Screen, or are using the Home Screen app. */
export function homeScreenDone(): boolean {
  return installPlatform() === "installed" || readStore("local", DONE_KEY) === "done";
}

export function markHomeScreenDone(): void {
  writeStore("local", DONE_KEY, "done");
}

/** "Later" holds the guide back until Bookaah is next opened; the reminder on Home stays. */
export function markHomeScreenLater(): void {
  writeStore("session", LATER_KEY, "1");
}

/** Whether the guide should open by itself: on a phone or computer browser, until it's done. */
export function shouldOpenInstallGuide(): boolean {
  return !homeScreenDone() && readStore("session", LATER_KEY) !== "1";
}

/** Chrome's own "install this app" prompt, which Android offers when Bookaah qualifies. */
type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

let waitingPrompt: InstallPromptEvent | null = null;
let listening = false;
const watchers = new Set<() => void>();

/** Starts listening as the app loads, because Chrome offers its prompt only once per page. */
export function listenForInstallPrompt(): void {
  if (listening || typeof window === "undefined") return;
  listening = true;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    waitingPrompt = e as InstallPromptEvent;
    watchers.forEach((w) => w());
  });
  window.addEventListener("appinstalled", () => {
    waitingPrompt = null;
    markHomeScreenDone();
    watchers.forEach((w) => w());
  });
}

export const canPromptInstall = (): boolean => waitingPrompt !== null;

export function watchInstallPrompt(watcher: () => void): () => void {
  watchers.add(watcher);
  return () => {
    watchers.delete(watcher);
  };
}

/** Shows Chrome's prompt. True if they chose to add Bookaah. */
export async function promptInstall(): Promise<boolean> {
  const prompt = waitingPrompt;
  if (!prompt) return false;
  waitingPrompt = null;
  await prompt.prompt();
  const { outcome } = await prompt.userChoice;
  if (outcome === "accepted") markHomeScreenDone();
  watchers.forEach((w) => w());
  return outcome === "accepted";
}

import * as DialogPrimitive from "@radix-ui/react-dialog";
import {
  BellRing,
  Copy,
  EllipsisVertical,
  Share,
  Smartphone,
  SquarePlus,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Btn, Panel } from "@/components/app/ui";
import { usePush } from "@/hooks/use-push";
import {
  canPromptInstall,
  installPlatform,
  promptInstall,
  watchInstallPrompt,
  type InstallPlatform,
} from "@/lib/install";

type Step = { icon?: LucideIcon; text: string };

const APP_LINK = "https://bookaah.com/app";

/** The steps for each kind of phone. iOS 26 keeps Share behind the ••• button by the address. */
const GUIDES: Record<
  Exclude<InstallPlatform, "installed">,
  { title: string; intro: string; steps: Step[] }
> = {
  "ios-safari": {
    title: "Put Bookaah on your Home Screen",
    intro:
      "Notifications only work when Bookaah is opened from your Home Screen, so do this now: it takes 20 seconds. Then it opens like an app.",
    steps: [
      {
        icon: Share,
        text: "Tap the Share button. On newer iPhones, tap ••• next to the address first, then Share.",
      },
      {
        icon: SquarePlus,
        text: "Tap Add to Home Screen. If you can’t see it, scroll down or tap View More.",
      },
      { text: "Leave Open as Web App on, then tap Add." },
      {
        icon: Smartphone,
        text: "Open Bookaah from your Home Screen and sign in with your mobile.",
      },
    ],
  },
  "ios-other": {
    title: "Put Bookaah on your Home Screen",
    intro:
      "Notifications only work when Bookaah is opened from your Home Screen, so do this now: it takes 20 seconds. Do it from Safari.",
    steps: [
      { icon: Copy, text: "Copy the link below, then open Safari and paste it in." },
      {
        icon: Share,
        text: "In Safari, tap the Share button (on newer iPhones, ••• then Share), then Add to Home Screen.",
      },
      { icon: Smartphone, text: "Tap Add, then open Bookaah from your Home Screen and sign in." },
    ],
  },
  android: {
    title: "Put Bookaah on your Home screen",
    intro:
      "Notifications only work when Bookaah is opened from your Home screen, so do this now: it takes 20 seconds. Then it opens like an app.",
    steps: [
      { icon: EllipsisVertical, text: "Tap ⋮ at the top right of Chrome." },
      { icon: SquarePlus, text: "Tap Add to Home screen, or Install app." },
      { icon: Smartphone, text: "Tap Install, then open Bookaah from your Home screen." },
    ],
  },
  desktop: {
    title: "Bookaah lives on your phone",
    intro:
      "It’s made for your phone. Notifications only work once it’s on your phone’s Home Screen.",
    steps: [
      { icon: Smartphone, text: "On your phone, open bookaah.com and tap Sign in." },
      { text: "Sign in with your mobile and the code we text you." },
      { text: "Bookaah then shows you how to put it on your Home Screen." },
    ],
  },
};

/**
 * How to put Bookaah on the Home Screen, for the phone they're holding. Opens by itself straight
 * after setup, before the welcome tour.
 */
export function InstallGuide({ onClose }: { onClose: (how: "done" | "later") => void }) {
  const [platform] = useState(installPlatform);
  const [canPrompt, setCanPrompt] = useState(canPromptInstall);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => watchInstallPrompt(() => setCanPrompt(canPromptInstall())), []);

  if (platform === "installed") return null;
  const guide = GUIDES[platform];
  const phone = platform !== "desktop";

  async function addWithChrome() {
    if (await promptInstall()) onClose("done");
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(APP_LINK);
      toast.success("Link copied. Now open Safari and paste it in.");
    } catch {
      toast(`Open Safari and go to ${APP_LINK}`);
    }
  }

  return (
    <DialogPrimitive.Root open>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-(--bk-ink)/45" />
        <DialogPrimitive.Content
          className="fixed inset-x-0 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-50 mx-auto w-full max-w-xl px-4 font-nunito outline-none"
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            heading.current?.focus();
          }}
          onEscapeKeyDown={(e) => {
            e.preventDefault();
            onClose(phone ? "later" : "done");
          }}
          onPointerDownOutside={(e) => e.preventDefault()}
          onInteractOutside={(e) => e.preventDefault()}
        >
          <div className="flex max-h-[calc(100dvh-2rem-env(safe-area-inset-bottom))] flex-col gap-3 overflow-y-auto rounded-3xl bg-(--bk-white) p-5 shadow-2xl">
            <DialogPrimitive.Title
              ref={heading}
              tabIndex={-1}
              className="text-[24px] leading-tight font-black text-(--bk-plum) outline-none"
            >
              {guide.title}
            </DialogPrimitive.Title>
            <DialogPrimitive.Description className="text-[17px] leading-snug text-(--bk-text)">
              {guide.intro}
            </DialogPrimitive.Description>

            {platform === "android" && canPrompt ? (
              <Btn onClick={() => void addWithChrome()}>Add to Home screen</Btn>
            ) : null}

            <ol className="flex flex-col gap-2.5" aria-label="Steps">
              {guide.steps.map((step, i) => (
                <li key={step.text} className="flex items-start gap-3">
                  <span
                    className="grid size-8 shrink-0 place-items-center rounded-full bg-(--bk-pink-soft) text-[15px] font-black text-(--bk-pink)"
                    aria-hidden="true"
                  >
                    {i + 1}
                  </span>
                  <span className="flex-1 pt-1 text-[16px] leading-snug text-(--bk-text)">
                    {step.text}
                  </span>
                  {step.icon ? (
                    <step.icon
                      className="mt-1 size-6 shrink-0 text-(--bk-plum)"
                      aria-hidden="true"
                    />
                  ) : null}
                </li>
              ))}
            </ol>

            {platform === "ios-other" ? (
              <Btn variant="outline" onClick={() => void copyLink()}>
                Copy link
              </Btn>
            ) : null}

            {phone ? (
              <p className="rounded-2xl bg-(--bk-pink-soft) p-3 text-[15px] leading-snug font-bold text-(--bk-plum)">
                Until you do, you won’t get notifications or the number on the icon when a client
                texts. Texts to your mobile from your assistant still come.
              </p>
            ) : null}

            {phone ? (
              <div className="flex gap-2 pt-1">
                <Btn variant="outline" size="md" onClick={() => onClose("later")}>
                  Later
                </Btn>
                <Btn size="md" className="flex-1" onClick={() => onClose("done")}>
                  I’ve added it
                </Btn>
              </div>
            ) : (
              <Btn onClick={() => onClose("done")}>Got it</Btn>
            )}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/** Stays on Home until Bookaah is on the Home Screen. */
export function HomeScreenReminder({ onShow }: { onShow: () => void }) {
  return (
    <Panel className="flex flex-col gap-3 border-2 border-(--bk-pink)">
      <div className="flex items-center gap-3">
        <Smartphone className="size-8 shrink-0 text-(--bk-pink)" aria-hidden="true" />
        <div className="flex min-w-0 flex-col">
          <span className="text-[17px] font-black text-(--bk-plum)">
            Put Bookaah on your Home Screen
          </span>
          <span className="text-[14px] leading-snug text-(--bk-muted)">
            You won’t get notifications until you do. It takes 20 seconds.
          </span>
        </div>
      </div>
      <Btn size="md" onClick={onShow}>
        Show me how
      </Btn>
    </Panel>
  );
}

const NUDGE_KEY = "bk-notify-nudge";

/** In the Home Screen app, asks once to turn notifications on. */
export function NotificationsNudge() {
  const push = usePush();
  const [hidden, setHidden] = useState(() => {
    try {
      return localStorage.getItem(NUDGE_KEY) === "later";
    } catch {
      return false;
    }
  });
  if (hidden || push.state !== "off") return null;

  function notNow() {
    try {
      localStorage.setItem(NUDGE_KEY, "later");
    } catch {
      // Without storage it just asks again next time.
    }
    setHidden(true);
  }

  return (
    <Panel className="flex flex-col gap-3 border-2 border-(--bk-pink)">
      <div className="flex items-center gap-3">
        <BellRing className="size-8 shrink-0 text-(--bk-pink)" aria-hidden="true" />
        <div className="flex min-w-0 flex-col">
          <span className="text-[17px] font-black text-(--bk-plum)">Turn on notifications</span>
          <span className="text-[14px] leading-snug text-(--bk-muted)">
            So you know the moment a client texts, which matters most while your assistant is off.
            You can change this in Settings.
          </span>
        </div>
      </div>
      <div className="flex gap-2">
        <Btn variant="outline" size="md" onClick={notNow}>
          Not now
        </Btn>
        <Btn size="md" className="flex-1" disabled={push.busy} onClick={() => void push.turnOn()}>
          Turn on
        </Btn>
      </div>
    </Panel>
  );
}

/**
 * On every screen while Bookaah is open in a phone's browser rather than from the Home Screen
 * (owner's request, 12 Dec 2026: notifications are critical). If she's said it's on her Home
 * Screen, it tells her to open it from the icon instead.
 */
export function HomeScreenBanner({ done, onShow }: { done: boolean; onShow: () => void }) {
  return (
    <button
      type="button"
      onClick={onShow}
      className="sticky top-0 z-30 -mx-4 -mt-5 mb-1 flex items-center gap-3 bg-(--bk-pink) px-4 py-3 text-left text-(--bk-white)"
    >
      <Smartphone className="size-6 shrink-0" aria-hidden="true" />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-[15px] leading-tight font-black">
          {done ? "Open Bookaah from your Home Screen" : "Add Bookaah to your Home Screen"}
        </span>
        <span className="text-[13px] leading-snug font-bold opacity-90">
          {done
            ? "You’re in your browser, so notifications won’t reach you here."
            : "You won’t get notifications about clients or bookings until you do."}
        </span>
      </span>
      <span className="shrink-0 rounded-full bg-(--bk-white) px-3 py-1.5 text-[13px] font-extrabold text-(--bk-pink-deep)">
        Show me how
      </span>
    </button>
  );
}

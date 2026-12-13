import { GUARANTEE_LINE, GuaranteeSeal } from "@/components/site/GuaranteeSeal";
import {
  count,
  dollars,
  PACK_CREDITS,
  PAYMENT_TRIAL,
  PER_MESSAGE,
  SIGNUP_CENTS,
  SIGNUP_CREDITS,
  TOPUP_CENTS,
} from "@/lib/payments";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";

import bookaahLogo from "@/assets/bookaah-logo.png";
import { BaseSection, HoursSection, NamesSection, ToneSection } from "@/components/app/sections";
import { ServicesEditor } from "@/components/app/services-editor";
import { Btn } from "@/components/app/ui";
import { installPlatform } from "@/lib/install";
import { supabase } from "@/integrations/supabase/client";
import {
  useActivateNumber,
  useBilling,
  useProfile,
  useSave,
  useStartCheckout,
} from "@/hooks/use-app-data";
import { useSignOut } from "@/hooks/use-sign-out";

export const Route = createFileRoute("/_authenticated/setup")({
  head: () => ({ meta: [{ title: "Set up — Bookaah" }] }),
  component: Setup,
});

const STEPS = [
  {
    n: 1,
    title: "Where you’re based",
    blurb:
      "Your state sets the time your hours and bookings are in. Your city is what your assistant tells clients.",
  },
  {
    n: 2,
    title: "Your names",
    blurb: "Your working name, and a name for your assistant: the one you text to run your diary.",
  },
  {
    n: 3,
    title: "Tone of voice",
    blurb:
      "So your assistant texts clients just like you, when you switch it on for the times you’re not working.",
  },
  {
    n: 4,
    title: "Services",
    blurb:
      "Your menu: what’s included, prices and extras. It’s what your assistant quotes, so it can keep booking for you while you’re not working.",
  },
  {
    n: 5,
    title: "Working hours",
    blurb:
      "When you work, in your local time. While you’re off, your assistant books clients into these times. Change it any time.",
  },
  { n: 8, title: "Pay and get your number", blurb: "Last step." },
] as const;

/**
 * Said first in setup (owner's request, 12 Dec 2026): Bookaah has to be on the Home Screen for
 * notifications. The step-by-step guide opens as soon as setup is finished.
 */
function HomeScreenNotice() {
  return (
    <div className="flex flex-col gap-1 rounded-2xl border-2 border-(--bk-pink) bg-(--bk-pink-soft) p-4 text-[16px] leading-snug text-(--bk-text)">
      <p className="font-extrabold text-(--bk-plum)">Bookaah lives on your Home Screen</p>
      <p>
        Notifications, and the number on the Bookaah icon when a client texts, only work once
        Bookaah is on your phone’s Home Screen. When you finish setup, we’ll show you how. It takes
        20 seconds.
      </p>
    </div>
  );
}

function Setup() {
  const { data: profile } = useProfile();
  const save = useSave();
  const navigate = useNavigate();
  const signOut = useSignOut();
  const activateNumber = useActivateNumber();
  const { data: billing } = useBilling();
  const startCheckout = useStartCheckout();
  const payNow = Boolean(billing?.on);
  const [busy, setBusy] = useState(false);

  if (!profile) return <main className="p-6 font-nunito text-(--bk-muted)">Loading…</main>;

  const stepNo = Math.min(Math.max(profile.setup_step, 1), 8);
  // The profile link moved from step 7 to the top of Services, and I'm Safe (step 6) to Settings,
  // so anyone on 6 or 7 goes on to 8.
  const index = Math.max(
    0,
    STEPS.findIndex((s) => s.n >= stepNo),
  );
  const step = STEPS[index] ?? STEPS[0];
  const shownNo = index + 2;
  const shownOf = STEPS.length + 1;
  const go = (n: number) =>
    void save(supabase.from("profiles").update({ setup_step: n }).eq("id", profile.id), [
      "profile",
    ]);
  const next = () => go(STEPS[index + 1]?.n ?? step.n);

  async function finish() {
    if (!profile) return;
    setBusy(true);
    const ok = await save(
      supabase
        .from("profiles")
        .update({ setup_done_at: new Date().toISOString() })
        .eq("id", profile.id),
      ["profile"],
    );
    if (ok && payNow) {
      // Stripe's page; she comes back to Home, where her number is ordered once it's paid.
      await startCheckout("signup");
      setBusy(false);
      return;
    }
    if (ok) await activateNumber();
    setBusy(false);
    if (ok) void navigate({ to: "/app", replace: true });
  }

  async function finishLater() {
    if (!profile) return;
    setBusy(true);
    const ok = await save(
      supabase
        .from("profiles")
        .update({ setup_done_at: new Date().toISOString() })
        .eq("id", profile.id),
      ["profile"],
    );
    setBusy(false);
    if (ok) void navigate({ to: "/app", replace: true });
  }

  return (
    <main className="min-h-dvh bg-(--bk-tint) px-5 pt-[calc(1.5rem+env(safe-area-inset-top))] pb-[calc(1.5rem+env(safe-area-inset-bottom))] font-nunito text-(--bk-ink)">
      <div className="mx-auto flex w-full max-w-xl flex-col gap-5">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <img src={bookaahLogo} alt="Bookaah" className="h-9 w-40 object-contain object-left" />
          <button
            type="button"
            className="text-[15px] font-bold text-(--bk-muted)"
            onClick={() => void signOut()}
          >
            Sign out
          </button>
        </div>
        <div className="flex flex-col gap-2">
          <span className="text-[15px] font-extrabold text-(--bk-pink-deep)">
            Step {shownNo} of {shownOf}
          </span>
          <div
            role="progressbar"
            aria-valuemin={1}
            aria-valuemax={shownOf}
            aria-valuenow={shownNo}
            aria-label="Setup progress"
            className="h-3 overflow-hidden rounded-full bg-(--bk-pink-soft)"
          >
            <div
              className="h-full rounded-full bg-(--bk-pink) transition-all"
              style={{ width: `${(shownNo / shownOf) * 100}%` }}
            />
          </div>
        </div>
        <div className="flex flex-col gap-5 rounded-3xl border border-(--bk-border) bg-(--bk-white) p-5">
          <div className="flex flex-col gap-1">
            <h1 className="text-[28px] leading-tight font-black text-(--bk-plum)">{step.title}</h1>
            <p className="text-[17px] leading-snug text-(--bk-text)">{step.blurb}</p>
          </div>

          {step.n === 1 && installPlatform() !== "installed" ? <HomeScreenNotice /> : null}
          {step.n === 1 ? (
            <BaseSection key="1" profile={profile} onDone={next} cta="Save and continue" />
          ) : null}
          {step.n === 2 ? (
            <NamesSection key="2" profile={profile} onDone={next} cta="Save and continue" />
          ) : null}
          {step.n === 3 ? (
            <ToneSection key="3" profile={profile} onDone={next} cta="Save and continue" />
          ) : null}
          {step.n === 4 ? (
            <>
              <ServicesEditor />
              <Btn onClick={next}>Continue</Btn>
            </>
          ) : null}
          {step.n === 5 ? (
            <HoursSection key="5" profile={profile} onDone={next} cta="Save and continue" />
          ) : null}
          {step.n === 8 ? (
            <>
              <Link
                to="/guarantee-terms"
                target="_blank"
                className="flex items-center gap-3 rounded-2xl border-2 border-(--bk-pink) bg-(--bk-pink-soft) p-3"
              >
                <GuaranteeSeal variant="badge" size={56} />
                <span className="flex flex-col gap-0.5">
                  <span className="text-[18px] font-black text-(--bk-plum)">
                    $1,000 first-week guarantee
                  </span>
                  <span className="text-[15px] leading-snug font-bold text-(--bk-text)">
                    {GUARANTEE_LINE} <span className="underline">Conditions apply.</span>
                  </span>
                </span>
              </Link>
              <div className="flex flex-col gap-2 rounded-2xl bg-(--bk-tint) p-4 text-[16px] leading-snug text-(--bk-text)">
                <p className="text-[22px] font-black text-(--bk-plum)">
                  {PAYMENT_TRIAL ? "" : `${PER_MESSAGE} a message. `}Today {dollars(SIGNUP_CENTS)}{" "}
                  gets you {SIGNUP_CREDITS.toLocaleString("en-AU")} messages
                </p>
                <p>
                  Plus a free dedicated Australian number, full AI features and your own personal
                  assistant.
                </p>
                <p>
                  Your messages last 7 days or until they’re used, whichever comes first. Top up any
                  time: {dollars(TOPUP_CENTS)} for another {count(PACK_CREDITS)} and a fresh 7 days.
                </p>
                <p className="text-[14px] text-(--bk-muted)">
                  Unused messages expire. Reminders for booked clients still send at zero and come
                  off your next top-up. Prices in AUD, including GST.
                </p>
              </div>
              {payNow ? (
                <p className="rounded-2xl border border-(--bk-border-strong) p-4 text-[16px] leading-snug font-bold text-(--bk-plum)">
                  You pay on Stripe’s secure page. Your card is saved for top-ups, and is only
                  charged again if you tap Top up or switch on auto top-up.
                  {billing?.test ? " Test payments: no real money is taken." : ""}
                </p>
              ) : (
                <p className="rounded-2xl border border-(--bk-border-strong) p-4 text-[16px] leading-snug font-bold text-(--bk-plum)">
                  Payments aren’t switched on yet, so there’s nothing to pay today. When you finish,
                  we set up your number and add your first messages.
                </p>
              )}
              {installPlatform() !== "installed" ? (
                <div className="flex flex-col gap-1 rounded-2xl border-2 border-(--bk-pink) p-4 text-[16px] leading-snug text-(--bk-text)">
                  <p className="font-extrabold text-(--bk-plum)">
                    Next: put Bookaah on your Home Screen
                  </p>
                  <p>
                    Notifications only work when Bookaah is opened from your Home Screen. We’ll show
                    you how, step by step, as soon as you finish.
                  </p>
                </div>
              ) : null}
              <Btn disabled={busy} onClick={() => void finish()}>
                {payNow
                  ? busy
                    ? "Opening payment…"
                    : "Get my number"
                  : busy
                    ? "Getting your number…"
                    : "Finish and get my number"}
              </Btn>
              {payNow ? (
                <Btn variant="outline" disabled={busy} onClick={() => void finishLater()}>
                  Finish now, pay later
                </Btn>
              ) : null}
            </>
          ) : null}

          <div className="grid grid-cols-2 gap-2">
            {index > 0 ? (
              <Btn variant="outline" size="md" onClick={() => go(STEPS[index - 1]?.n ?? step.n)}>
                Back
              </Btn>
            ) : (
              <span />
            )}
            {index > 0 && step.n !== 8 && step.n !== 4 ? (
              <Btn variant="outline" size="md" onClick={next}>
                Skip for now
              </Btn>
            ) : null}
          </div>
        </div>
      </div>
    </main>
  );
}

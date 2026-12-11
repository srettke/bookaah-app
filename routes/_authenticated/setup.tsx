import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";

import bookaahLogo from "@/assets/bookaah-logo.png";
import {
  HoursSection,
  LinkSection,
  NamesSection,
  SafetySection,
  ToneSection,
} from "@/components/app/sections";
import { ServicesEditor } from "@/components/app/services-editor";
import { Btn } from "@/components/app/ui";
import { supabase } from "@/integrations/supabase/client";
import { useActivateNumber, useProfile, useSave } from "@/hooks/use-app-data";
import { useSignOut } from "@/hooks/use-sign-out";

export const Route = createFileRoute("/_authenticated/setup")({
  head: () => ({ meta: [{ title: "Set up — Bookaah" }] }),
  component: Setup,
});

const STEPS = [
  { n: 2, title: "Your names", blurb: "What should your AI call itself when it texts?" },
  { n: 3, title: "Tone of voice", blurb: "So your AI texts like you." },
  {
    n: 4,
    title: "Services",
    blurb: "Build what you offer: what’s included, extras, lengths and prices.",
  },
  { n: 5, title: "Working hours", blurb: "When you take bookings. Change it any time." },
  { n: 6, title: "Safety", blurb: "Who should we text if you don’t check in on an outcall?" },
  { n: 7, title: "Personal link", blurb: "Where to send clients who want more info." },
  { n: 8, title: "Pay and get your number", blurb: "Last step." },
] as const;

function Setup() {
  const { data: profile } = useProfile();
  const save = useSave();
  const navigate = useNavigate();
  const signOut = useSignOut();
  const activateNumber = useActivateNumber();
  const [busy, setBusy] = useState(false);

  if (!profile) return <main className="p-6 font-nunito text-(--bk-muted)">Loading…</main>;

  const stepNo = Math.min(Math.max(profile.setup_step, 2), 8);
  const step = STEPS.find((s) => s.n === stepNo) ?? STEPS[0];
  const go = (n: number) =>
    void save(supabase.from("profiles").update({ setup_step: n }).eq("id", profile.id), [
      "profile",
    ]);
  const next = () => go(stepNo + 1);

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
    if (ok) await activateNumber();
    setBusy(false);
    if (ok) void navigate({ to: "/app", replace: true });
  }

  return (
    <main className="min-h-dvh bg-(--bk-tint) px-5 py-6 font-nunito text-(--bk-ink)">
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
            Step {stepNo} of 8
          </span>
          <div
            role="progressbar"
            aria-valuemin={1}
            aria-valuemax={8}
            aria-valuenow={stepNo}
            aria-label="Setup progress"
            className="h-3 overflow-hidden rounded-full bg-(--bk-pink-soft)"
          >
            <div
              className="h-full rounded-full bg-(--bk-pink) transition-all"
              style={{ width: `${(stepNo / 8) * 100}%` }}
            />
          </div>
        </div>
        <div className="flex flex-col gap-5 rounded-3xl border border-(--bk-border) bg-(--bk-white) p-5">
          <div className="flex flex-col gap-1">
            <h1 className="text-[28px] leading-tight font-black text-(--bk-plum)">{step.title}</h1>
            <p className="text-[17px] leading-snug text-(--bk-text)">{step.blurb}</p>
          </div>

          {stepNo === 2 ? (
            <NamesSection key="2" profile={profile} onDone={next} cta="Save and continue" />
          ) : null}
          {stepNo === 3 ? (
            <ToneSection key="3" profile={profile} onDone={next} cta="Save and continue" />
          ) : null}
          {stepNo === 4 ? (
            <>
              <ServicesEditor />
              <Btn onClick={next}>Continue</Btn>
            </>
          ) : null}
          {stepNo === 5 ? (
            <HoursSection key="5" profile={profile} onDone={next} cta="Save and continue" />
          ) : null}
          {stepNo === 6 ? (
            <SafetySection key="6" profile={profile} onDone={next} cta="Save and continue" />
          ) : null}
          {stepNo === 7 ? (
            <LinkSection key="7" profile={profile} onDone={next} cta="Save and continue" />
          ) : null}
          {stepNo === 8 ? (
            <>
              <div className="flex flex-col gap-2 rounded-2xl bg-(--bk-tint) p-4 text-[16px] leading-snug text-(--bk-text)">
                <p className="text-[22px] font-black text-(--bk-plum)">$200 today</p>
                <p>
                  $100 one-off to set up your Australian mobile number, plus $100 for your first
                  week.
                </p>
                <p>
                  A week is 1,000 credits or 7 days, whichever ends first. Unused credits expire
                  after 7 days.
                </p>
                <p>
                  If credits run out, reminders for bookings already in your calendar still send and
                  are taken from your next top-up.
                </p>
                <p className="text-[14px] text-(--bk-muted)">Prices in AUD, including GST.</p>
              </div>
              <p className="rounded-2xl border border-(--bk-border-strong) p-4 text-[16px] leading-snug font-bold text-(--bk-plum)">
                Payments aren’t switched on yet, so there’s nothing to pay today. When you finish,
                we set up your number and add your first 1,000 credits.
              </p>
              <Btn disabled={busy} onClick={() => void finish()}>
                {busy ? "Getting your number…" : "Finish and get my number"}
              </Btn>
            </>
          ) : null}

          <div className="grid grid-cols-2 gap-2">
            {stepNo > 2 ? (
              <Btn variant="outline" size="md" onClick={() => go(stepNo - 1)}>
                Back
              </Btn>
            ) : (
              <span />
            )}
            {stepNo > 2 && stepNo < 8 && stepNo !== 4 ? (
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

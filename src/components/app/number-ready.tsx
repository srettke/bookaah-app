import { useState } from "react";
import { toast } from "sonner";

import { BottomSheet, Btn } from "@/components/app/ui";
import { supabase } from "@/integrations/supabase/client";
import { useSave, type Profile } from "@/hooks/use-app-data";
import { TEST_BOOKING_TEXT } from "@/lib/owner-assistant";
import { formatPhone } from "@/lib/phone";

const key = (number: string) => `bk-number-shown-${number}`;

/** Whether the "your number is ready" pop-up has been shown on this phone for this number. */
export function numberReadyShown(number: string): boolean {
  try {
    return localStorage.getItem(key(number)) !== null;
  } catch {
    return true;
  }
}

function markShown(number: string) {
  try {
    localStorage.setItem(key(number), new Date().toISOString());
  } catch {
    // Private browsing: it may show again next time, which is harmless.
  }
}

/** A link that opens her Messages app with the text ready to send (iPhones use "&", others "?"). */
export function smsLink(to: string, body: string, userAgent: string): string {
  const join = /iPhone|iPad|iPod|Macintosh/.test(userAgent) ? "&" : "?";
  return `sms:${to}${join}body=${encodeURIComponent(body)}`;
}

/**
 * The first time she opens Bookaah with her number (owner's request, 12 Dec 2026): what it is,
 * to put it on her ads and why to switch her assistant on while she's not working; then a
 * "have a go" step that has her text her assistant a test booking from her own phone.
 */
export function NumberReady({
  number,
  profile,
  onClose,
}: {
  number: string;
  profile: Profile;
  onClose: () => void;
}) {
  const save = useSave();
  const [open, setOpen] = useState(true);
  const [step, setStep] = useState<"number" | "try">("number");
  const close = () => {
    markShown(number);
    setOpen(false);
    onClose();
  };
  const name = profile.assistant_name.trim() || "your AI assistant";

  if (step === "try") {
    return (
      <BottomSheet
        open={open}
        onOpenChange={(o) => !o && close()}
        title="Go on, have a go"
        description="See your assistant work in under a minute."
      >
        <p className="text-[17px] leading-snug text-(--bk-text)">
          From your own mobile
          {profile.primary_mobile ? ` (${formatPhone(profile.primary_mobile)})` : ""}, text your
          Bookaah number <strong className="text-(--bk-plum)">{formatPhone(number)}</strong>:
        </p>
        <p className="rounded-2xl bg-(--bk-lilac) p-4 text-[18px] leading-snug font-extrabold text-(--bk-plum)">
          “{TEST_BOOKING_TEXT}”
        </p>
        <a
          href={smsLink(number, TEST_BOOKING_TEXT, navigator.userAgent)}
          onClick={close}
          className="flex h-14 items-center justify-center rounded-2xl bg-(--bk-pink) text-[18px] font-extrabold text-(--bk-white)"
        >
          Text it now
        </a>
        <p className="text-[15px] leading-snug text-(--bk-muted)">
          Don’t worry, it’s just to show you how Bookaah works. Your assistant puts a 1-hour test
          booking in your Calendar and texts you back. No client is texted, and it’s taken out
          automatically an hour later.
        </p>
        <Btn variant="outline" onClick={close}>
          Maybe later
        </Btn>
      </BottomSheet>
    );
  }

  return (
    <BottomSheet
      open={open}
      onOpenChange={(o) => !o && close()}
      title="Your number is ready"
      description="Add it to your ads and watch Bookaah in action."
    >
      <p className="rounded-2xl bg-(--bk-pink-soft) p-4 text-center text-[32px] font-black tracking-wide text-(--bk-plum)">
        {formatPhone(number)}
      </p>
      <Btn
        variant="outline"
        onClick={() =>
          void navigator.clipboard
            ?.writeText(formatPhone(number))
            .then(() => toast.success("Number copied"))
            .catch(() => undefined)
        }
      >
        Copy my number
      </Btn>
      <p className="text-[17px] leading-snug text-(--bk-text)">
        Put it on your ads and profiles in place of your old number, and watch Bookaah in action.
      </p>
      <p className="text-[17px] leading-snug text-(--bk-text)">
        We recommend having {name} turned on whenever you’re not working, so it works for you behind
        the scenes, 24/7.
      </p>
      {profile.ai_on ? (
        <Btn onClick={() => setStep("try")}>Got it</Btn>
      ) : (
        <>
          <Btn
            onClick={() =>
              void save(
                supabase.from("profiles").update({ ai_on: true }).eq("id", profile.id),
                ["profile"],
                "Your assistant is on",
              ).then(() => setStep("try"))
            }
          >
            Turn my assistant on
          </Btn>
          <Btn variant="outline" onClick={() => setStep("try")}>
            Not yet
          </Btn>
        </>
      )}
    </BottomSheet>
  );
}

import { useState } from "react";
import { toast } from "sonner";

import { BottomSheet, Btn } from "@/components/app/ui";
import { supabase } from "@/integrations/supabase/client";
import { useSave, type Profile } from "@/hooks/use-app-data";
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

/**
 * The first time she opens Bookaah with her number (owner's request, 12 Dec 2026): what it is,
 * to put it on her ads, and why to switch her assistant on while she's not working.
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
  const close = () => {
    markShown(number);
    setOpen(false);
    onClose();
  };
  const name = profile.assistant_name.trim() || "your AI assistant";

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
        We recommend having {name} on whenever you’re not working, so it works for you behind the
        scenes, 24/7.
      </p>
      {profile.ai_on ? (
        <Btn onClick={close}>Got it</Btn>
      ) : (
        <>
          <Btn
            onClick={() =>
              void save(
                supabase.from("profiles").update({ ai_on: true }).eq("id", profile.id),
                ["profile"],
                "Your assistant is on",
              ).then(close)
            }
          >
            Turn my assistant on
          </Btn>
          <Btn variant="outline" onClick={close}>
            Not yet
          </Btn>
        </>
      )}
    </BottomSheet>
  );
}

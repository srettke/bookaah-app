import * as DialogPrimitive from "@radix-ui/react-dialog";
import { CalendarCheck } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Btn } from "@/components/app/ui";
import { cn } from "@/lib/utils";
import { RULE_STEP, TOUR_STEPS, type TourTab } from "@/lib/tour";

/**
 * A short look around the app, one card at a time, sitting just above the tab bar so the screen
 * it explains shows behind it. Skipping still shows the calendar rule first, because a booking
 * missing from the calendar can be double-booked.
 */
export function WelcomeTour({
  name,
  onTab,
  onFinish,
}: {
  name: string;
  /** Called as each step opens, with the tab it explains. */
  onTab: (tab: TourTab | null) => void;
  onFinish: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [skipping, setSkipping] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const step = TOUR_STEPS[index]!;
  const last = index === TOUR_STEPS.length - 1;
  const endsHere = last || (skipping && index === RULE_STEP);
  const title = index === 0 && name.trim() ? `${step.title}, ${name.trim()}` : step.title;

  // Each new card is announced and read from its title.
  useEffect(() => {
    heading.current?.focus();
  }, [index]);

  function go(i: number) {
    setIndex(i);
    onTab(TOUR_STEPS[i]!.tab);
  }

  function next() {
    if (endsHere) onFinish();
    else go(index + 1);
  }

  function skip() {
    if (index < RULE_STEP) {
      setSkipping(true);
      go(RULE_STEP);
    } else onFinish();
  }

  return (
    <DialogPrimitive.Root open>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-(--bk-ink)/45" />
        <DialogPrimitive.Content
          className="fixed inset-x-0 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-50 mx-auto w-full max-w-xl px-4 font-nunito outline-none"
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            heading.current?.focus();
          }}
          onEscapeKeyDown={(e) => {
            e.preventDefault();
            skip();
          }}
          onPointerDownOutside={(e) => e.preventDefault()}
          onInteractOutside={(e) => e.preventDefault()}
        >
          <div className="flex max-h-[calc(100dvh-6.5rem-env(safe-area-inset-bottom))] flex-col gap-3 overflow-y-auto rounded-3xl bg-(--bk-white) p-5 shadow-2xl">
            <div className="flex min-h-9 items-center justify-between gap-3">
              <p className="sr-only">
                Step {index + 1} of {TOUR_STEPS.length}
              </p>
              <div className="flex items-center gap-1.5" aria-hidden="true">
                {TOUR_STEPS.map((s, i) => (
                  <span
                    key={s.title}
                    className={cn(
                      "h-2 rounded-full transition-all",
                      i === index ? "w-6 bg-(--bk-pink)" : "w-2 bg-(--bk-border-strong)",
                    )}
                  />
                ))}
              </div>
              {endsHere ? null : (
                <button
                  type="button"
                  onClick={skip}
                  className="h-9 rounded-full px-3 text-[15px] font-extrabold text-(--bk-muted)"
                >
                  Skip
                </button>
              )}
            </div>
            <DialogPrimitive.Title
              ref={heading}
              tabIndex={-1}
              className="text-[24px] leading-tight font-black text-(--bk-plum) outline-none"
            >
              {title}
            </DialogPrimitive.Title>
            <DialogPrimitive.Description className="text-[17px] leading-snug text-(--bk-text)">
              {step.body}
            </DialogPrimitive.Description>
            {step.rule ? (
              <div className="flex gap-3 rounded-2xl bg-(--bk-plum) p-4">
                <CalendarCheck
                  className="mt-0.5 size-6 shrink-0 text-(--bk-pink-bright)"
                  aria-hidden="true"
                />
                <div className="flex flex-col gap-1">
                  <p className="text-[17px] leading-snug font-black text-(--bk-white)">
                    {step.rule.title}
                  </p>
                  <p className="text-[15px] leading-snug text-(--bk-on-plum)">{step.rule.body}</p>
                </div>
              </div>
            ) : null}
            {last ? (
              <p className="text-[14px] text-(--bk-muted)">
                You can see this again any time in Settings.
              </p>
            ) : null}
            <div className="flex gap-2 pt-1">
              {index > 0 && !(skipping && index === RULE_STEP) ? (
                <Btn variant="outline" size="md" onClick={() => go(index - 1)}>
                  Back
                </Btn>
              ) : null}
              <Btn size="md" className="h-auto min-h-11 flex-1 py-2 leading-tight" onClick={next}>
                {step.next ?? "Next"}
              </Btn>
            </div>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

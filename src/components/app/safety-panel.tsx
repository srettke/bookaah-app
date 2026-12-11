import { ALERT_TEXTS_ON } from "@/lib/sending";
import { useEffect, useRef } from "react";

import { supabase } from "@/integrations/supabase/client";
import {
  useSave,
  type Account,
  type Booking,
  type Client,
  type Profile,
} from "@/hooks/use-app-data";
import { SAFE_WINDOW_MIN, safetyState } from "@/lib/booking-rules";
import { rangeLabel, timeLabel } from "@/lib/format";
import { safetyAlertText } from "@/lib/texts";
import { Btn } from "./ui";

const callCls =
  "flex h-12 items-center justify-center rounded-xl border border-(--bk-border-strong) bg-(--bk-white) px-4 text-[16px] font-extrabold text-(--bk-plum)";

/**
 * I'm Safe and the panic button, shown on Home for every outcall that is on right now, only for
 * people who have switched I'm Safe on in Settings.
 */
export function SafetyPanel({
  bookings,
  clients,
  profile,
  account,
  now,
}: {
  bookings: Booking[];
  clients: Client[] | undefined;
  profile: Profile | undefined;
  account: Account | null | undefined;
  now: Date;
}) {
  const save = useSave();
  const logged = useRef(new Set<string>());
  const active = bookings.filter((b) => safetyState(b, now) !== "none");
  const checkIn = profile?.im_safe_on === true;
  const missed = checkIn
    ? active
        .filter((b) => safetyState(b, now) === "overdue")
        .map((b) => b.id)
        .join(",")
    : "";

  useEffect(() => {
    for (const id of missed ? missed.split(",") : []) {
      if (logged.current.has(id)) continue;
      logged.current.add(id);
      void save(
        supabase
          .from("bookings")
          .update({ alert_at: new Date().toISOString(), alert_reason: "missed" })
          .eq("id", id)
          .is("alert_at", null),
        ["bookings"],
      );
    }
  }, [missed, save]);

  if (active.length === 0 || !profile || !checkIn) return null;
  const contact = profile.emergency_name.trim() || "your emergency contact";
  const texting =
    ALERT_TEXTS_ON && Boolean(account?.bookaah_number) && Boolean(profile.emergency_mobile);

  return (
    <>
      {active.map((b) => {
        const state = safetyState(b, now);
        const client = clients?.find((c) => c.id === b.client_id);
        const minsLeft = Math.max(
          0,
          Math.ceil(
            (new Date(b.starts_at).getTime() + SAFE_WINDOW_MIN * 60_000 - now.getTime()) / 60_000,
          ),
        );
        const safeSince = b.safe_at && b.alert_at && b.safe_at > b.alert_at ? b.safe_at : null;
        const set = (patch: Partial<Booking>, done: string) =>
          void save(supabase.from("bookings").update(patch).eq("id", b.id), ["bookings"], done);
        return (
          <section
            key={b.id}
            aria-label="Outcall safety"
            className="flex flex-col gap-3 rounded-3xl border-2 border-(--bk-red-border) bg-(--bk-white) p-4"
          >
            <div className="flex flex-col">
              <span className="text-[20px] font-black text-(--bk-plum)">
                Outcall now · {rangeLabel(new Date(b.starts_at), new Date(b.ends_at))}
              </span>
              {b.address ? <span className="text-[15px] text-(--bk-text)">{b.address}</span> : null}
            </div>

            {state === "alerted" ? (
              <p className="rounded-2xl bg-(--bk-red-soft) px-4 py-3 text-[16px] leading-snug font-bold text-(--bk-red-deep)">
                {b.alert_reason === "panic" ? "Panic button pressed" : "Check-in missed"} at{" "}
                {timeLabel(new Date(b.alert_at ?? now))}.{" "}
                {texting
                  ? `${contact} has been texted.`
                  : `No text has gone to ${contact}: alert texts aren’t switched on yet. Call them now.`}
              </p>
            ) : null}
            {state === "safe" || safeSince ? (
              <p className="text-[16px] font-bold text-(--bk-green-deep)">
                You checked in as safe at {timeLabel(new Date(safeSince ?? b.safe_at ?? now))}.
              </p>
            ) : null}
            {state === "due" && checkIn ? (
              <p className="text-[16px] leading-snug text-(--bk-text)">
                Tap I’m Safe once you’re settled. {minsLeft} min left before {contact} is alerted.
              </p>
            ) : null}

            {(checkIn && (state === "due" || state === "overdue")) ||
            (state === "alerted" && !safeSince) ? (
              <Btn
                className="bg-(--bk-green)"
                onClick={() => set({ safe_at: new Date().toISOString() }, "Checked in as safe")}
              >
                I’m Safe
              </Btn>
            ) : null}
            {state !== "alerted" ? (
              <Btn
                className="bg-(--bk-red)"
                onClick={() =>
                  set({ alert_at: new Date().toISOString(), alert_reason: "panic" }, "Alert raised")
                }
              >
                Panic button
              </Btn>
            ) : null}

            <div className="grid grid-cols-2 gap-2">
              <a href="tel:000" className={callCls}>
                Call 000
              </a>
              {profile.emergency_mobile ? (
                <a href={`tel:${profile.emergency_mobile}`} className={callCls}>
                  Call {profile.emergency_name.trim() || "contact"}
                </a>
              ) : (
                <span className="flex items-center text-[14px] leading-snug text-(--bk-muted)">
                  Add an emergency contact in Settings.
                </span>
              )}
            </div>

            {state === "alerted" ? (
              <p className="text-[14px] leading-snug text-(--bk-muted)">
                The alert reads: “
                {safetyAlertText({
                  name: profile.working_name,
                  reason: b.alert_reason === "panic" ? "panic" : "missed",
                  starts_at: b.starts_at,
                  ends_at: b.ends_at,
                  address: b.address,
                  clientPhone: client?.phone ?? "",
                })}
                ”
              </p>
            ) : !texting ? (
              <p className="text-[14px] leading-snug font-bold text-(--bk-red-deep)">
                Alert texts aren’t switched on yet, so the panic button and a missed check-in do not
                text anyone. Use the call buttons.
              </p>
            ) : null}
            <p className="text-[14px] leading-snug text-(--bk-muted)">
              This does not replace calling 000.
            </p>
          </section>
        );
      })}
    </>
  );
}

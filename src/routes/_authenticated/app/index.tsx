import { count, dollars, ISSUE_NUMBERS, SIGNUP_CENTS, SIGNUP_CREDITS } from "@/lib/payments";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";

import { BookingCard } from "@/components/app/booking-card";
import { HomeScreenReminder, NotificationsNudge } from "@/components/app/install-guide";
import { BookingSheet } from "@/components/app/booking-sheet";
import { SafetyPanel } from "@/components/app/safety-panel";
import {
  BottomSheet,
  Btn,
  Field,
  inputCls,
  PageTitle,
  Panel,
  ToggleRow,
} from "@/components/app/ui";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import {
  asJson,
  colourOf,
  useAccount,
  useBookings,
  useClients,
  useNetworkColours,
  useProfile,
  useSave,
  useActivateNumber,
  useBilling,
  useStartCheckout,
  type Profile,
} from "@/hooks/use-app-data";
import { useInstallGuide } from "@/hooks/use-install";
import { useNow } from "@/hooks/use-now";
import {
  assistantOn,
  localInputValue,
  nextSwitch,
  offChoices,
  switchTimeLabel,
} from "@/lib/assistant";
import { notificationsPaused, withNotifications } from "@/lib/app-types";
import { bookingNeeds } from "@/lib/booking-rules";
import { creditWarning } from "@/lib/credits";
import { dayKey } from "@/lib/format";
import { installPlatform } from "@/lib/install";
import { formatPhone } from "@/lib/phone";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/app/")({
  head: () => ({ meta: [{ title: "Home — Bookaah" }] }),
  component: HomeScreen,
});

/**
 * The assistant's switch (Home, Dec 2026): on or off, off for a while or until a set time, or on
 * until a set time. Switching never touches bookings or messages the person handled themselves.
 */
function AssistantPanel({ profile, now }: { profile: Profile | undefined; now: Date }) {
  const save = useSave();
  const [choosingOff, setChoosingOff] = useState(false);
  const [pickingTime, setPickingTime] = useState<"off-until" | "off-at" | null>(null);
  const [picked, setPicked] = useState("");
  if (!profile) return null;
  const on = assistantOn(profile, now);
  const next = nextSwitch(profile, now);

  const set = async (patch: { ai_on: boolean; ai_switch_at: string | null }, done?: string) => {
    const ok = await save(
      supabase.from("profiles").update(patch).eq("id", profile.id),
      ["profile"],
      done,
    );
    if (ok) {
      setChoosingOff(false);
      setPickingTime(null);
    }
  };
  const turnOn = () => void set({ ai_on: true, ai_switch_at: null }, "Your assistant is on");
  const turnOff = (until: Date | null) =>
    void set({ ai_on: false, ai_switch_at: until?.toISOString() ?? null }, "Your assistant is off");
  const startPicking = (kind: "off-until" | "off-at") => {
    setPicked(localInputValue(new Date(now.getTime() + 60 * 60_000)));
    setPickingTime(kind);
  };
  const usePicked = () => {
    const at = new Date(picked);
    if (Number.isNaN(at.getTime()) || at.getTime() <= Date.now()) {
      return void toast.error("Pick a time later than now.");
    }
    if (pickingTime === "off-until") turnOff(at);
    else void set({ ai_on: true, ai_switch_at: at.toISOString() }, "Saved");
  };

  return (
    <Panel className="flex flex-col gap-3">
      <span className="flex flex-col gap-1">
        <span className="text-[20px] font-black text-(--bk-plum)">
          Your AI assistant: on or off?
        </span>
        <span className="text-[14px] leading-snug text-(--bk-muted)">
          Most people switch it on when they’re not working. It books clients in for later, so your
          diary fills up without you lifting a finger.
        </span>
      </span>
      <div
        role="radiogroup"
        aria-label="Your assistant"
        className="grid grid-cols-2 gap-1.5 rounded-2xl bg-(--bk-lilac) p-1.5"
      >
        <button
          type="button"
          role="radio"
          aria-checked={on}
          onClick={() => !on && turnOn()}
          className={cn(
            "h-16 rounded-xl text-[20px] font-black",
            on ? "bg-(--bk-green) text-(--bk-white)" : "text-(--bk-plum)",
          )}
        >
          On
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={!on}
          onClick={() => on && setChoosingOff(true)}
          className={cn(
            "h-16 rounded-xl text-[20px] font-black",
            !on ? "bg-(--bk-plum) text-(--bk-white)" : "text-(--bk-plum)",
          )}
        >
          Off
        </button>
      </div>
      <p className="text-[15px] leading-snug text-(--bk-text)">
        {on
          ? "Replying to clients and booking your free times, in your words."
          : "Off for clients. Their texts come to you as notifications and you reply yourself. She still answers you whenever you text her."}
        {next ? (
          <strong className="font-extrabold text-(--bk-plum)">
            {" "}
            {on ? "Turns off" : "Back on"} at {switchTimeLabel(next, now)}.
          </strong>
        ) : null}
      </p>
      <div className="flex flex-wrap gap-2">
        {on && !next ? (
          <Btn size="sm" variant="outline" onClick={() => startPicking("off-at")}>
            Turn off at a set time
          </Btn>
        ) : null}
        {next ? (
          <Btn
            size="sm"
            variant="outline"
            onClick={() => void set({ ai_on: on, ai_switch_at: null }, "Saved")}
          >
            {on ? "Don’t turn off" : "Stay off until I turn it on"}
          </Btn>
        ) : null}
      </div>
      <NotificationsSwitch profile={profile} assistantOn={on} />
      <p className="text-[13px] leading-snug text-(--bk-muted)">
        Turning your assistant on or off never changes bookings or messages you’ve handled yourself.
      </p>

      <BottomSheet
        open={choosingOff}
        onOpenChange={setChoosingOff}
        title="Turn your assistant off"
        description="It comes back on by itself, unless you choose otherwise."
      >
        {offChoices(now).map((c) => (
          <Btn key={c.label} variant="outline" onClick={() => turnOff(c.until)}>
            {c.label}
          </Btn>
        ))}
        <Btn variant="soft" onClick={() => startPicking("off-until")}>
          Until a time I pick
        </Btn>
      </BottomSheet>

      <BottomSheet
        open={pickingTime !== null}
        onOpenChange={(o) => !o && setPickingTime(null)}
        title={pickingTime === "off-until" ? "Off until" : "Turn off at"}
      >
        <Field label={pickingTime === "off-until" ? "Back on at" : "Turn off at"}>
          <input
            className={inputCls}
            type="datetime-local"
            value={picked}
            onChange={(e) => setPicked(e.target.value)}
          />
        </Field>
        <Btn onClick={usePicked}>Save</Btn>
      </BottomSheet>
    </Panel>
  );
}

/**
 * Notifications on or off for every phone (owner's request, 12 Dec 2026), beside the assistant's
 * switch so she can turn both off when she stops working. Off means no pushes and no number on
 * the app icon; bookings the assistant makes are still texted to her mobile.
 */
export function NotificationsSwitch({
  profile,
  assistantOn,
}: {
  profile: Profile;
  assistantOn: boolean;
}) {
  const save = useSave();
  const paused = notificationsPaused(profile.notifications);
  const set = (on: boolean) =>
    void save(
      supabase
        .from("profiles")
        .update({
          notifications: asJson(withNotifications(profile.notifications, { paused: !on })),
        })
        .eq("id", profile.id),
      ["profile"],
      on ? "Notifications on" : "Notifications off",
    );
  return (
    <div className="rounded-2xl border border-(--bk-hairline) px-3">
      <ToggleRow
        label="Notifications"
        hint={
          paused
            ? "Off: no notifications and no number on the Bookaah icon. Bookings your assistant makes still come to your mobile as a text."
            : assistantOn
              ? "Not working? Turn these off too. Bookings your assistant makes still come to your mobile as a text."
              : "New client texts and alerts pop up on your phone, with a number on the Bookaah icon."
        }
      >
        <Switch aria-label="Notifications" checked={!paused} onCheckedChange={(v) => set(v)} />
      </ToggleRow>
    </div>
  );
}

function HomeScreen() {
  const { data: profile } = useProfile();
  const { data: account } = useAccount();
  const { data: bookings } = useBookings();
  const { data: clients } = useClients();
  const { data: colours } = useNetworkColours();
  const save = useSave();
  const [adding, setAdding] = useState(false);
  const [gettingNumber, setGettingNumber] = useState(false);
  const activateNumber = useActivateNumber();
  const { data: billing } = useBilling();
  const startCheckout = useStartCheckout();
  const [paying, setPaying] = useState(false);
  const pay = (kind: "signup" | "topup") => {
    setPaying(true);
    void startCheckout(kind).finally(() => setPaying(false));
  };
  const mustPay = Boolean(billing?.on && !account?.bookaah_number && !account?.signup_paid_at);
  // Test prices: paid, but the number is held back (no Mobile Message charge).
  const held = Boolean(!ISSUE_NUMBERS && !account?.bookaah_number && account?.signup_paid_at);
  const now = useNow();
  const install = useInstallGuide();

  const today = dayKey(new Date());
  const live = (bookings ?? []).slice().sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const todays = live.filter(
    (b) =>
      dayKey(new Date(b.starts_at)) === today && b.status !== "cancelled" && b.status !== "pending",
  );
  const waiting = live.filter((b) => {
    const n = bookingNeeds(b, now);
    return (n.approval || n.showed || n.rating) && !todays.includes(b);
  });
  const card = (b: (typeof live)[number]) => {
    const client = clients?.find((c) => c.id === b.client_id);
    return (
      <BookingCard
        key={b.id}
        booking={b}
        client={client}
        colour={colourOf(colours, client?.phone ?? "")}
      />
    );
  };

  const daysLeft = account?.period_ends_at
    ? Math.max(0, Math.ceil((new Date(account.period_ends_at).getTime() - Date.now()) / 86400000))
    : 0;

  const warning = account?.bookaah_number ? creditWarning(account.credits, daysLeft) : null;

  return (
    <>
      <PageTitle title={profile?.working_name ? `Hi ${profile.working_name}` : "Home"} />

      {!install.done && installPlatform() !== "desktop" ? (
        <HomeScreenReminder onShow={install.open} />
      ) : null}
      {installPlatform() === "installed" ? <NotificationsNudge /> : null}

      <SafetyPanel
        bookings={live}
        clients={clients}
        profile={profile}
        account={account}
        now={now}
      />

      <AssistantPanel profile={profile} now={now} />

      <Panel className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <div className="flex min-w-0 flex-col">
          {account?.bookaah_number || held ? (
            <>
              <span className="text-[20px] font-black text-(--bk-plum)">
                {account?.credits ?? 0} credits · {daysLeft} {daysLeft === 1 ? "day" : "days"} left
              </span>
              <span className="text-[15px] text-(--bk-muted)">
                {account?.bookaah_number
                  ? `Your number: ${formatPhone(account.bookaah_number)}`
                  : "Paid. Numbers are on hold while payments are being tested."}
              </span>
            </>
          ) : (
            <>
              <span className="text-[19px] font-black text-(--bk-plum)">
                {account?.number_status === "ordering" ? "Getting your number…" : "No number yet"}
              </span>
              <span className="text-[15px] leading-snug text-(--bk-muted)">
                {account?.number_status === "ordering"
                  ? "This can take a minute. Tap Check to see if it’s ready."
                  : mustPay
                    ? `${dollars(SIGNUP_CENTS)}: ${count(SIGNUP_CREDITS)} messages and your number free.`
                    : `Your number comes with your first ${count(SIGNUP_CREDITS)} messages.`}
              </span>
            </>
          )}
        </div>
        {account?.bookaah_number || held ? (
          <Btn size="md" disabled={paying} onClick={() => pay("topup")}>
            {paying ? "Opening…" : "Top up"}
          </Btn>
        ) : mustPay ? (
          <Btn size="md" disabled={paying} onClick={() => pay("signup")}>
            {paying ? "Opening…" : `Pay ${dollars(SIGNUP_CENTS)}`}
          </Btn>
        ) : (
          <Btn
            size="md"
            disabled={gettingNumber}
            onClick={() => {
              setGettingNumber(true);
              void activateNumber().finally(() => setGettingNumber(false));
            }}
          >
            {gettingNumber
              ? "Working…"
              : account?.number_status === "ordering"
                ? "Check"
                : "Get my number"}
          </Btn>
        )}
      </Panel>

      {warning ? (
        <p className="rounded-2xl bg-(--bk-red-soft) px-4 py-3 text-[15px] leading-snug font-bold text-(--bk-red-deep)">
          {warning} Top up to keep your texts and assistant going.
        </p>
      ) : null}

      <Link
        to="/app/bulk"
        className="flex h-14 items-center justify-center rounded-2xl bg-(--bk-pink-soft) text-[18px] font-extrabold text-(--bk-pink-deep)"
      >
        Message clients
      </Link>

      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 pt-2">
        <h2 className="text-[22px] font-black text-(--bk-plum)">Today</h2>
        <Btn size="sm" variant="soft" onClick={() => setAdding(true)}>
          <Plus className="size-4" /> Add booking
        </Btn>
      </div>
      {todays.length === 0 ? (
        <Panel className="text-[16px] text-(--bk-text)">No bookings today.</Panel>
      ) : (
        todays.map(card)
      )}

      {waiting.length > 0 ? (
        <>
          <h2 className="pt-2 text-[22px] font-black text-(--bk-plum)">Waiting on you</h2>
          {waiting.map(card)}
        </>
      ) : null}

      <BookingSheet open={adding} onOpenChange={setAdding} />
    </>
  );
}

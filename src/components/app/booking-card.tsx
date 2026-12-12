import { Link } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { AddToText } from "@/components/app/add-to-text";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import {
  clientName,
  useProfile,
  useSave,
  useSendText,
  withSignature,
  type Booking,
  type Client,
} from "@/hooks/use-app-data";
import { parseTemplates } from "@/lib/app-types";
import { bookingNeeds, reminderDue } from "@/lib/booking-rules";
import { quickText, type QuickText } from "@/lib/texts";
import { bookingLine } from "@/lib/format";
import { canChangeRating, type Colour } from "@/lib/traffic-light";
import { cn } from "@/lib/utils";
import { areaCls, BottomSheet, Btn, Dot, Panel, Tag, ToggleRow } from "./ui";

const RATINGS = [
  { value: "green", label: "Green", cls: "bg-(--bk-green)" },
  { value: "orange", label: "Orange", cls: "bg-(--bk-orange)" },
  { value: "red", label: "Red", cls: "bg-(--bk-red)" },
] as const;

/** What each "Text them" button is called, and the title of the text it opens. */
const TEXT_NAMES: Record<Exclude<QuickText, "cancel">, string> = {
  confirmation: "Ask to confirm",
  reminder: "Ask to confirm",
  arrival: "Arrival details",
  late: "I’m running late",
  ready: "I’m ready",
  deposit: "Deposit request",
};

/** Texts only the provider can write. Empty until they save one in Settings. */
const OWN_TEXTS = ["arrival", "deposit"] as const;
const isOwnText = (k: QuickText): k is (typeof OWN_TEXTS)[number] =>
  (OWN_TEXTS as readonly string[]).includes(k);

export function BookingCard({
  booking: b,
  client,
  colour,
}: {
  booking: Booking;
  client: Client | undefined;
  colour: Colour;
}) {
  const save = useSave();
  const send = useSendText();
  const { data: profile } = useProfile();
  const needs = bookingNeeds(b);
  const due = reminderDue(b);
  const name = clientName(client);
  const line = bookingLine(b, name);
  // Blocked numbers are never texted. STOP only stops promotional texts, so booking texts still go.
  const textable = !!client && !client.blocked;

  // The text about to be sent, shown first so it can be checked or changed.
  const [draft, setDraft] = useState<{ kind: Exclude<QuickText, "cancel">; body: string } | null>(
    null,
  );
  const [cancelling, setCancelling] = useState(false);
  const [tellThem, setTellThem] = useState(true);
  const [cancelNote, setCancelNote] = useState("");
  const [busy, setBusy] = useState(false);
  const draftBox = useRef<HTMLTextAreaElement>(null);
  const cancelBox = useRef<HTMLTextAreaElement>(null);

  const templates = () => parseTemplates(profile?.templates);
  const set = (patch: Partial<Booking>, done?: string) =>
    save(supabase.from("bookings").update(patch).eq("id", b.id), ["bookings", "network"], done);

  function openText(kind: Exclude<QuickText, "cancel">) {
    if (!textable) return void toast.error(`You’ve blocked ${name}, so they can’t be texted.`);
    setDraft({ kind, body: quickText(kind, templates(), b.starts_at) });
  }

  async function sendDraft() {
    if (!draft) return;
    if (!draft.body.trim()) return void toast.error("Write the text first.");
    setBusy(true);
    const ok = await send(b.client_id, withSignature(profile, draft.body));
    if (ok && draft.kind === "late") await set({ running_late: true });
    if (ok && draft.kind === "deposit")
      await set({ deposit_requested_at: new Date().toISOString() });
    setBusy(false);
    if (ok) setDraft(null);
  }

  function openCancel() {
    setTellThem(textable);
    setCancelNote(quickText("cancel", templates(), b.starts_at));
    setCancelling(true);
  }

  async function cancel() {
    setBusy(true);
    const ok = await set({ status: "cancelled" }, "Booking cancelled");
    if (ok && textable && tellThem && cancelNote.trim()) {
      await send(b.client_id, withSignature(profile, cancelNote));
    }
    setBusy(false);
    if (ok) setCancelling(false);
  }

  return (
    <Panel className={cn("flex flex-col gap-3", b.status === "cancelled" && "opacity-60")}>
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-2.5">
        <span className="pt-1.5">
          <Dot colour={colour} />
        </span>
        <Link
          to="/app/messages/$clientId"
          params={{ clientId: b.client_id }}
          className="min-w-0 text-[17px] leading-snug font-extrabold text-(--bk-ink)"
        >
          {line}
        </Link>
        {b.status === "confirmed" ? <Tag tone="green">Confirmed</Tag> : null}
        {b.status === "booked" ? <Tag tone="pink">Booked</Tag> : null}
        {b.status === "pending" ? <Tag tone="grey">Needs your OK</Tag> : null}
        {b.status === "cancelled" ? <Tag tone="red">Cancelled</Tag> : null}
      </div>
      {b.kind === "outcall" && b.address ? (
        <p className="text-[15px] text-(--bk-text)">Outcall to {b.address}</p>
      ) : null}
      {b.attendance === "arrived" ? (
        <p className="text-[15px] font-bold text-(--bk-green-deep)">They came</p>
      ) : null}
      {b.attendance === "no_show" ? (
        <p className="text-[15px] font-bold text-(--bk-red-deep)">No-show: they didn’t come</p>
      ) : null}
      {b.running_late && needs.upcoming ? (
        <p className="text-[15px] font-bold text-(--bk-orange-deep)">
          You told them you’re running late
        </p>
      ) : null}

      {needs.approval ? (
        <div className="flex flex-col gap-2">
          {colour === "red" || colour === "orange" ? (
            <p className="text-[16px] leading-snug font-bold text-(--bk-plum)">
              This is {colour === "red" ? "a red" : "an orange"} client. Accept, decline, or send
              your PayID deposit request?
            </p>
          ) : null}
          {b.deposit_requested_at ? (
            <p className="text-[15px] leading-snug text-(--bk-text)">
              Deposit request sent. The booking stays on hold until you tap Deposit received.
            </p>
          ) : null}
          <div className="grid grid-cols-2 gap-2">
            <Btn size="md" onClick={() => void set({ status: "booked" }, "Booked")}>
              {b.deposit_requested_at ? "Deposit received" : "Accept"}
            </Btn>
            <Btn
              size="md"
              variant="outline"
              onClick={() => void set({ status: "cancelled" }, "Declined")}
            >
              Decline
            </Btn>
          </div>
          {b.deposit_requested_at ? null : (
            <Btn size="md" variant="soft" onClick={() => openText("deposit")}>
              Send deposit request
            </Btn>
          )}
        </div>
      ) : null}

      {needs.unconfirmed ? (
        <p className="text-[15px] leading-snug font-bold text-(--bk-orange-deep)">
          Not confirmed yet. Keep it or cancel, it’s your call.
        </p>
      ) : null}

      {needs.arriving ? (
        <Btn size="md" variant="soft" onClick={() => void set({ attendance: "arrived" })}>
          They’re here
        </Btn>
      ) : null}

      {needs.upcoming ? (
        <div className="flex flex-col gap-2 border-t border-(--bk-hairline) pt-3">
          <span className="text-[14px] font-extrabold text-(--bk-muted)">
            {due ? "Time to ask them to confirm" : "Text them"}
          </span>
          <div className="flex flex-wrap gap-2">
            {b.status === "booked" ? (
              <Btn
                size="sm"
                variant={due ? "primary" : "soft"}
                onClick={() => openText(due ?? "confirmation")}
              >
                Ask to confirm
              </Btn>
            ) : null}
            {(["arrival", "late", "ready"] as const).map((k) => (
              <Btn key={k} size="sm" variant="soft" onClick={() => openText(k)}>
                {TEXT_NAMES[k]}
              </Btn>
            ))}
          </div>
        </div>
      ) : null}

      {needs.upcoming ? (
        <div className="flex flex-wrap gap-2 border-t border-(--bk-hairline) pt-3">
          {b.status === "booked" ? (
            <Btn
              size="sm"
              variant="outline"
              onClick={() => void set({ status: "confirmed" }, "Marked as confirmed")}
            >
              They’ve confirmed
            </Btn>
          ) : null}
          <Btn size="sm" variant="danger" onClick={openCancel}>
            Cancel booking
          </Btn>
        </div>
      ) : null}

      {needs.showed ? (
        <div className="flex flex-col gap-2">
          <span className="text-[16px] font-extrabold text-(--bk-plum)">Did they come?</span>
          <div className="grid grid-cols-2 gap-2">
            <Btn size="md" variant="soft" onClick={() => void set({ attendance: "arrived" })}>
              Yes
            </Btn>
            <Btn size="md" variant="outline" onClick={() => void set({ attendance: "no_show" })}>
              No
            </Btn>
          </div>
          <span className="text-[14px] leading-snug text-(--bk-muted)">
            A no-show counts against them in their Client rating.
          </span>
        </div>
      ) : null}

      {needs.canRate ? (
        <div className="flex flex-col gap-2">
          <span className="text-[16px] font-extrabold text-(--bk-plum)">
            {b.rating ? "Your rating" : "How was it?"}
          </span>
          <div className="grid grid-cols-3 gap-2">
            {RATINGS.map((r) => (
              <button
                key={r.value}
                type="button"
                aria-pressed={b.rating === r.value}
                disabled={!canChangeRating(b.rated_at)}
                onClick={() => void set({ rating: r.value })}
                className={cn(
                  "flex h-12 items-center justify-center gap-2 rounded-xl border text-[15px] font-extrabold text-(--bk-ink) disabled:opacity-50",
                  b.rating === r.value
                    ? "border-(--bk-plum) bg-(--bk-lilac)"
                    : "border-(--bk-border-strong) bg-(--bk-white)",
                )}
              >
                <span className={cn("size-4 rounded-full", r.cls)} />
                {r.label}
              </button>
            ))}
          </div>
          {b.rating && !canChangeRating(b.rated_at) ? (
            <span className="text-[14px] text-(--bk-muted)">
              Ratings can be changed for 24 hours.
            </span>
          ) : null}
        </div>
      ) : null}

      <BottomSheet
        open={draft !== null}
        onOpenChange={(o) => !o && !busy && setDraft(null)}
        title={`Text ${name}`}
        {...(draft ? { description: TEXT_NAMES[draft.kind] } : {})}
      >
        <textarea
          ref={draftBox}
          className={areaCls}
          aria-label="Text to send"
          rows={4}
          maxLength={1600}
          value={draft?.body ?? ""}
          onChange={(e) => draft && setDraft({ ...draft, body: e.target.value })}
        />
        <AddToText
          box={draftBox}
          value={draft?.body ?? ""}
          onChange={(t) => draft && setDraft({ ...draft, body: t.slice(0, 1600) })}
        />
        {draft && isOwnText(draft.kind) && !templates()[draft.kind].trim() ? (
          <p className="text-[14px] leading-snug text-(--bk-muted)">
            Type it here this time. Save it in Settings, under Message templates, and it’ll be ready
            next time.
          </p>
        ) : null}
        {profile?.signature_on && profile.working_name.trim() ? (
          <p className="text-[14px] text-(--bk-muted)">
            Your name, {profile.working_name.trim()}, is added at the end.
          </p>
        ) : null}
        <Btn onClick={() => void sendDraft()} disabled={busy}>
          {busy ? "Sending…" : "Send text"}
        </Btn>
      </BottomSheet>

      <BottomSheet
        open={cancelling}
        onOpenChange={(o) => !o && !busy && setCancelling(false)}
        title="Cancel this booking?"
        description={`${line}. The time becomes free again, so your booking agent can book it.`}
      >
        {textable ? (
          <>
            <ToggleRow label={`Text ${name} to let them know`}>
              <Switch
                aria-label={`Text ${name} to let them know`}
                checked={tellThem}
                onCheckedChange={setTellThem}
              />
            </ToggleRow>
            {tellThem ? (
              <>
                <textarea
                  ref={cancelBox}
                  className={areaCls}
                  aria-label="Text to send"
                  rows={3}
                  maxLength={1600}
                  value={cancelNote}
                  onChange={(e) => setCancelNote(e.target.value)}
                />
                <AddToText
                  box={cancelBox}
                  value={cancelNote}
                  onChange={(t) => setCancelNote(t.slice(0, 1600))}
                />
              </>
            ) : null}
          </>
        ) : (
          <p className="text-[15px] leading-snug text-(--bk-text)">
            You’ve blocked {name}, so they won’t be told.
          </p>
        )}
        <Btn variant="danger" onClick={() => void cancel()} disabled={busy}>
          {busy ? "Cancelling…" : "Cancel booking"}
        </Btn>
        <Btn variant="outline" onClick={() => setCancelling(false)} disabled={busy}>
          Keep booking
        </Btn>
      </BottomSheet>
    </Panel>
  );
}

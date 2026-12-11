import { Link } from "@tanstack/react-router";
import { toast } from "sonner";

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
import { Btn, Dot, Panel, Tag } from "./ui";

export { bookingNeeds };

const RATINGS = [
  { value: "green", label: "Green", cls: "bg-(--bk-green)" },
  { value: "orange", label: "Orange", cls: "bg-(--bk-orange)" },
  { value: "red", label: "Red", cls: "bg-(--bk-red)" },
] as const;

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
  const text = async (kind: QuickText): Promise<boolean> => {
    const body = quickText(kind, parseTemplates(profile?.templates), b.starts_at);
    if (!body) {
      toast.error(
        kind === "deposit"
          ? "Write your deposit request first, in Settings under Message templates."
          : "Write your arrival reply first, in Settings under Message templates.",
      );
      return false;
    }
    return send(b.client_id, withSignature(profile, body));
  };
  const set = (patch: Partial<Booking>, done?: string) =>
    void save(
      supabase.from("bookings").update(patch).eq("id", b.id),
      ["bookings", "network"],
      done,
    );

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
          {bookingLine(b, clientName(client))}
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
        <p className="text-[15px] font-bold text-(--bk-green-deep)">Arrived</p>
      ) : null}
      {b.attendance === "no_show" ? (
        <p className="text-[15px] font-bold text-(--bk-red-deep)">No-show</p>
      ) : null}
      {b.running_late && needs.upcoming ? (
        <p className="text-[15px] font-bold text-(--bk-orange-deep)">Running 10 min late</p>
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
            <Btn size="md" onClick={() => set({ status: "booked" }, "Booked")}>
              {b.deposit_requested_at ? "Deposit received" : "Accept"}
            </Btn>
            <Btn
              size="md"
              variant="outline"
              onClick={() => set({ status: "cancelled" }, "Declined")}
            >
              Decline
            </Btn>
          </div>
          {b.deposit_requested_at ? null : (
            <Btn
              size="md"
              variant="soft"
              onClick={() =>
                void text("deposit").then(
                  (ok) => ok && set({ deposit_requested_at: new Date().toISOString() }),
                )
              }
            >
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

      {needs.upcoming ? (
        <div className="flex flex-wrap gap-2">
          <Btn size="sm" variant="soft" onClick={() => set({ attendance: "arrived" })}>
            Arrived
          </Btn>
          {b.status === "booked" ? (
            <Btn size="sm" variant="outline" onClick={() => set({ status: "confirmed" })}>
              Confirmed
            </Btn>
          ) : null}
          <Btn
            size="sm"
            variant="outline"
            onClick={() => {
              set({ running_late: !b.running_late });
              if (!b.running_late) void text("late");
            }}
          >
            {b.running_late ? "On time" : "Running late"}
          </Btn>
          <Btn size="sm" variant="outline" onClick={() => set({ attendance: "no_show" })}>
            No-show
          </Btn>
          <Btn
            size="sm"
            variant="danger"
            onClick={() => set({ status: "cancelled" }, "Booking cancelled")}
          >
            Cancel
          </Btn>
        </div>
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
                onClick={() => void text(due ?? "confirmation")}
              >
                Ask to confirm
              </Btn>
            ) : null}
            <Btn size="sm" variant="soft" onClick={() => void text("arrival")}>
              Arrival details
            </Btn>
            <Btn size="sm" variant="soft" onClick={() => void text("ready")}>
              Ready
            </Btn>
          </div>
        </div>
      ) : null}

      {needs.showed ? (
        <div className="flex flex-col gap-2">
          <span className="text-[16px] font-extrabold text-(--bk-plum)">Did they show?</span>
          <div className="grid grid-cols-2 gap-2">
            <Btn size="md" variant="soft" onClick={() => set({ attendance: "arrived" })}>
              Yes
            </Btn>
            <Btn size="md" variant="outline" onClick={() => set({ attendance: "no_show" })}>
              No-show
            </Btn>
          </div>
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
                onClick={() => set({ rating: r.value })}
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
    </Panel>
  );
}

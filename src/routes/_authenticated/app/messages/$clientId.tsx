import { ClientRating } from "@/components/app/client-rating";
import { canText } from "@/lib/sending";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, CalendarPlus, Pencil, Send } from "lucide-react";

import { AddToText } from "@/components/app/add-to-text";
import { BookingSheet } from "@/components/app/booking-sheet";
import { FeedbackSheet } from "@/components/app/reply-review";
import { areaCls, BottomSheet, Btn, Dot, Field, inputCls, Panel, Tag } from "@/components/app/ui";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import {
  clientName,
  colourOf,
  useAccount,
  useBookings,
  useClients,
  useMarkRead,
  useMessages,
  useNetworkColours,
  useProfile,
  useSave,
  useSendText,
} from "@/hooks/use-app-data";
import { charsPerCredit, creditsFor, hasEmoji } from "@/lib/credits";
import { dayHeading, dayKey, money, rangeLabel, timeLabel } from "@/lib/format";
import { formatPhone } from "@/lib/phone";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/app/messages/$clientId")({
  head: () => ({ meta: [{ title: "Conversation — Bookaah" }] }),
  component: Conversation,
});

function Conversation() {
  const { clientId } = Route.useParams();
  const { data: clients } = useClients();
  const { data: messages } = useMessages(clientId);
  const { data: bookings } = useBookings();
  const { data: colours } = useNetworkColours();
  const { data: account } = useAccount();
  const { data: profile } = useProfile();
  const save = useSave();
  const sendText = useSendText();
  const [text, setText] = useState("");
  const [booking, setBooking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [naming, setNaming] = useState<string | null>(null);
  const [feedbackOn, setFeedbackOn] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);

  const client = clients?.find((c) => c.id === clientId);
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages?.length]);

  // Opening a conversation, or a new text arriving while it's open, marks it read.
  const markRead = useMarkRead();
  const marked = useRef<string | null>(null);
  const lastIn = latestIncoming(messages);
  const readAt = client?.last_read_at ?? null;
  useEffect(() => {
    if (!lastIn || marked.current === lastIn) return;
    if (readAt && Date.parse(readAt) >= Date.parse(lastIn)) return;
    marked.current = lastIn;
    void markRead(clientId);
  }, [clientId, lastIn, readAt, markRead]);

  const signature = profile?.signature_on && profile.working_name ? ` ${profile.working_name}` : "";
  const full = text.trim() ? `${text.trim()}${signature}` : "";
  const credits = creditsFor(full);
  const limit = charsPerCredit(full);

  async function send() {
    if (!full || !client) return;
    setBusy(true);
    if (await sendText(client.id, full)) setText("");
    setBusy(false);
  }

  if (clients && !client) {
    return (
      <Panel className="flex flex-col gap-3 text-[16px] text-(--bk-text)">
        This conversation isn’t here any more.
        <Link to="/app/messages" className="font-extrabold text-(--bk-pink-deep)">
          Back to Messages
        </Link>
      </Panel>
    );
  }

  let lastDay = "";
  return (
    <>
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
        <Link
          to="/app/messages"
          aria-label="Back to Messages"
          className="grid size-11 place-items-center rounded-full bg-(--bk-white) text-(--bk-plum)"
        >
          <ArrowLeft className="size-5" />
        </Link>
        <span className="flex min-w-0 flex-col">
          <span className="flex min-w-0 items-center gap-2">
            <Dot colour={colourOf(colours, client?.phone ?? "")} />
            <span className="truncate text-[20px] font-black text-(--bk-plum)">
              {clientName(client)}
              {client?.location.trim() ? (
                <span className="font-bold text-(--bk-muted)"> – {client.location.trim()}</span>
              ) : null}
            </span>
            {client?.nickname ? (
              <button
                type="button"
                aria-label="Edit name"
                className="grid size-8 shrink-0 place-items-center rounded-full text-(--bk-muted)"
                onClick={() => setNaming(client.nickname)}
              >
                <Pencil className="size-4" />
              </button>
            ) : null}
          </span>
          {client?.nickname ? (
            <span className="text-[14px] text-(--bk-muted)">{formatPhone(client.phone)}</span>
          ) : client ? (
            <button
              type="button"
              className="self-start text-[14px] font-extrabold text-(--bk-pink-deep)"
              onClick={() => setNaming("")}
            >
              Add a name
            </button>
          ) : null}
        </span>
        <button
          type="button"
          aria-label="Add a booking for this number"
          onClick={() => setBooking(true)}
          className="inline-flex h-11 items-center gap-1.5 rounded-full bg-(--bk-pink-soft) px-4 text-[15px] font-extrabold text-(--bk-pink-deep)"
        >
          <CalendarPlus className="size-5" aria-hidden="true" />
          Book
        </button>
      </div>

      {client ? (
        <Panel className="py-3">
          <ClientRating clientId={client.id} phone={client.phone} />
        </Panel>
      ) : null}
      {client ? (
        <Panel className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3">
          <span className="text-[16px] font-extrabold text-(--bk-plum)">
            AI replies in this conversation
          </span>
          <Switch
            aria-label="AI replies in this conversation"
            checked={client.ai_on}
            onCheckedChange={(v) =>
              void save(
                supabase
                  .from("clients")
                  .update({ ai_on: v, ai_booking_only: false })
                  .eq("id", client.id),
                ["clients"],
              )
            }
          />
        </Panel>
      ) : null}

      {!canText(account) ? (
        <p className="rounded-2xl bg-(--bk-lilac) px-4 py-3 text-[15px] leading-snug font-bold text-(--bk-plum)">
          You don’t have a Bookaah number yet, so messages are saved here but not sent as texts.
        </p>
      ) : null}

      <div className="flex flex-col gap-2">
        {messages?.length === 0 ? (
          <p className="py-6 text-center text-[16px] text-(--bk-muted)">No messages yet.</p>
        ) : null}
        {messages?.map((m) => {
          const at = new Date(m.created_at);
          const key = dayKey(at);
          const heading = key !== lastDay;
          lastDay = key;
          const b = m.booking_id ? bookings?.find((x) => x.id === m.booking_id) : undefined;
          const mine = m.direction === "out";
          return (
            <div key={m.id} className="flex flex-col gap-2">
              {heading ? (
                <span className="self-center pt-2 text-[13px] font-extrabold text-(--bk-muted)">
                  {dayHeading(at)} {timeLabel(at)}
                </span>
              ) : null}
              {m.sender === "system" ? (
                <Link to="/app/calendar" className="self-center">
                  <span className="flex items-center gap-2 rounded-2xl border border-(--bk-border-strong) bg-(--bk-white) px-4 py-3 text-[15px] font-extrabold text-(--bk-plum)">
                    {b ? (
                      <>
                        <Tag
                          tone={
                            b.status === "confirmed"
                              ? "green"
                              : b.status === "cancelled"
                                ? "red"
                                : "pink"
                          }
                        >
                          {b.status === "confirmed"
                            ? "Confirmed"
                            : b.status === "cancelled"
                              ? "Cancelled"
                              : "Booked"}
                        </Tag>
                        {dayHeading(new Date(b.starts_at))} ·{" "}
                        {rangeLabel(new Date(b.starts_at), new Date(b.ends_at))} ·{" "}
                        {money(b.price_cents)}
                      </>
                    ) : (
                      m.body
                    )}
                  </span>
                </Link>
              ) : (
                <div
                  className={cn(
                    "flex max-w-[82%] flex-col gap-0.5",
                    mine ? "items-end self-end" : "items-start self-start",
                  )}
                >
                  <span
                    className={cn(
                      "rounded-3xl px-4 py-2.5 text-[17px] leading-snug break-words whitespace-pre-wrap",
                      mine ? "bg-(--bk-pink) text-(--bk-white)" : "bg-(--bk-white) text-(--bk-ink)",
                    )}
                  >
                    {m.body}
                  </span>
                  <span className="px-2 text-[12px] font-bold text-(--bk-muted)">
                    {timeLabel(at)}
                    {m.sender === "ai" ? " · AI" : ""}
                    {m.sender === "ai" && m.from_grok && profile ? (
                      <>
                        {" · "}
                        <button
                          type="button"
                          onClick={() => setFeedbackOn(m.id)}
                          className="font-extrabold text-(--bk-pink-deep) underline"
                        >
                          Not how I’d say it
                        </button>
                      </>
                    ) : null}
                    {mine && (m.delivery === "waiting" || m.delivery === "failed")
                      ? " · Not sent"
                      : ""}
                    {mine && m.delivery === "sending" ? " · Sending…" : ""}
                  </span>
                </div>
              )}
            </div>
          );
        })}
        <div ref={endRef} />
      </div>
      {(() => {
        const list = messages ?? [];
        const i = list.findIndex((x) => x.id === feedbackOn);
        const m = list[i];
        if (!m || !profile) return null;
        const asked = list
          .slice(0, i)
          .reverse()
          .find((x) => x.direction === "in");
        return (
          <FeedbackSheet
            open
            onOpenChange={(o) => !o && setFeedbackOn(null)}
            profile={profile}
            messageId={m.id}
            clientText={asked?.body ?? ""}
            body={m.body}
          />
        );
      })()}

      <div className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] flex flex-col gap-1.5 rounded-3xl border border-(--bk-border) bg-(--bk-white) p-2.5">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
          <textarea
            ref={box}
            className={cn(areaCls, "resize-none border-0 bg-transparent px-2")}
            rows={2}
            aria-label="Your message"
            placeholder={client?.blocked ? "This number is blocked" : "Write a message"}
            disabled={client?.blocked ?? false}
            maxLength={1500}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <button
            type="button"
            aria-label="Send"
            disabled={busy || !full}
            onClick={() => void send()}
            className="grid size-12 place-items-center rounded-full bg-(--bk-pink) text-(--bk-white) disabled:opacity-40"
          >
            <Send className="size-5" />
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-1">
          <AddToText
            box={box}
            value={text}
            onChange={(t) => setText(t.slice(0, 1500))}
            disabled={client?.blocked ?? false}
          />
          {full ? (
            <span
              className={cn(
                "min-w-0 flex-1 text-[13px] font-bold",
                credits > 1 ? "text-(--bk-orange-deep)" : "text-(--bk-muted)",
              )}
            >
              {full.length}/{limit * Math.max(credits, 1)} · {credits}{" "}
              {credits === 1 ? "credit" : "credits"}
              {hasEmoji(full) ? " · an emoji cuts each credit to 70 characters" : ""}
              {signature ? " · includes your signature" : ""}
            </span>
          ) : null}
        </div>
      </div>

      <BookingSheet open={booking} onOpenChange={setBooking} clientId={clientId} />

      <BottomSheet
        open={naming !== null}
        onOpenChange={(o) => !o && setNaming(null)}
        title={client?.nickname ? "Edit name" : "Add a name"}
        {...(client ? { description: formatPhone(client.phone) } : {})}
      >
        <Field label="Name" hint="Only you see this. Never shared.">
          <input
            className={inputCls}
            aria-label="Name"
            maxLength={40}
            value={naming ?? ""}
            onChange={(e) => setNaming(e.target.value)}
          />
        </Field>
        <Btn
          onClick={async () => {
            if (!client) return;
            const ok = await save(
              supabase
                .from("clients")
                .update({ nickname: (naming ?? "").trim().slice(0, 40) })
                .eq("id", client.id),
              ["clients"],
              "Saved",
            );
            if (ok) setNaming(null);
          }}
        >
          Save name
        </Btn>
      </BottomSheet>
    </>
  );
}

/** When the client last texted, or null if they never have. */
function latestIncoming(
  messages: { direction: string; created_at: string }[] | undefined,
): string | null {
  if (!messages) return null;
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (m?.direction === "in") return m.created_at;
  }
  return null;
}

import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useEffect, useRef } from "react";

import { Panel } from "@/components/app/ui";
import { useAccount, useMeConversation, useMessages, useProfile } from "@/hooks/use-app-data";
import { dayHeading, dayKey, timeLabel } from "@/lib/format";
import { formatPhone } from "@/lib/phone";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/app/messages/me")({
  head: () => ({ meta: [{ title: "Me — Bookaah" }] }),
  component: MeScreen,
});

/**
 * The pinned Me conversation (scope 4.2 and 7): texts between her own phone and her assistant.
 * She texts from her phone, so there's no message box here.
 */
function MeScreen() {
  const { data: chat, isLoading } = useMeConversation();
  const { data: messages } = useMessages(chat?.id ?? "");
  const { data: profile } = useProfile();
  const { data: account } = useAccount();
  const endRef = useRef<HTMLDivElement>(null);
  const assistant = profile?.assistant_name.trim() || "Your assistant";
  const number = account?.bookaah_number
    ? formatPhone(account.bookaah_number)
    : "your Bookaah number";
  const mine = profile?.primary_mobile ? formatPhone(profile.primary_mobile) : "your mobile";

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages?.length]);

  let lastDay = "";
  return (
    <>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
        <Link
          to="/app/messages"
          aria-label="Back to Messages"
          className="grid size-11 place-items-center rounded-full bg-(--bk-white) text-(--bk-plum)"
        >
          <ArrowLeft className="size-5" />
        </Link>
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-[22px] font-black text-(--bk-plum)">Me · {assistant}</span>
          <span className="text-[14px] text-(--bk-muted)">
            Texts between your phone and your assistant
          </span>
        </span>
      </div>

      <Panel className="flex flex-col gap-2 text-[16px] leading-snug text-(--bk-text)">
        <p>
          Text <strong className="font-extrabold text-(--bk-plum)">{number}</strong> from {mine} and{" "}
          {assistant === "Your assistant" ? "your assistant" : assistant} answers, even while it’s
          off for clients. You’re never treated as a client.
        </p>
        <p>
          Ask what’s on, change your hours or bookings, or get it to text clients. It tells you what
          it’s done, and you can reply UNDO within 15 minutes. Group texts, or cancelling more than
          one booking, need your PIN (Settings › Text your assistant). These texts use credits like
          any other.
        </p>
      </Panel>

      <div className="flex flex-col gap-2">
        {isLoading ? <p className="text-(--bk-muted)">Loading…</p> : null}
        {!isLoading && (!chat || messages?.length === 0) ? (
          <p className="py-6 text-center text-[16px] text-(--bk-muted)">No texts yet.</p>
        ) : null}
        {messages?.map((m) => {
          const at = new Date(m.created_at);
          const key = dayKey(at);
          const heading = key !== lastDay;
          lastDay = key;
          const fromHer = m.direction === "in";
          return (
            <div key={m.id} className="flex flex-col gap-2">
              {heading ? (
                <span className="self-center pt-2 text-[13px] font-extrabold text-(--bk-muted)">
                  {dayHeading(at)} {timeLabel(at)}
                </span>
              ) : null}
              <div
                className={cn(
                  "flex max-w-[82%] flex-col gap-0.5",
                  fromHer ? "items-end self-end" : "items-start self-start",
                )}
              >
                <span
                  className={cn(
                    "rounded-3xl px-4 py-2.5 text-[17px] leading-snug break-words whitespace-pre-wrap",
                    fromHer
                      ? "bg-(--bk-pink) text-(--bk-white)"
                      : "bg-(--bk-white) text-(--bk-ink)",
                  )}
                >
                  {m.body}
                </span>
                <span className="px-2 text-[12px] font-bold text-(--bk-muted)">
                  {timeLabel(at)}
                  {fromHer ? " · You" : ` · ${assistant}`}
                  {!fromHer && (m.delivery === "waiting" || m.delivery === "failed")
                    ? " · Not sent"
                    : ""}
                  {!fromHer && m.delivery === "sending" ? " · Sending…" : ""}
                </span>
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>
    </>
  );
}

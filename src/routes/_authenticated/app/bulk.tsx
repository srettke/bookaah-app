import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { BULK_SENDING_ON, canText } from "@/lib/sending";
import { deliverBulk } from "@/lib/sending.functions";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft } from "lucide-react";

import { AddToText } from "@/components/app/add-to-text";
import { ClientFilterBar } from "@/components/app/client-filter-bar";
import { areaCls, BottomSheet, Btn, PageTitle, Panel, ToggleRow } from "@/components/app/ui";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import {
  colourOf,
  useAccount,
  useBookings,
  useClients,
  useGroups,
  useNetworkColours,
  useProfile,
  useSave,
  useWorkPeriods,
} from "@/hooks/use-app-data";
import { parseFilters, type GroupFilters } from "@/lib/app-types";
import { BULK_STARTERS, bulkAudience, bulkMessage, bulkRoom, signOff } from "@/lib/bulk";
import { clientStats, matchesFilters, placesOf } from "@/lib/client-filters";
import { creditsFor, hasEmoji } from "@/lib/credits";
import { cn } from "@/lib/utils";

interface BulkSearch {
  who?: string;
  where?: string;
  colour?: string;
}

export const Route = createFileRoute("/_authenticated/app/bulk")({
  validateSearch: (s: Record<string, unknown>): BulkSearch => {
    const out: BulkSearch = {};
    if (typeof s["who"] === "string") out.who = s["who"];
    if (typeof s["where"] === "string") out.where = s["where"];
    if (typeof s["colour"] === "string") out.colour = s["colour"];
    return out;
  },
  head: () => ({ meta: [{ title: "Message clients — Bookaah" }] }),
  component: BulkScreen,
});

function BulkScreen() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: profile } = useProfile();
  const { data: account } = useAccount();
  const { data: clients } = useClients();
  const { data: bookings } = useBookings();
  const { data: colours } = useNetworkColours();
  const { data: groups } = useGroups();
  const { data: periods } = useWorkPeriods();
  const save = useSave();
  const qc = useQueryClient();
  const deliver = useServerFn(deliverBulk);

  const [text, setText] = useState("");
  const [leaveOutRed, setLeaveOutRed] = useState(true);
  const [addLink, setAddLink] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<number | null>(null);
  const [notSent, setNotSent] = useState(0);
  const [progress, setProgress] = useState<string | null>(null);

  const filters = parseFilters(search);
  const setFilters = (f: GroupFilters) =>
    void navigate({
      to: ".",
      replace: true,
      search: {
        ...(f.who !== "all" ? { who: f.who } : {}),
        ...(f.where ? { where: f.where } : {}),
        ...(f.colour !== "any" ? { colour: f.colour } : {}),
      },
    });

  const stats = useMemo(() => clientStats(bookings ?? []), [bookings]);
  const places = useMemo(() => placesOf(periods, clients), [periods, clients]);
  const matching = (clients ?? []).filter((c) =>
    matchesFilters(c, stats.get(c.id), colourOf(colours, c.phone), filters),
  );
  const audience = bulkAudience(matching, (phone) => colourOf(colours, phone), leaveOutRed);
  const leftOut = matching.length - audience.length;

  const name = profile?.working_name ?? "";
  const profileLink = profile?.personal_link.trim() ?? "";
  // On by default when she has a link: texts with it do far better (owner's request, 14 Dec 2026).
  const [linkTouched, setLinkTouched] = useState(false);
  useEffect(() => {
    if (profileLink && !linkTouched) setAddLink(true);
  }, [profileLink, linkTouched]);
  const link = addLink ? profileLink : "";
  const message = bulkMessage(text, name, link);
  const room = bulkRoom(text, name, link);
  const each = Math.max(1, creditsFor(message));
  const total = audience.length * each;
  const ready = text.trim().length > 0 && room >= 0 && audience.length > 0;
  const live = BULK_SENDING_ON && canText(account);
  const short = live && (account?.credits ?? 0) < total;

  async function sendAll() {
    setBusy(true);
    const rows = audience.map((c) => ({ id: crypto.randomUUID(), client_id: c.id }));
    const ids = rows.map((r) => r.client_id);
    const ok = await save(
      supabase.from("messages").insert(
        rows.map((r) => ({
          id: r.id,
          client_id: r.client_id,
          direction: "out",
          sender: "user",
          body: message,
          credits: each,
          delivery: "waiting",
        })),
      ),
      ["messages"],
    );
    if (ok) {
      const at = new Date().toISOString();
      for (let i = 0; i < ids.length; i += 100) {
        await save(
          supabase
            .from("clients")
            .update({ last_message_at: at })
            .in("id", ids.slice(i, i + 100)),
          ["clients"],
        );
      }
      let sent = 0;
      if (live) {
        // Sent a few at a time; anything not reached stays "Not sent" in its conversation.
        for (let i = 0; i < rows.length; i += 5) {
          setProgress(`Sending ${Math.min(i + 5, rows.length)} of ${rows.length}…`);
          try {
            const result = await deliver({
              data: { messageIds: rows.slice(i, i + 5).map((r) => r.id) },
            });
            sent += result.sent;
          } catch (error) {
            console.error(error);
          }
        }
        setProgress(null);
        await Promise.all([
          qc.invalidateQueries({ queryKey: ["messages"] }),
          qc.invalidateQueries({ queryKey: ["account"] }),
        ]);
      }
      setSentTo(live ? sent : rows.length);
      setNotSent(live ? rows.length - sent : 0);
      setText("");
    }
    setConfirming(false);
    setBusy(false);
  }

  return (
    <>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
        <Link
          to="/app"
          aria-label="Back to Home"
          className="grid size-11 place-items-center rounded-full bg-(--bk-white) text-(--bk-plum)"
        >
          <ArrowLeft className="size-5" />
        </Link>
        <PageTitle title="Message clients" />
      </div>

      {sentTo !== null ? (
        <p className="rounded-2xl bg-(--bk-green-soft) px-4 py-3 text-[16px] leading-snug font-bold text-(--bk-green-deep)">
          {live
            ? `Sent to ${sentTo} ${sentTo === 1 ? "client" : "clients"}.${notSent > 0 ? ` ${notSent} not sent.` : ""}`
            : `Saved in ${sentTo} ${sentTo === 1 ? "conversation" : "conversations"}. Nothing was sent as a text: you don’t have a Bookaah number yet.`}
        </p>
      ) : null}

      <Panel className="flex flex-col gap-3">
        <h2 className="text-[19px] font-black text-(--bk-plum)">Who gets it</h2>
        {groups && groups.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {groups.map((g) => (
              <button
                key={g.id}
                type="button"
                className="h-10 rounded-full bg-(--bk-plum) px-4 text-[15px] font-extrabold text-(--bk-white)"
                onClick={() => setFilters(parseFilters(g.filters))}
              >
                {g.name}
              </button>
            ))}
          </div>
        ) : null}
        <ClientFilterBar filters={filters} onChange={setFilters} places={places} />
        <ToggleRow
          label="Leave out red clients"
          hint="Opted-out and blocked numbers are always left out."
        >
          <Switch
            aria-label="Leave out red clients"
            checked={leaveOutRed}
            onCheckedChange={setLeaveOutRed}
          />
        </ToggleRow>
        <p className="text-[16px] font-extrabold text-(--bk-plum)">
          {audience.length} {audience.length === 1 ? "client" : "clients"}
          {leftOut > 0 ? (
            <span className="font-bold text-(--bk-muted)"> · {leftOut} left out</span>
          ) : null}
        </p>
      </Panel>

      <Panel className="flex flex-col gap-3">
        <h2 className="text-[19px] font-black text-(--bk-plum)">Your message</h2>
        <div className="flex flex-wrap gap-2">
          {BULK_STARTERS.map((t) => (
            <Btn key={t.label} size="sm" variant="soft" onClick={() => setText(t.text)}>
              {t.label}
            </Btn>
          ))}
        </div>
        <textarea
          ref={box}
          className={areaCls}
          rows={3}
          aria-label="Your message"
          placeholder="Write one short message"
          maxLength={200}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <AddToText box={box} value={text} onChange={setText} onLink={() => setAddLink(true)} />
        {profileLink ? (
          <ToggleRow
            label="Add my profile link"
            hint="Links are long, so this makes it 2 texts for each client."
          >
            <Switch
              aria-label="Add my profile link"
              checked={addLink}
              onCheckedChange={(v) => {
                setLinkTouched(true);
                setAddLink(v);
              }}
            />
          </ToggleRow>
        ) : null}
        {!profileLink ? (
          <p className="rounded-2xl bg-(--bk-tint) px-4 py-3 text-[15px] leading-snug text-(--bk-text)">
            <span className="font-extrabold text-(--bk-plum)">Add your profile link first.</span>{" "}
            Group texts with a link to your ad get a much better response: clients can see you and
            book straight away.{" "}
            <Link to="/app/settings" className="font-extrabold text-(--bk-pink-deep)">
              Add it in Settings
            </Link>
          </p>
        ) : !addLink ? (
          <p className="rounded-2xl bg-(--bk-tint) px-4 py-3 text-[15px] leading-snug text-(--bk-text)">
            <span className="font-extrabold text-(--bk-plum)">Tip:</span> add your profile link.
            Group texts with a link to your ad get a much better response.
          </p>
        ) : null}
        <span
          className={cn(
            "text-[14px] font-bold",
            room < 0 ? "text-(--bk-red-deep)" : "text-(--bk-muted)",
          )}
        >
          {room >= 0 ? `${room} characters left` : `${-room} characters too long`}
          {hasEmoji(message) ? " · an emoji cuts the limit to 70 characters" : ""}
        </span>
        <div className="flex flex-col gap-1">
          <span className="text-[14px] font-extrabold text-(--bk-muted)">
            What clients will get
          </span>
          <span className="self-start rounded-3xl bg-(--bk-pink) px-4 py-2.5 text-[17px] leading-snug break-words whitespace-pre-wrap text-(--bk-white)">
            {text.trim() ? message : `… ${link ? `${link} ` : ""}${signOff(name)}`}
          </span>
          <span className="text-[14px] leading-snug text-(--bk-muted)">
            The ending is added for you and can’t be removed.
          </span>
        </div>
      </Panel>

      {short ? (
        <p className="rounded-2xl bg-(--bk-red-soft) px-4 py-3 text-[15px] leading-snug font-bold text-(--bk-red-deep)">
          You have {account?.credits ?? 0} credits and this needs {total}. Top up or pick a smaller
          group.
        </p>
      ) : null}
      <Btn disabled={!ready || short} onClick={() => setConfirming(true)}>
        Send to {audience.length} {audience.length === 1 ? "client" : "clients"} · uses {total}{" "}
        {total === 1 ? "credit" : "credits"}
      </Btn>

      <BottomSheet
        open={confirming}
        onOpenChange={setConfirming}
        title={`Send to ${audience.length} ${audience.length === 1 ? "client" : "clients"}?`}
        description={`Uses ${total} ${total === 1 ? "credit" : "credits"}${each > 1 ? `, ${each} for each client` : ""}.`}
      >
        <span className="self-start rounded-3xl bg-(--bk-pink) px-4 py-2.5 text-[17px] leading-snug break-words whitespace-pre-wrap text-(--bk-white)">
          {message}
        </span>
        {!live ? (
          <p className="text-[15px] leading-snug font-bold text-(--bk-plum)">
            You don’t have a Bookaah number yet, so this is saved in each conversation but not sent
            as a text.
          </p>
        ) : null}
        <Btn disabled={busy} onClick={() => void sendAll()}>
          {progress ?? (busy ? "Sending…" : "Send now")}
        </Btn>
        <Btn variant="outline" onClick={() => setConfirming(false)}>
          Go back
        </Btn>
      </BottomSheet>
    </>
  );
}

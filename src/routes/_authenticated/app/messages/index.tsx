import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Plus, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";

import { ClientFilterBar } from "@/components/app/client-filter-bar";
import { ClientKey, SearchBox } from "@/components/app/client-list";
import { BottomSheet, Btn, Dot, Field, inputCls, PageTitle, Panel, Tag } from "@/components/app/ui";
import { supabase } from "@/integrations/supabase/client";
import {
  clientName,
  colourOf,
  findOrCreateClient,
  useBookings,
  useClients,
  useLastMessages,
  useMeConversation,
  useProfile,
  useUnreadTexts,
  useMessageSearch,
  useNetworkColours,
  useWorkPeriods,
} from "@/hooks/use-app-data";
import { useDebounced } from "@/hooks/use-debounced";
import { NO_FILTERS, type GroupFilters } from "@/lib/app-types";
import { clientStats, isFiltered, matchesFilters, placesOf } from "@/lib/client-filters";
import { clientRowCls, isKnown, matchesSearch } from "@/lib/client-search";
import { dayHeading, timeLabel } from "@/lib/format";
import { normaliseAuMobile } from "@/lib/phone";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/app/messages/")({
  head: () => ({ meta: [{ title: "Messages — Bookaah" }] }),
  component: MessagesScreen,
});

function MessagesScreen() {
  const { data: clients, isLoading } = useClients();
  const { data: last } = useLastMessages();
  const { data: unread } = useUnreadTexts();
  const { data: colours } = useNetworkColours();
  const { data: periods } = useWorkPeriods();
  const { data: bookings } = useBookings();
  const { data: meChat } = useMeConversation();
  const { data: profile } = useProfile();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [filters, setFilters] = useState<GroupFilters>(NO_FILTERS);
  const [query, setQuery] = useState("");
  const search = useDebounced(query);
  const { data: hits } = useMessageSearch(search);

  const stats = useMemo(() => clientStats(bookings ?? []), [bookings]);
  const places = useMemo(() => placesOf(periods, clients), [periods, clients]);
  const shown = (clients ?? []).filter(
    (c) =>
      matchesFilters(c, stats.get(c.id), colourOf(colours, c.phone), filters) &&
      matchesSearch(c, search, hits),
  );
  const narrowed = isFiltered(filters) || search.trim() !== "";

  async function start() {
    const e164 = normaliseAuMobile(phone);
    if (!e164) return void toast.error("That mobile number doesn’t look right.");
    const c = await findOrCreateClient(e164, periods);
    if (!c) return void toast.error("That didn’t save. Please try again.");
    const nickname = name.trim().slice(0, 40);
    if (nickname && !c.nickname) {
      const { error } = await supabase.from("clients").update({ nickname }).eq("id", c.id);
      if (error) console.error(error.message);
    }
    await qc.invalidateQueries({ queryKey: ["clients"] });
    setOpen(false);
    setPhone("");
    setName("");
    void navigate({ to: "/app/messages/$clientId", params: { clientId: c.id } });
  }

  return (
    <>
      <PageTitle
        title="Messages"
        action={
          <Btn size="sm" variant="soft" onClick={() => setOpen(true)}>
            <Plus className="size-4" /> New
          </Btn>
        }
      />
      {meChat ? (
        <MeRow
          assistant={profile?.assistant_name ?? ""}
          last={last?.latest.get(meChat.id)?.body ?? ""}
          at={last?.latest.get(meChat.id)?.created_at ?? null}
        />
      ) : null}
      {clients && clients.length > 0 ? (
        <Panel className="flex flex-col gap-3">
          <SearchBox value={query} onChange={setQuery} />
          <ClientFilterBar filters={filters} onChange={setFilters} places={places} />
          {narrowed ? (
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
              <span className="text-[15px] font-bold text-(--bk-muted)">
                {shown.length} of {clients.length}{" "}
                {clients.length === 1 ? "conversation" : "conversations"}
              </span>
              <Btn
                size="sm"
                variant="outline"
                onClick={() => {
                  setFilters(NO_FILTERS);
                  setQuery("");
                }}
              >
                Clear
              </Btn>
            </div>
          ) : null}
        </Panel>
      ) : null}
      {clients && clients.length > 0 ? <ClientKey /> : null}
      {isLoading ? <p className="text-(--bk-muted)">Loading…</p> : null}
      {clients?.length === 0 ? (
        <Panel className="text-[16px] leading-snug text-(--bk-text)">
          No conversations yet. Every number that texts you shows up here.
        </Panel>
      ) : null}
      {clients && clients.length > 0 && shown.length === 0 ? (
        <Panel className="text-[16px] leading-snug text-(--bk-text)">
          No conversations match. Try fewer words or clear the filters.
        </Panel>
      ) : null}
      <div className="flex flex-col gap-2">
        {shown.map((c) => {
          const m = last?.latest.get(c.id);
          const when = m ? new Date(m.created_at) : null;
          const fresh = unread?.get(c.id) ?? 0;
          return (
            <Link key={c.id} to="/app/messages/$clientId" params={{ clientId: c.id }}>
              <Panel
                className={cn(
                  "grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3",
                  clientRowCls(c.blocked, isKnown(stats.get(c.id))),
                )}
              >
                <Dot colour={colourOf(colours, c.phone)} />
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-[18px] font-black text-(--bk-plum)">
                    {clientName(c)}
                    {c.location.trim() ? (
                      <span className="font-bold text-(--bk-muted)"> – {c.location.trim()}</span>
                    ) : null}
                  </span>
                  <span
                    className={cn(
                      "truncate text-[15px]",
                      fresh ? "font-extrabold text-(--bk-plum)" : "text-(--bk-text)",
                    )}
                  >
                    {m ? m.body : "No messages yet"}
                  </span>
                </span>
                <span className="flex flex-col items-end gap-1">
                  {when ? (
                    <span className="text-[13px] font-bold text-(--bk-muted)">
                      {dayHeading(when) === "Today" ? timeLabel(when) : dayHeading(when)}
                    </span>
                  ) : null}
                  {fresh ? (
                    <span className="grid h-6 min-w-6 place-items-center rounded-full bg-(--bk-red) px-1.5 text-[13px] leading-none font-black text-(--bk-white)">
                      {fresh > 99 ? "99+" : fresh}
                      <span className="sr-only"> unread</span>
                    </span>
                  ) : null}
                  {c.is_spam ? <Tag tone="grey">Spam</Tag> : null}
                  {c.blocked ? <Tag tone="red">Blocked</Tag> : null}
                </span>
              </Panel>
            </Link>
          );
        })}
      </div>

      <BottomSheet open={open} onOpenChange={setOpen} title="New message">
        <Field label="Mobile number">
          <input
            className={inputCls}
            type="tel"
            inputMode="tel"
            placeholder="04xx xxx xxx"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </Field>
        <Field label="Name (optional)" hint="Only you see this. Never shared.">
          <input
            className={inputCls}
            maxLength={40}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
        <Btn onClick={() => void start()}>Start conversation</Btn>
      </BottomSheet>
    </>
  );
}

/** The pinned Me conversation: texts between her own phone and her assistant (scope 4.2). */
function MeRow({ assistant, last, at }: { assistant: string; last: string; at: string | null }) {
  const when = at ? new Date(at) : null;
  return (
    <Link to="/app/messages/me">
      <Panel className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 border-2 border-(--bk-pink-soft)">
        <Sparkles className="size-6 shrink-0 text-(--bk-pink)" aria-hidden="true" />
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-[18px] font-black text-(--bk-plum)">
            Me · {assistant.trim() || "your assistant"}
          </span>
          <span className="truncate text-[15px] text-(--bk-text)">
            {last || "Text your Bookaah number from your phone"}
          </span>
        </span>
        {when ? (
          <span className="text-[13px] font-bold text-(--bk-muted)">
            {dayHeading(when) === "Today" ? timeLabel(when) : dayHeading(when)}
          </span>
        ) : (
          <span />
        )}
      </Panel>
    </Link>
  );
}

import { ClientRating } from "@/components/app/client-rating";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { X } from "lucide-react";
import { toast } from "sonner";

import {
  BottomSheet,
  Btn,
  Dot,
  Field,
  inputCls,
  PageTitle,
  Panel,
  Tag,
  ToggleRow,
} from "@/components/app/ui";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import {
  asJson,
  clientName,
  colourOf,
  useBookings,
  useClients,
  useGroups,
  useLastMessages,
  useMessageSearch,
  useNetworkColours,
  useSave,
  useWorkPeriods,
} from "@/hooks/use-app-data";
import { ClientFilterBar } from "@/components/app/client-filter-bar";
import { ClientKey, SearchBox } from "@/components/app/client-list";
import { useDebounced } from "@/hooks/use-debounced";
import { clientRowCls, isKnown, matchesSearch } from "@/lib/client-search";
import { NO_FILTERS, parseFilters, type GroupFilters } from "@/lib/app-types";
import { clientStats, isFiltered, matchesFilters, placesOf } from "@/lib/client-filters";
import { shortDate } from "@/lib/format";
import { formatPhone } from "@/lib/phone";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/app/clients")({
  head: () => ({ meta: [{ title: "Clients — Bookaah" }] }),
  component: ClientsScreen,
});

function ClientsScreen() {
  const { data: clients, isLoading } = useClients();
  const { data: bookings } = useBookings();
  const { data: colours } = useNetworkColours();
  const { data: groups } = useGroups();
  const { data: periods } = useWorkPeriods();
  const { data: last } = useLastMessages();
  const save = useSave();

  const [filters, setFilters] = useState<GroupFilters>(NO_FILTERS);
  const [query, setQuery] = useState("");
  const search = useDebounced(query);
  const { data: hits } = useMessageSearch(search);
  const [openId, setOpenId] = useState<string | null>(null);
  const [nickname, setNickname] = useState("");
  const [place, setPlace] = useState("");
  const [groupName, setGroupName] = useState("");

  const stats = useMemo(() => clientStats(bookings ?? []), [bookings]);
  const places = useMemo(() => placesOf(periods, clients), [periods, clients]);
  const shown = (clients ?? []).filter(
    (c) =>
      matchesFilters(c, stats.get(c.id), colourOf(colours, c.phone), filters) &&
      matchesSearch(c, search, hits),
  );

  const open = clients?.find((c) => c.id === openId);
  const openStats = open ? stats.get(open.id) : undefined;
  const filtered = isFiltered(filters);

  async function saveGroup() {
    if (!groupName.trim()) return void toast.error("Give the group a name, like Perth regulars.");
    const ok = await save(
      supabase
        .from("client_groups")
        .insert({ name: groupName.trim().slice(0, 40), filters: asJson(filters) }),
      ["groups"],
      "Group saved",
    );
    if (ok) setGroupName("");
  }

  return (
    <>
      <PageTitle
        title="Clients"
        action={
          <Link
            to="/app/clients/import"
            className="flex h-11 items-center rounded-xl bg-(--bk-pink-soft) px-4 text-[16px] font-extrabold text-(--bk-pink-deep)"
          >
            Import
          </Link>
        }
      />

      {groups && groups.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {groups.map((g) => (
            <span
              key={g.id}
              className="flex items-center rounded-full bg-(--bk-plum) text-(--bk-white)"
            >
              <button
                type="button"
                className="h-10 pr-1 pl-4 text-[15px] font-extrabold"
                onClick={() => setFilters(parseFilters(g.filters))}
              >
                {g.name}
              </button>
              <button
                type="button"
                aria-label={`Delete group ${g.name}`}
                className="grid size-10 place-items-center"
                onClick={() =>
                  void save(supabase.from("client_groups").delete().eq("id", g.id), ["groups"])
                }
              >
                <X className="size-4" />
              </button>
            </span>
          ))}
        </div>
      ) : null}

      <Panel className="flex flex-col gap-3">
        <SearchBox value={query} onChange={setQuery} />
        <ClientFilterBar filters={filters} onChange={setFilters} places={places} />
        {filtered ? (
          <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2">
            <input
              className={inputCls}
              aria-label="Group name"
              placeholder="Save as group, e.g. Perth regulars"
              maxLength={40}
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
            />
            <Btn size="md" variant="soft" onClick={() => void saveGroup()}>
              Save
            </Btn>
            <Btn size="md" variant="outline" onClick={() => setFilters(NO_FILTERS)}>
              Clear
            </Btn>
          </div>
        ) : null}
      </Panel>

      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <p className="text-[15px] font-bold text-(--bk-muted)">
          {shown.length} {shown.length === 1 ? "client" : "clients"}
        </p>
        {shown.length > 0 ? (
          <Link
            to="/app/bulk"
            search={{
              ...(filters.who !== "all" ? { who: filters.who } : {}),
              ...(filters.where ? { where: filters.where } : {}),
              ...(filters.colour !== "any" ? { colour: filters.colour } : {}),
            }}
            className="flex h-11 items-center rounded-xl bg-(--bk-pink) px-4 text-[16px] font-extrabold text-(--bk-white)"
          >
            Message these clients
          </Link>
        ) : null}
      </div>
      <ClientKey />
      {isLoading ? <p className="text-(--bk-muted)">Loading…</p> : null}
      {clients?.length === 0 ? (
        <Panel className="text-[16px] leading-snug text-(--bk-text)">
          Every number that has messaged you shows up here.
        </Panel>
      ) : null}
      <div className="flex flex-col gap-2">
        {shown.map((c) => (
          <button
            key={c.id}
            type="button"
            className="text-left"
            onClick={() => {
              setOpenId(c.id);
              setNickname(c.nickname);
              setPlace(c.location);
            }}
          >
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
                </span>
                <span className="truncate text-[14px] text-(--bk-muted)">
                  {[c.nickname ? formatPhone(c.phone) : "", c.location].filter(Boolean).join(" · ")}
                </span>
              </span>
              <span className="flex gap-1.5">
                {c.blocked ? <Tag tone="red">Blocked</Tag> : null}
                {c.opted_out ? <Tag tone="grey">Opted out</Tag> : null}
              </span>
            </Panel>
          </button>
        ))}
      </div>

      <BottomSheet
        open={open !== undefined}
        onOpenChange={(o) => !o && setOpenId(null)}
        title={open ? clientName(open) : "Client"}
        {...(open ? { description: formatPhone(open.phone) } : {})}
      >
        {open ? (
          <>
            <Panel className="flex flex-col gap-2 text-[16px] text-(--bk-text)">
              <span className="flex items-center gap-2 font-extrabold text-(--bk-plum)">
                Client rating <Dot colour={colourOf(colours, open.phone)} />
              </span>
              <ClientRating clientId={open.id} phone={open.phone} />
              <span className="flex flex-wrap items-center gap-1.5">
                <span className="font-extrabold text-(--bk-plum)">Your ratings</span>
                {openStats && openStats.seen > 0 ? (
                  <>
                    {openStats.ratings.map((r, i) => (
                      <Dot key={i} colour={r} small />
                    ))}
                    <span>(seen {openStats.seen}×)</span>
                  </>
                ) : (
                  <span>not seen yet</span>
                )}
              </span>
              <span>
                {[
                  openStats?.lastSeen
                    ? `Last seen ${shortDate(new Date(openStats.lastSeen))}`
                    : null,
                  `${last?.counts.get(open.id) ?? 0} messages`,
                  `${openStats?.noShows ?? 0} no-shows`,
                  open.address ? "Address on file" : null,
                  open.location || null,
                  open.opted_out ? "Opted out of updates" : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
              {open.address ? (
                <span className="text-[15px] text-(--bk-muted)">{open.address}</span>
              ) : null}
            </Panel>
            <Field label="Name" hint="Only you see this. Never shared.">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                <input
                  className={inputCls}
                  maxLength={40}
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                />
                <Btn
                  size="md"
                  variant="soft"
                  className="h-12"
                  onClick={() =>
                    void save(
                      supabase
                        .from("clients")
                        .update({ nickname: nickname.trim().slice(0, 40) })
                        .eq("id", open.id),
                      ["clients"],
                      "Saved",
                    )
                  }
                >
                  Save
                </Btn>
              </div>
            </Field>
            <Field
              label="Location"
              hint="Where they see you, e.g. Perth or Melbourne. Shown next to their name, and used for group texts by place."
            >
              <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                <input
                  className={inputCls}
                  maxLength={60}
                  value={place}
                  onChange={(e) => setPlace(e.target.value)}
                />
                <Btn
                  size="md"
                  variant="soft"
                  className="h-12"
                  onClick={() =>
                    void save(
                      supabase
                        .from("clients")
                        .update({ location: place.trim().slice(0, 60) })
                        .eq("id", open.id),
                      ["clients"],
                      "Saved",
                    )
                  }
                >
                  Save
                </Btn>
              </div>
            </Field>
            <ToggleRow
              label="Block this number"
              hint="Your AI and bulk messages ignore it entirely."
            >
              <Switch
                aria-label="Block this number"
                checked={open.blocked}
                onCheckedChange={(v) =>
                  void save(supabase.from("clients").update({ blocked: v }).eq("id", open.id), [
                    "clients",
                  ])
                }
              />
            </ToggleRow>
            <ToggleRow
              label="Opted out of your updates"
              hint="Left out of bulk messages. Bookings and reminders still work. Only switch this off if they’ve replied YES to getting your updates again."
            >
              <Switch
                aria-label="Opted out of your updates"
                checked={open.opted_out}
                onCheckedChange={(v) =>
                  void save(supabase.from("clients").update({ opted_out: v }).eq("id", open.id), [
                    "clients",
                  ])
                }
              />
            </ToggleRow>
            <Link
              to="/app/messages/$clientId"
              params={{ clientId: open.id }}
              className="flex h-14 items-center justify-center rounded-2xl bg-(--bk-pink) text-[18px] font-extrabold text-(--bk-white)"
            >
              Open conversation
            </Link>
          </>
        ) : null}
      </BottomSheet>
    </>
  );
}

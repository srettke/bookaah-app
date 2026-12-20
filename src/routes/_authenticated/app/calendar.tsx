import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { BookingCard } from "@/components/app/booking-card";
import { BookingSheet } from "@/components/app/booking-sheet";
import { HoursSection } from "@/components/app/sections";
import {
  BottomSheet,
  Btn,
  Choice,
  Field,
  inputCls,
  PageTitle,
  Panel,
  ToggleRow,
} from "@/components/app/ui";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import {
  colourOf,
  periodFor,
  useBookings,
  useClients,
  useDayOverrides,
  useNetworkColours,
  useProfile,
  useSave,
  useWorkPeriods,
} from "@/hooks/use-app-data";
import { parseHours } from "@/lib/app-types";
import { AU_STATES, isAuState } from "@/lib/service-list";
import { dayHeading, dayKey, shortDate, timeLabel } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/app/calendar")({
  head: () => ({ meta: [{ title: "Calendar — Bookaah" }] }),
  component: CalendarScreen,
});

/** The start of a day. The Calendar opens on today and shows 7 days from it (owner's request, 20 Dec 2026). */
function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}
const hm = (v: string) => timeLabel(new Date(`2000-01-01T${v}`));

function CalendarScreen() {
  const { data: profile } = useProfile();
  const { data: bookings } = useBookings();
  const { data: clients } = useClients();
  const { data: colours } = useNetworkColours();
  const { data: periods } = useWorkPeriods();
  const { data: overrides } = useDayOverrides();
  const save = useSave();

  const [week, setWeek] = useState(0);
  const [addDay, setAddDay] = useState<string | null>(null);
  const [editDay, setEditDay] = useState<string | null>(null);
  const [dayOff, setDayOff] = useState(true);
  const [from, setFrom] = useState("10:00");
  const [to, setTo] = useState("18:00");
  const [hoursOpen, setHoursOpen] = useState(false);
  const [placesOpen, setPlacesOpen] = useState(false);
  const [place, setPlace] = useState({
    start: dayKey(new Date()),
    end: dayKey(new Date()),
    location: "",
    ai: "",
    state: "",
  });

  const start = startOfDay(new Date());
  start.setDate(start.getDate() + week * 7);
  const days = Array.from(
    { length: 7 },
    (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i),
  );
  const weekly = parseHours(profile?.weekly_hours);
  const buffer = profile?.buffer_minutes ?? 0;

  function openDay(key: string) {
    const o = overrides?.find((x) => x.day === key);
    setDayOff(o ? o.is_off : true);
    setFrom(o?.start_time ?? "10:00");
    setTo(o?.end_time ?? "18:00");
    setEditDay(key);
  }

  async function saveDay() {
    if (!editDay) return;
    if (!dayOff && to <= from) return void toast.error("The day needs to finish after it starts.");
    const ok = await save(
      supabase.from("day_overrides").upsert(
        {
          day: editDay,
          is_off: dayOff,
          start_time: dayOff ? null : from,
          end_time: dayOff ? null : to,
        },
        { onConflict: "user_id,day" },
      ),
      ["overrides"],
      "Saved",
    );
    if (ok) setEditDay(null);
  }

  async function addPlace() {
    if (!place.location.trim()) return void toast.error("Add the location, like Perth.");
    if (!isAuState(place.state)) return void toast.error("Choose the state it’s in.");
    if (place.end < place.start)
      return void toast.error("The last day needs to be on or after the first.");
    const ok = await save(
      supabase.from("work_periods").insert({
        start_date: place.start,
        end_date: place.end,
        location: place.location.trim().slice(0, 60),
        ai_description: place.ai.trim().slice(0, 160),
        state: isAuState(place.state) ? place.state : null,
      }),
      ["periods"],
      "Saved",
    );
    if (ok) setPlace({ ...place, location: "", ai: "", state: "" });
  }

  return (
    <>
      <PageTitle
        title="Calendar"
        action={
          <Btn size="sm" variant="soft" onClick={() => setAddDay(dayKey(new Date()))}>
            <Plus className="size-4" /> Add booking
          </Btn>
        }
      />
      <p className="-mt-2 text-[15px] leading-snug text-(--bk-muted)">
        Add <span className="font-extrabold text-(--bk-plum)">every</span> booking here, even ones
        you make yourself, so your assistant doesn’t double-book you.
      </p>
      <div className="grid grid-cols-2 gap-2">
        <Btn size="md" variant="outline" onClick={() => setHoursOpen(true)}>
          Weekly hours
        </Btn>
        <Btn size="md" variant="outline" onClick={() => setPlacesOpen(true)}>
          Locations
        </Btn>
      </div>
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
        <button
          type="button"
          aria-label="Previous week"
          onClick={() => setWeek(week - 1)}
          className="grid size-11 place-items-center rounded-full bg-(--bk-white) text-(--bk-plum)"
        >
          <ChevronLeft className="size-5" />
        </button>
        <button
          type="button"
          onClick={() => setWeek(0)}
          className="truncate text-center text-[17px] font-black text-(--bk-plum)"
        >
          {shortDate(days[0] ?? start)} – {shortDate(days[6] ?? start)}
        </button>
        <button
          type="button"
          aria-label="Next week"
          onClick={() => setWeek(week + 1)}
          className="grid size-11 place-items-center rounded-full bg-(--bk-white) text-(--bk-plum)"
        >
          <ChevronRight className="size-5" />
        </button>
      </div>

      {days.map((d) => {
        const key = dayKey(d);
        const o = overrides?.find((x) => x.day === key);
        const w = weekly.find((x) => x.day === d.getDay());
        const hours = o
          ? o.is_off
            ? null
            : { start: o.start_time ?? "", end: o.end_time ?? "" }
          : w?.on
            ? { start: w.start, end: w.end }
            : null;
        const period = periodFor(periods, d);
        const list = (bookings ?? [])
          .filter((b) => dayKey(new Date(b.starts_at)) === key)
          .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
        return (
          <section key={key} className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => openDay(key)}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-2 pt-2 text-left"
            >
              <span className="truncate text-[19px] font-black text-(--bk-plum)">
                {dayHeading(d)}
                {["Today", "Tomorrow", "Yesterday"].includes(dayHeading(d))
                  ? ` · ${shortDate(d)}`
                  : ""}
              </span>
              <span className="text-[15px] font-bold text-(--bk-muted)">
                {hours
                  ? `${hm(hours.start)}–${hm(hours.end)}`
                  : o?.is_off
                    ? "Day off"
                    : "Not working"}
                {o ? " · changed" : ""}
              </span>
            </button>
            {period ? (
              <span className="text-[15px] font-bold text-(--bk-pink-deep)">
                {period.location}
                {period.ai_description ? ` · “${period.ai_description}”` : ""}
              </span>
            ) : hours ? (
              <span className="flex flex-wrap items-center gap-x-2 text-[15px] font-bold text-(--bk-muted)">
                <span>
                  {profile?.location_text.trim() ||
                    profile?.home_city.trim() ||
                    "Your usual location"}
                </span>
                <button
                  type="button"
                  className="text-(--bk-pink-deep) underline underline-offset-2"
                  onClick={() => {
                    setPlace({ ...place, start: key, end: key });
                    setPlacesOpen(true);
                  }}
                >
                  Change for this day
                </button>
              </span>
            ) : null}
            {list.map((b, i) => {
              const client = clients?.find((c) => c.id === b.client_id);
              return (
                <div key={b.id} className="flex flex-col gap-2">
                  <BookingCard
                    booking={b}
                    client={client}
                    colour={colourOf(colours, client?.phone ?? "")}
                  />
                  {buffer > 0 && b.status !== "cancelled" && i < list.length - 1 ? (
                    <span className="self-center rounded-full bg-(--bk-lilac) px-3 py-1 text-[13px] font-extrabold text-(--bk-muted)">
                      {buffer} min break
                    </span>
                  ) : null}
                </div>
              );
            })}
            {list.length === 0 ? (
              <span className="text-[15px] text-(--bk-muted-soft)">No bookings</span>
            ) : null}
          </section>
        );
      })}

      <BookingSheet
        open={addDay !== null}
        onOpenChange={(o) => !o && setAddDay(null)}
        {...(addDay ? { day: addDay } : {})}
      />

      <BottomSheet
        open={editDay !== null}
        onOpenChange={(o) => !o && setEditDay(null)}
        title={editDay ? `Change ${dayHeading(new Date(`${editDay}T00:00`))}` : "Change day"}
        description="A one-off change for this day only."
      >
        <ToggleRow label="Day off" hint="New enquiries are told your next working day.">
          <Switch checked={dayOff} onCheckedChange={setDayOff} aria-label="Day off" />
        </ToggleRow>
        {!dayOff ? (
          <div className="grid grid-cols-2 gap-2">
            <Field label="Start">
              <input
                type="time"
                className={inputCls}
                value={from}
                onChange={(e) => setFrom(e.target.value)}
              />
            </Field>
            <Field label="Finish">
              <input
                type="time"
                className={inputCls}
                value={to}
                onChange={(e) => setTo(e.target.value)}
              />
            </Field>
          </div>
        ) : null}
        <Btn onClick={() => void saveDay()}>Save</Btn>
        {editDay && overrides?.some((x) => x.day === editDay) ? (
          <Btn
            variant="outline"
            size="md"
            onClick={async () => {
              const ok = await save(
                supabase.from("day_overrides").delete().eq("day", editDay),
                ["overrides"],
                "Back to your usual hours",
              );
              if (ok) setEditDay(null);
            }}
          >
            Back to usual hours
          </Btn>
        ) : null}
        {editDay ? (
          <Btn
            variant="soft"
            size="md"
            onClick={() => {
              setAddDay(editDay);
              setEditDay(null);
            }}
          >
            Add a booking this day
          </Btn>
        ) : null}
      </BottomSheet>

      <BottomSheet open={hoursOpen} onOpenChange={setHoursOpen} title="Weekly hours">
        {profile ? <HoursSection profile={profile} onDone={() => setHoursOpen(false)} /> : null}
      </BottomSheet>

      <BottomSheet
        open={placesOpen}
        onOpenChange={setPlacesOpen}
        title="Locations"
        description="Where you’re working, and how your assistant describes it to clients."
      >
        {periods?.map((p) => (
          <Panel key={p.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-[17px] font-black text-(--bk-plum)">
                {p.location}
                {p.state ? `, ${p.state}` : ""}
              </span>
              <span className="text-[14px] text-(--bk-muted)">
                {shortDate(new Date(`${p.start_date}T00:00`))} –{" "}
                {shortDate(new Date(`${p.end_date}T00:00`))}
                {p.ai_description ? ` · “${p.ai_description}”` : ""}
              </span>
            </span>
            <button
              type="button"
              aria-label={`Remove ${p.location}`}
              className="grid size-11 place-items-center text-(--bk-muted)"
              onClick={() =>
                void save(supabase.from("work_periods").delete().eq("id", p.id), ["periods"])
              }
            >
              <Trash2 className="size-5" />
            </button>
          </Panel>
        ))}
        <div className="grid grid-cols-2 gap-2">
          <Field label="From">
            <input
              type="date"
              className={inputCls}
              value={place.start}
              onChange={(e) => setPlace({ ...place, start: e.target.value })}
            />
          </Field>
          <Field label="To">
            <input
              type="date"
              className={inputCls}
              value={place.end}
              onChange={(e) => setPlace({ ...place, end: e.target.value })}
            />
          </Field>
        </div>
        <Field label="Location" hint="Used for your client filters, e.g. Perth.">
          <input
            className={inputCls}
            maxLength={60}
            value={place.location}
            onChange={(e) => setPlace({ ...place, location: e.target.value })}
          />
        </Field>
        <Field
          label="State"
          hint="On these days your hours, and the times your assistant offers, are in this state’s time. Some services are switched off in some states."
        >
          <Choice
            value={place.state}
            onChange={(v) => setPlace({ ...place, state: v })}
            options={AU_STATES.map((st) => ({ value: st, label: st }))}
          />
        </Field>
        <Field label="How your assistant describes it" hint="e.g. in the city at my apartment">
          <input
            className={inputCls}
            maxLength={160}
            value={place.ai}
            onChange={(e) => setPlace({ ...place, ai: e.target.value })}
          />
        </Field>
        <Btn onClick={() => void addPlace()}>Add location</Btn>
      </BottomSheet>
    </>
  );
}

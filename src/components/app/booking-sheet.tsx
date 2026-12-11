import { useEffect, useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { Checkbox } from "@/components/ui/checkbox";
import { supabase } from "@/integrations/supabase/client";
import {
  asJson,
  clientName,
  findOrCreateClient,
  periodFor,
  useBookings,
  useClients,
  useProfile,
  useSave,
  useServiceSetup,
  useWorkPeriods,
} from "@/hooks/use-app-data";
import { dayHeading, dayKey, durationLabel, money, rangeLabel } from "@/lib/format";
import { normaliseAuMobile } from "@/lib/phone";
import {
  blockedStatesText,
  allowedIn,
  bookingTotal,
  extraMinutes,
  feeCost,
  itemFlagged,
  itemLabel,
  lengthPrice,
  refOf,
  type ChosenFee,
  type ItemRef,
  type Kind,
} from "@/lib/service-rules";
import { isAuState, type AuState } from "@/lib/service-list";
import { cn } from "@/lib/utils";
import { BottomSheet, Btn, Choice, Field, inputCls } from "./ui";

const NO_SERVICE = "none";
const refId = (r: ItemRef) => ("key" in r ? `k:${r.key}` : `o:${r.ownId}`);
const toCents = (v: string) => Math.round(Number(v) * 100);
const isTravel = (name: string) => /travel/i.test(name);
const isLateNight = (name: string) => /11\s*pm|after\s*11/i.test(name);

function CheckRow({
  checked,
  disabled,
  onChange,
  label,
  price,
  children,
}: {
  checked: boolean;
  disabled?: boolean;
  onChange: (v: boolean) => void;
  label: string;
  price: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2 border-b border-(--bk-hairline) py-2">
      <label
        className={cn(
          "grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3",
          disabled && "opacity-50",
        )}
      >
        <Checkbox
          checked={checked}
          disabled={disabled}
          onCheckedChange={(v) => onChange(v === true)}
          className="size-6 rounded-md border-(--bk-border-strong) data-[state=checked]:border-(--bk-pink) data-[state=checked]:bg-(--bk-pink) data-[state=checked]:text-(--bk-white)"
        />
        <span className="truncate text-[16px] font-extrabold text-(--bk-ink)">{label}</span>
        <span className="text-[15px] font-bold text-(--bk-text)">{price}</span>
      </label>
      {children}
    </div>
  );
}

export function BookingSheet({
  open,
  onOpenChange,
  clientId,
  day,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  clientId?: string;
  day?: string;
}) {
  const { data: clients } = useClients();
  const { services, ownItems, fees } = useServiceSetup();
  const { data: bookings } = useBookings();
  const { data: periods } = useWorkPeriods();
  const { data: profile } = useProfile();
  const save = useSave();

  const [who, setWho] = useState(clientId ?? "new");
  const [phone, setPhone] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [lengthId, setLengthId] = useState("");
  const [custom, setCustom] = useState({ minutes: "60", price: "" });
  const [kind, setKind] = useState<Kind>("incall");
  const [address, setAddress] = useState("");
  const [date, setDate] = useState(day ?? dayKey(new Date()));
  const [time, setTime] = useState("12:00");
  const [extrasOn, setExtrasOn] = useState<string[]>([]);
  const [feesOn, setFeesOn] = useState<Record<string, boolean>>({});
  const [feeMinutes, setFeeMinutes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setWho(clientId ?? "new");
      setDate(day ?? dayKey(new Date()));
    }
  }, [open, clientId, day]);

  // Services are optional: with none, the booking takes a length and price typed in here.
  const service =
    serviceId === NO_SERVICE
      ? undefined
      : (services?.find((s) => s.id === serviceId) ?? services?.[0]);
  const kinds: { value: Kind; label: string }[] = service
    ? [
        ...(service.incall ? [{ value: "incall" as const, label: "Incall" }] : []),
        ...(service.outcall ? [{ value: "outcall" as const, label: "Outcall" }] : []),
      ]
    : [
        { value: "incall", label: "Incall" },
        { value: "outcall", label: "Outcall" },
      ];
  const activeKind = kinds.some((k) => k.value === kind) ? kind : (kinds[0]?.value ?? "incall");

  const lengths = useMemo(
    () => (service?.lengths ?? []).filter((l) => lengthPrice(l, activeKind) != null),
    [service, activeKind],
  );
  const length = lengths.find((l) => l.id === lengthId) ?? lengths[0];
  const baseMinutes = service ? (length?.minutes ?? 0) : Math.round(Number(custom.minutes) || 0);
  const baseCents = service
    ? length
      ? lengthPrice(length, activeKind)
      : null
    : custom.price.trim()
      ? toCents(custom.price)
      : null;

  const start = new Date(`${date}T${time}`);
  const validStart = !Number.isNaN(start.getTime());
  const periodState = validStart ? periodFor(periods, start)?.state : undefined;
  const state: AuState | null = isAuState(periodState)
    ? periodState
    : isAuState(profile?.home_state)
      ? profile.home_state
      : null;

  // Extras come from the service; items without protection can't be added where they're an offence.
  const extraOptions = (service?.items ?? [])
    .filter((i) => i.kind === "extra")
    .flatMap((i) => {
      const ref = refOf(i);
      if (!ref) return [];
      return [
        {
          id: refId(ref),
          label: itemLabel(ref, ownItems),
          price_cents: i.extra_price_cents ?? 0,
          allowed: allowedIn(itemFlagged(ref, ownItems), state),
        },
      ];
    });
  const leftOut = (service?.items ?? []).flatMap((i) => {
    const ref = refOf(i);
    return ref && !allowedIn(itemFlagged(ref, ownItems), state) ? [itemLabel(ref, ownItems)] : [];
  });
  const chosenExtras = extraOptions
    .filter((x) => x.allowed && extrasOn.includes(x.id))
    .map((x) => ({ name: x.label, price_cents: x.price_cents }));

  const chosenFees: ChosenFee[] = fees
    .filter((f) => feesOn[f.id])
    .map((f) => ({
      name: f.name,
      price_cents: f.price_cents,
      charge: f.charge === "per_15_min" ? "per_15_min" : "booking",
      ...(f.charge === "per_15_min" ? { minutes: Number(feeMinutes[f.id] ?? "15") } : {}),
    }));
  const totalMinutes = baseMinutes + extraMinutes(chosenFees);
  const end = new Date(start.getTime() + totalMinutes * 60_000);
  const total = baseCents == null ? null : bookingTotal(baseCents, chosenExtras, chosenFees);

  // Travel is ticked for outcalls, and the after-11 fee when the booking runs past 11 pm.
  // Both can be unticked.
  const runsLate =
    validStart &&
    totalMinutes > 0 &&
    (start.getHours() >= 23 || end.getHours() >= 23 || dayKey(end) !== dayKey(start));
  const autoFees = useMemo(
    () =>
      fees.flatMap((f): { id: string; when: "outcall" | "late" }[] => {
        if (isTravel(f.name)) return [{ id: f.id, when: "outcall" }];
        if (isLateNight(f.name)) return [{ id: f.id, when: "late" }];
        return [];
      }),
    [fees],
  );
  useEffect(() => {
    setFeesOn((on) => {
      let changed = false;
      const next = { ...on };
      for (const f of autoFees) {
        const value = f.when === "outcall" ? activeKind === "outcall" : runsLate;
        if (next[f.id] !== value) {
          next[f.id] = value;
          changed = true;
        }
      }
      return changed ? next : on;
    });
  }, [autoFees, activeKind, runsLate]);

  const buffer = (profile?.buffer_minutes ?? 0) * 60_000;
  const clash =
    totalMinutes > 0 && validStart
      ? bookings?.find(
          (b) =>
            b.status !== "cancelled" &&
            new Date(b.starts_at).getTime() < end.getTime() + buffer &&
            new Date(b.ends_at).getTime() + buffer > start.getTime(),
        )
      : undefined;

  async function submit() {
    if (service && !length) {
      return void toast.error(
        `${service.name} has no ${activeKind} price yet. Add one on the Services screen.`,
      );
    }
    if (!service && !(baseMinutes > 0)) return void toast.error("Add how long the booking is.");
    if (baseCents == null || total == null) return void toast.error("Add the price.");
    if (!validStart) return void toast.error("Pick a day and time.");
    if (activeKind === "outcall" && !address.trim())
      return void toast.error("Add the address for the outcall.");
    if (chosenFees.some((f) => f.charge === "per_15_min" && !((f.minutes ?? 0) > 0)))
      return void toast.error("Choose how many extra minutes.");
    setBusy(true);
    let id = who;
    if (who === "new") {
      const e164 = normaliseAuMobile(phone);
      if (!e164) {
        setBusy(false);
        return void toast.error("That mobile number doesn’t look right.");
      }
      const c = await findOrCreateClient(e164, periods);
      if (!c) {
        setBusy(false);
        return void toast.error("That didn’t save. Please try again.");
      }
      id = c.id;
    }
    const { data: booking, error } = await supabase
      .from("bookings")
      .insert({
        client_id: id,
        service_id: service?.id ?? null,
        service_name: service?.name ?? "Booking",
        minutes: totalMinutes,
        price_cents: total,
        kind: activeKind,
        address: activeKind === "outcall" ? address.trim().slice(0, 200) : "",
        starts_at: start.toISOString(),
        ends_at: end.toISOString(),
        extras: asJson(chosenExtras),
        fees: asJson(
          chosenFees.map((f) => ({
            name: f.charge === "per_15_min" ? `${f.name} ${f.minutes ?? 0} min` : f.name,
            price_cents: feeCost(f),
          })),
        ),
        state,
      })
      .select("id")
      .single();
    if (error || !booking) {
      setBusy(false);
      console.error(error?.message);
      return void toast.error("That didn’t save. Please try again.");
    }
    await supabase.from("messages").insert({
      client_id: id,
      direction: "out",
      sender: "system",
      delivery: "sent",
      booking_id: booking.id,
      body: `Booked · ${dayHeading(start)} · ${rangeLabel(start, end)} · ${money(total)}`,
    });
    await save(
      supabase
        .from("clients")
        .update({
          last_message_at: new Date().toISOString(),
          ...(activeKind === "outcall" ? { address: address.trim().slice(0, 200) } : {}),
        })
        .eq("id", id),
      ["bookings", "clients", "messages", "network"],
      "Booked",
    );
    setBusy(false);
    setExtrasOn([]);
    onOpenChange(false);
  }

  return (
    <BottomSheet open={open} onOpenChange={onOpenChange} title="Add a booking">
      <Field label="Client">
        <select className={inputCls} value={who} onChange={(e) => setWho(e.target.value)}>
          <option value="new">New number</option>
          {clients
            ?.filter((c) => !c.blocked)
            .map((c) => (
              <option key={c.id} value={c.id}>
                {clientName(c)}
              </option>
            ))}
        </select>
      </Field>
      {who === "new" ? (
        <Field label="Their mobile">
          <input
            className={inputCls}
            type="tel"
            inputMode="tel"
            placeholder="04xx xxx xxx"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </Field>
      ) : null}

      <Field label="Service">
        <select
          className={inputCls}
          value={service?.id ?? NO_SERVICE}
          onChange={(e) => {
            setServiceId(e.target.value);
            setLengthId("");
            setExtrasOn([]);
          }}
        >
          {services?.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
          <option value={NO_SERVICE}>No service</option>
        </select>
      </Field>

      {kinds.length > 1 ? (
        <Field label="Where">
          <Choice value={activeKind} onChange={setKind} options={kinds} />
        </Field>
      ) : null}

      {service ? (
        lengths.length > 0 ? (
          <Field label="Length">
            <Choice
              value={length?.id ?? ""}
              onChange={setLengthId}
              options={lengths.map((l) => ({
                value: l.id,
                label: `${durationLabel(l.minutes)} · ${money(lengthPrice(l, activeKind) ?? 0)}`,
              }))}
            />
          </Field>
        ) : (
          <p className="rounded-2xl bg-(--bk-tint) p-4 text-[16px] leading-snug text-(--bk-text)">
            {service.name} has no {activeKind} price yet. Add one on the Services screen.
          </p>
        )
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <Field label="Minutes">
            <input
              className={inputCls}
              inputMode="numeric"
              value={custom.minutes}
              onChange={(e) => setCustom({ ...custom, minutes: e.target.value.replace(/\D/g, "") })}
            />
          </Field>
          <Field label="Price">
            <input
              className={inputCls}
              inputMode="decimal"
              placeholder="$"
              value={custom.price}
              onChange={(e) =>
                setCustom({ ...custom, price: e.target.value.replace(/[^\d.]/g, "") })
              }
            />
          </Field>
        </div>
      )}

      {extraOptions.length > 0 ? (
        <div className="flex flex-col">
          <span className="text-[16px] font-extrabold text-(--bk-plum)">Extras</span>
          {extraOptions.map((x) => (
            <CheckRow
              key={x.id}
              checked={x.allowed && extrasOn.includes(x.id)}
              disabled={!x.allowed}
              label={x.label}
              price={`+${money(x.price_cents)}`}
              onChange={(v) =>
                setExtrasOn((on) => (v ? [...on, x.id] : on.filter((id) => id !== x.id)))
              }
            />
          ))}
        </div>
      ) : null}
      {leftOut.length > 0 && state ? (
        <p className="text-[15px] leading-snug font-bold text-(--bk-orange-deep)">
          In {blockedStatesText([state])}, items without protection are left out:{" "}
          {leftOut.join(", ")}.
        </p>
      ) : null}

      {fees.length > 0 ? (
        <div className="flex flex-col">
          <span className="text-[16px] font-extrabold text-(--bk-plum)">Fees</span>
          {fees.map((f) => (
            <CheckRow
              key={f.id}
              checked={feesOn[f.id] ?? false}
              label={f.name}
              price={`+${money(f.price_cents)}${f.charge === "per_15_min" ? " per 15 min" : ""}`}
              onChange={(v) => setFeesOn((on) => ({ ...on, [f.id]: v }))}
            >
              {f.charge === "per_15_min" && feesOn[f.id] ? (
                <Choice
                  value={feeMinutes[f.id] ?? "15"}
                  onChange={(v) => setFeeMinutes((m) => ({ ...m, [f.id]: v }))}
                  options={["15", "30", "45", "60", "90", "120"].map((v) => ({
                    value: v,
                    label: `${v} min`,
                  }))}
                />
              ) : null}
            </CheckRow>
          ))}
        </div>
      ) : null}

      {activeKind === "outcall" ? (
        <Field label="Address" hint="Saved against the booking and the client’s number.">
          <input
            className={inputCls}
            value={address}
            maxLength={200}
            onChange={(e) => setAddress(e.target.value)}
          />
        </Field>
      ) : null}
      <div className="grid grid-cols-2 gap-2">
        <Field label="Day">
          <input
            type="date"
            className={inputCls}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </Field>
        <Field label="Start">
          <input
            type="time"
            className={inputCls}
            value={time}
            onChange={(e) => setTime(e.target.value)}
          />
        </Field>
      </div>
      {clash ? (
        <p className="rounded-2xl bg-(--bk-red-soft) px-4 py-3 text-[15px] font-bold text-(--bk-red-deep)">
          This overlaps another booking or its break (
          {rangeLabel(new Date(clash.starts_at), new Date(clash.ends_at))}).
        </p>
      ) : null}
      <Btn disabled={busy} onClick={() => void submit()}>
        {total != null && totalMinutes > 0 && validStart
          ? `Book · ${rangeLabel(start, end)} · ${money(total)}`
          : "Book"}
      </Btn>
    </BottomSheet>
  );
}

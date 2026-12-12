import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { SERVICE_KEYS, type OwnItem } from "@/hooks/use-app-data";
import { Plus, X } from "lucide-react";

import { lengthName } from "@/lib/format";
import { isServiceType, LONGER_MINUTES, SERVICE_MINUTES, SERVICE_TYPES } from "@/lib/service-list";
import {
  blockedStatesText,
  itemFlagged,
  itemLabel,
  sameItem,
  serviceExtras,
  type ItemRef,
  type ServiceSetup,
} from "@/lib/service-rules";
import { cn } from "@/lib/utils";
import { ItemChoices } from "./item-choices";
import { money, toCents, type ServiceDraft } from "./service-draft";
import { BottomSheet, Btn, inputCls } from "./ui";

const filled = (v: string) => v.trim() !== "";
const priceGrid =
  "grid grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)_minmax(0,1fr)_2.25rem] items-center gap-2";

/**
 * Add or change a service (Services screen, Dec 2026): Standard, GFE or PSE first, then tick each
 * item Included or Extra (an extra gets its price), then its incall and outcall prices for 15 min,
 * 30 min and 1 hour. A price left empty isn't offered.
 */
export function ServiceBuilder({
  draft,
  onDraftChange,
  services,
  ownItems,
  onClose,
}: {
  draft: ServiceDraft;
  onDraftChange: (d: ServiceDraft) => void;
  services: ServiceSetup[];
  ownItems: OwnItem[];
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);

  const d = draft;
  const set = (patch: Partial<ServiceDraft>) => onDraftChange({ ...d, ...patch });
  const others = services.filter((s) => s.id !== d.id);
  const taken = (name: string) => others.some((s) => s.name === name);
  const picked = isServiceType(d.name);
  const copiedFrom = d.id ? undefined : others.find((s) => s.id === d.copiedFrom);
  const flagged = [...d.included, ...d.extras.map((x) => x.ref)].some((r) =>
    itemFlagged(r, ownItems),
  );
  // The extras of the service this one started from, shown first to tick again (owner's request).
  const carried = copiedFrom ? serviceExtras(copiedFrom) : [];

  // An item is Included or Extra, never both: ticking one unticks the other.
  function tickIncluded(ref: ItemRef, on: boolean) {
    const rest = d.included.filter((r) => !sameItem(r, ref));
    set({
      included: on ? [...rest, ref] : rest,
      extras: on ? d.extras.filter((x) => !sameItem(x.ref, ref)) : d.extras,
    });
  }

  function tickExtra(ref: ItemRef, on: boolean) {
    const rest = d.extras.filter((x) => !sameItem(x.ref, ref));
    const was = carried.find((c) => sameItem(c.ref, ref));
    set({
      extras: on ? [...rest, { ref, price: was ? String(was.price_cents / 100) : "" }] : rest,
      included: on ? d.included.filter((r) => !sameItem(r, ref)) : d.included,
    });
  }

  function extraPrice(ref: ItemRef, value: string) {
    set({
      extras: d.extras.map((x) => (sameItem(x.ref, ref) ? { ...x, price: money(value) } : x)),
    });
  }

  function price(i: number, kind: "incall" | "outcall", value: string) {
    set({ prices: d.prices.map((p, j) => (j === i ? { ...p, [kind]: money(value) } : p)) });
  }

  function addLength(minutes: number) {
    const prices = [...d.prices, { minutes, incall: "", outcall: "" }];
    set({ prices: prices.sort((a, b) => a.minutes - b.minutes) });
  }

  const moreLengths = LONGER_MINUTES.filter((m) => !d.prices.some((p) => p.minutes === m));

  async function refresh() {
    await Promise.all(SERVICE_KEYS.map((k) => qc.invalidateQueries({ queryKey: [k] })));
  }

  async function submit() {
    if (!picked) return void toast.error("Choose Standard, GFE or PSE.");
    if (taken(d.name)) return void toast.error(`You already have a ${d.name} service.`);
    const typed = d.prices.flatMap((p) => [p.incall, p.outcall]).filter(filled);
    if (typed.some((v) => !(Number(v) >= 0))) {
      return void toast.error("Prices can only be numbers.");
    }
    const lengths = d.prices.filter((p) => filled(p.incall) || filled(p.outcall));
    if (lengths.length === 0) return void toast.error("Add at least one price.");
    const unpriced = d.extras.find((x) => !filled(x.price) || !(Number(x.price) >= 0));
    if (unpriced) {
      return void toast.error(`Add a price for ${itemLabel(unpriced.ref, ownItems)} as an extra.`);
    }

    setBusy(true);
    try {
      const row = {
        name: d.name,
        description: d.description,
        incall: lengths.some((p) => filled(p.incall)),
        outcall: lengths.some((p) => filled(p.outcall)),
        copied_from: d.copiedFrom,
      };
      let id = d.id;
      if (id) {
        const { error } = await supabase.from("services").update(row).eq("id", id);
        if (error) throw new Error(error.message);
      } else {
        const { data, error } = await supabase.from("services").insert(row).select("id").single();
        if (error || !data) throw new Error(error?.message ?? "No service saved");
        id = data.id;
      }
      // Lengths and items are saved as a set: the old ones go, the new ones go in.
      const serviceId = id;
      const steps = [
        () => supabase.from("service_lengths").delete().eq("service_id", serviceId),
        () =>
          supabase.from("service_lengths").insert(
            lengths.map((p) => ({
              service_id: serviceId,
              minutes: p.minutes,
              incall_price_cents: filled(p.incall) ? toCents(p.incall) : null,
              outcall_price_cents: filled(p.outcall) ? toCents(p.outcall) : null,
            })),
          ),
        () => supabase.from("service_items").delete().eq("service_id", serviceId),
        ...(d.included.length + d.extras.length > 0
          ? [
              () =>
                supabase.from("service_items").insert([
                  ...d.included.map((r) => ({
                    service_id: serviceId,
                    item_key: "key" in r ? r.key : null,
                    own_item_id: "ownId" in r ? r.ownId : null,
                    kind: "included",
                    extra_price_cents: null,
                  })),
                  ...d.extras.map((x) => ({
                    service_id: serviceId,
                    item_key: "key" in x.ref ? x.ref.key : null,
                    own_item_id: "ownId" in x.ref ? x.ref.ownId : null,
                    kind: "extra",
                    extra_price_cents: toCents(x.price),
                  })),
                ]),
            ]
          : []),
      ];
      for (const step of steps) {
        const { error } = await step();
        if (error) throw new Error(error.message);
      }
      await refresh();
      toast.success("Saved");
      onClose();
    } catch (error) {
      console.error(error);
      await refresh();
      toast.error("That didn’t save. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!d.id) return;
    setBusy(true);
    const { error } = await supabase.from("services").delete().eq("id", d.id);
    setBusy(false);
    if (error) {
      console.error(error.message);
      return void toast.error("That didn’t save. Please try again.");
    }
    await refresh();
    toast.success("Removed");
    onClose();
  }

  return (
    <BottomSheet
      open
      onOpenChange={(o) => !o && onClose()}
      title={d.id ? `Change ${d.name}` : "Add a service"}
    >
      <section className="flex flex-col gap-2">
        <span className="text-[16px] font-extrabold text-(--bk-plum)">Choose one</span>
        <div className="grid grid-cols-3 gap-2">
          {SERVICE_TYPES.map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={d.name === t}
              disabled={taken(t)}
              onClick={() => set({ name: t })}
              className={cn(
                "h-14 rounded-2xl border text-[18px] font-black disabled:opacity-40",
                d.name === t
                  ? "border-(--bk-pink) bg-(--bk-pink) text-(--bk-white)"
                  : "border-(--bk-border-strong) bg-(--bk-white) text-(--bk-plum)",
              )}
            >
              {t}
            </button>
          ))}
        </div>
        {d.id && !picked ? (
          <p className="text-[14px] leading-snug text-(--bk-muted)">
            This service was called “{d.name}”. Choose which one it is now.
          </p>
        ) : null}
      </section>

      {picked ? (
        <>
          <section className="flex flex-col gap-1">
            <h3 className="text-[20px] leading-tight font-black text-(--bk-plum)">
              Select services for {d.name}
            </h3>
            <p className="pb-1 text-[15px] leading-snug text-(--bk-muted)">
              {copiedFrom
                ? `Everything ${copiedFrom.name} includes is ticked. Untick anything ${d.name} doesn’t include, and tick anything it adds. Tick Extra for anything clients pay more for, and type its price.`
                : "Tick Included for everything that’s included. Tick Extra for anything clients pay more for, and type its price."}
            </p>
            <ItemChoices
              included={d.included}
              extras={d.extras}
              ownItems={ownItems}
              carried={carried}
              carriedFrom={copiedFrom?.name}
              onIncluded={tickIncluded}
              onExtra={tickExtra}
              onPrice={extraPrice}
            />
            {flagged ? (
              <p className="pt-1 text-[14px] leading-snug font-bold text-(--bk-orange-deep)">
                No protection: switched off for bookings in {blockedStatesText()}.
              </p>
            ) : null}
          </section>

          <section className="flex flex-col gap-2">
            <h3 className="text-[20px] leading-tight font-black text-(--bk-plum)">
              Prices for {d.name}
            </h3>
            <p className="-mt-1 text-[15px] leading-snug text-(--bk-muted)">
              Leave a box empty if you don’t offer it.
            </p>
            <div className={cn(priceGrid, "text-[13px] font-bold text-(--bk-muted)")}>
              <span />
              <span>Incall $</span>
              <span>Outcall $</span>
              <span />
            </div>
            {d.prices.map((p, i) => (
              <div key={p.minutes} className={priceGrid}>
                <span className="text-[16px] font-extrabold text-(--bk-ink)">
                  {lengthName(p.minutes)}
                </span>
                <input
                  className={inputCls}
                  inputMode="decimal"
                  placeholder="—"
                  aria-label={`${lengthName(p.minutes)} incall price in dollars`}
                  value={p.incall}
                  onChange={(e) => price(i, "incall", e.target.value)}
                />
                <input
                  className={inputCls}
                  inputMode="decimal"
                  placeholder="—"
                  aria-label={`${lengthName(p.minutes)} outcall price in dollars`}
                  value={p.outcall}
                  onChange={(e) => price(i, "outcall", e.target.value)}
                />
                {SERVICE_MINUTES.includes(p.minutes) ? (
                  <span />
                ) : (
                  <button
                    type="button"
                    aria-label={`Remove ${lengthName(p.minutes)}`}
                    className="grid size-9 place-items-center rounded-full text-(--bk-muted)"
                    onClick={() => set({ prices: d.prices.filter((_, j) => j !== i) })}
                  >
                    <X className="size-5" />
                  </button>
                )}
              </div>
            ))}
            {moreLengths.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[14px] font-bold text-(--bk-muted)">
                  Add a longer length:
                </span>
                {moreLengths.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => addLength(m)}
                    className="inline-flex h-9 items-center gap-1 rounded-full border border-(--bk-border-strong) px-3 text-[14px] font-bold text-(--bk-plum)"
                  >
                    <Plus className="size-3.5" /> {lengthName(m)}
                  </button>
                ))}
              </div>
            ) : null}
          </section>

          <Btn disabled={busy} onClick={() => void submit()}>
            Save {d.name}
          </Btn>
        </>
      ) : null}

      {d.id ? (
        <Btn variant="danger" size="md" disabled={busy} onClick={() => void remove()}>
          Remove {d.name}
        </Btn>
      ) : null}
    </BottomSheet>
  );
}

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";

import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { SERVICE_KEYS, type OwnItem } from "@/hooks/use-app-data";
import { SERVICE_NAMES } from "@/lib/service-list";
import {
  blockedStatesText,
  itemFlagged,
  itemLabel,
  sameItem,
  type ItemRef,
  type ServiceSetup,
} from "@/lib/service-rules";
import { cn } from "@/lib/utils";
import { ItemPicker } from "./item-picker";
import {
  copyParts,
  money,
  toCents,
  type ItemDraft,
  type PickKind,
  type ServiceDraft,
} from "./service-draft";
import { BottomSheet, Btn, Field, inputCls, ToggleRow } from "./ui";

/** "Build a service" (scope 4.4): name, description, incall and outcall, lengths, included and extras. */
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
  const [picker, setPicker] = useState<PickKind | null>(null);

  const d = draft;
  const set = (patch: Partial<ServiceDraft>) => onDraftChange({ ...d, ...patch });
  const included = d.items.filter((i) => i.kind === "included");
  const extras = d.items.filter((i) => i.kind === "extra");
  const flaggedIn = (list: ItemDraft[]) => list.some((i) => itemFlagged(i.ref, ownItems));
  const others = services.filter((s) => s.id !== d.id);

  function pick(ref: ItemRef) {
    if (!picker || d.items.some((i) => sameItem(i.ref, ref))) return;
    set({ items: [...d.items, { ref, kind: picker, price: "" }] });
  }

  async function refresh() {
    await Promise.all(SERVICE_KEYS.map((k) => qc.invalidateQueries({ queryKey: [k] })));
  }

  async function submit() {
    const name = d.name.trim().slice(0, 60);
    if (!name) return void toast.error("Give the service a name.");
    if (!d.incall && !d.outcall) return void toast.error("Choose incall, outcall or both.");
    const lengths = d.lengths.filter((l) => l.minutes.trim());
    if (lengths.length === 0) return void toast.error("Add at least one length and its price.");
    const badLength = lengths.some(
      (l) =>
        !(Number(l.minutes) > 0) ||
        (d.incall && !(l.incall.trim() && toCents(l.incall) >= 0)) ||
        (d.outcall && !(l.outcall.trim() && toCents(l.outcall) >= 0)),
    );
    if (badLength) {
      return void toast.error(
        d.incall && d.outcall
          ? "Each length needs minutes, an incall price and an outcall price."
          : `Each length needs minutes and ${d.incall ? "an incall" : "an outcall"} price.`,
      );
    }
    if (extras.some((x) => !(x.price.trim() && toCents(x.price) >= 0))) {
      return void toast.error("Give each extra its price.");
    }

    setBusy(true);
    try {
      const row = {
        name,
        description: d.description.trim().slice(0, 500),
        incall: d.incall,
        outcall: d.outcall,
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
            lengths.map((l) => ({
              service_id: serviceId,
              minutes: Math.round(Number(l.minutes)),
              incall_price_cents: d.incall ? toCents(l.incall) : null,
              outcall_price_cents: d.outcall ? toCents(l.outcall) : null,
            })),
          ),
        () => supabase.from("service_items").delete().eq("service_id", serviceId),
        ...(d.items.length > 0
          ? [
              () =>
                supabase.from("service_items").insert(
                  d.items.map((i) => ({
                    service_id: serviceId,
                    item_key: "key" in i.ref ? i.ref.key : null,
                    own_item_id: "ownId" in i.ref ? i.ref.ownId : null,
                    kind: i.kind,
                    extra_price_cents: i.kind === "extra" ? toCents(i.price) : null,
                  })),
                ),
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

  const priceCols = [d.incall, d.outcall].filter(Boolean).length;
  const lengthGrid =
    priceCols === 2
      ? "grid-cols-[minmax(0,0.9fr)_minmax(0,1fr)_minmax(0,1fr)_auto]"
      : "grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]";
  const flagNote = (
    <p className="text-[14px] leading-snug font-bold text-(--bk-orange-deep)">
      No protection: switched off for bookings in {blockedStatesText()}.
    </p>
  );

  return (
    <>
      <BottomSheet
        open
        onOpenChange={(o) => !o && onClose()}
        title={d.name.trim() ? `Build a service · ${d.name.trim()}` : "Build a service"}
      >
        <Field label="Name">
          <input
            className={inputCls}
            value={d.name}
            maxLength={60}
            placeholder="e.g. Standard"
            onChange={(e) => set({ name: e.target.value })}
          />
        </Field>
        <div className="-mt-2 flex flex-wrap gap-1.5" aria-label="Name suggestions">
          {SERVICE_NAMES.map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => set({ name: n })}
              className={cn(
                "rounded-full border px-3 py-1.5 text-[14px] font-bold",
                d.name === n
                  ? "border-(--bk-pink) bg-(--bk-pink-soft) text-(--bk-pink-deep)"
                  : "border-(--bk-border-strong) text-(--bk-plum)",
              )}
            >
              {n}
            </button>
          ))}
        </div>

        <Field label="Description" hint="One line your AI uses to explain it.">
          <input
            className={inputCls}
            value={d.description}
            maxLength={500}
            placeholder="e.g. Relaxed and affectionate, like a date"
            onChange={(e) => set({ description: e.target.value })}
          />
        </Field>

        {!d.id && others.length > 0 ? (
          <div className="flex flex-col gap-2">
            <span className="text-[16px] font-extrabold text-(--bk-plum)">
              Copy from another service
            </span>
            <span className="-mt-1 text-[14px] text-(--bk-muted)">
              Starts with its lengths, prices and items. Then add or remove.
            </span>
            <div className="flex flex-wrap gap-2">
              {others.map((s) => (
                <Btn
                  key={s.id}
                  size="sm"
                  variant={d.copiedFrom === s.id ? "primary" : "outline"}
                  onClick={() => set({ copiedFrom: s.id, ...copyParts(s) })}
                >
                  {s.name}
                </Btn>
              ))}
            </div>
          </div>
        ) : null}

        <div>
          <ToggleRow label="Incall" hint="Clients come to you.">
            <Switch
              checked={d.incall}
              onCheckedChange={(v) => set({ incall: v })}
              aria-label="Incall"
            />
          </ToggleRow>
          <ToggleRow label="Outcall" hint="You go to them. The AI asks for an address.">
            <Switch
              checked={d.outcall}
              onCheckedChange={(v) => set({ outcall: v })}
              aria-label="Outcall"
            />
          </ToggleRow>
        </div>

        <section className="flex flex-col gap-2">
          <span className="text-[16px] font-extrabold text-(--bk-plum)">Lengths and prices</span>
          {priceCols > 0 ? (
            <div
              className={cn(
                "grid items-center gap-2 text-[13px] font-bold text-(--bk-muted)",
                lengthGrid,
              )}
            >
              <span>Minutes</span>
              {d.incall ? <span>Incall $</span> : null}
              {d.outcall ? <span>Outcall $</span> : null}
              <span className="w-11" />
            </div>
          ) : null}
          {d.lengths.map((l, i) => (
            <div key={i} className={cn("grid items-center gap-2", lengthGrid)}>
              <input
                className={inputCls}
                inputMode="numeric"
                aria-label="Minutes"
                placeholder="60"
                value={l.minutes}
                onChange={(e) =>
                  set({
                    lengths: d.lengths.map((x, j) =>
                      j === i ? { ...x, minutes: e.target.value.replace(/\D/g, "") } : x,
                    ),
                  })
                }
              />
              {d.incall ? (
                <input
                  className={inputCls}
                  inputMode="decimal"
                  aria-label="Incall price in dollars"
                  placeholder="$"
                  value={l.incall}
                  onChange={(e) =>
                    set({
                      lengths: d.lengths.map((x, j) =>
                        j === i ? { ...x, incall: money(e.target.value) } : x,
                      ),
                    })
                  }
                />
              ) : null}
              {d.outcall ? (
                <input
                  className={inputCls}
                  inputMode="decimal"
                  aria-label="Outcall price in dollars"
                  placeholder="$"
                  value={l.outcall}
                  onChange={(e) =>
                    set({
                      lengths: d.lengths.map((x, j) =>
                        j === i ? { ...x, outcall: money(e.target.value) } : x,
                      ),
                    })
                  }
                />
              ) : null}
              <button
                type="button"
                aria-label="Remove this length"
                className="grid size-11 place-items-center text-(--bk-muted)"
                onClick={() => set({ lengths: d.lengths.filter((_, j) => j !== i) })}
              >
                <Trash2 className="size-5" />
              </button>
            </div>
          ))}
          <Btn
            variant="outline"
            size="md"
            onClick={() =>
              set({ lengths: [...d.lengths, { minutes: "", incall: "", outcall: "" }] })
            }
          >
            <Plus className="size-4" /> Another length
          </Btn>
        </section>

        <section className="flex flex-col gap-2">
          <span className="text-[16px] font-extrabold text-(--bk-plum)">What’s included</span>
          {included.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {included.map((i) => {
                const label = itemLabel(i.ref, ownItems);
                const flagged = itemFlagged(i.ref, ownItems);
                return (
                  <span
                    key={label + ("key" in i.ref ? i.ref.key : i.ref.ownId)}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full py-1.5 pr-1.5 pl-3 text-[15px] font-extrabold",
                      flagged
                        ? "bg-(--bk-red-soft) text-(--bk-orange-deep)"
                        : "bg-(--bk-pink-soft) text-(--bk-pink-deep)",
                    )}
                  >
                    {label}
                    <button
                      type="button"
                      aria-label={`Remove ${label}`}
                      className="grid size-6 place-items-center rounded-full"
                      onClick={() => set({ items: d.items.filter((x) => !sameItem(x.ref, i.ref)) })}
                    >
                      <X className="size-4" />
                    </button>
                  </span>
                );
              })}
            </div>
          ) : (
            <p className="text-[15px] text-(--bk-muted)">
              Nothing yet. Not added means not offered.
            </p>
          )}
          {flaggedIn(included) ? flagNote : null}
          <Btn variant="soft" size="md" onClick={() => setPicker("included")}>
            <Plus className="size-4" /> Add from list
          </Btn>
        </section>

        <section className="flex flex-col gap-2">
          <span className="text-[16px] font-extrabold text-(--bk-plum)">Extras</span>
          {extras.map((x) => {
            const label = itemLabel(x.ref, ownItems);
            return (
              <div
                key={"key" in x.ref ? x.ref.key : x.ref.ownId}
                className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto] items-center gap-2"
              >
                <span
                  className={cn(
                    "truncate text-[16px] font-extrabold",
                    itemFlagged(x.ref, ownItems) ? "text-(--bk-orange-deep)" : "text-(--bk-ink)",
                  )}
                >
                  {label}
                </span>
                <input
                  className={inputCls}
                  inputMode="decimal"
                  aria-label={`${label} extra price in dollars`}
                  placeholder="+ $"
                  value={x.price}
                  onChange={(e) =>
                    set({
                      items: d.items.map((y) =>
                        sameItem(y.ref, x.ref) ? { ...y, price: money(e.target.value) } : y,
                      ),
                    })
                  }
                />
                <button
                  type="button"
                  aria-label={`Remove ${label}`}
                  className="grid size-11 place-items-center text-(--bk-muted)"
                  onClick={() => set({ items: d.items.filter((y) => !sameItem(y.ref, x.ref)) })}
                >
                  <Trash2 className="size-5" />
                </button>
              </div>
            );
          })}
          {flaggedIn(extras) ? flagNote : null}
          <Btn variant="soft" size="md" onClick={() => setPicker("extra")}>
            <Plus className="size-4" /> Add an extra from list
          </Btn>
        </section>

        <Btn disabled={busy} onClick={() => void submit()}>
          Save service
        </Btn>
        {d.id ? (
          <Btn variant="danger" size="md" disabled={busy} onClick={() => void remove()}>
            Remove service
          </Btn>
        ) : null}
      </BottomSheet>

      <ItemPicker
        open={picker !== null}
        onOpenChange={(o) => !o && setPicker(null)}
        kind={picker ?? "included"}
        onKindChange={setPicker}
        chosen={d.items.map((i) => ({ ref: i.ref, kind: i.kind }))}
        ownItems={ownItems}
        onPick={pick}
      />
    </>
  );
}

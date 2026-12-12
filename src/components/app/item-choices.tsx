import { Checkbox } from "@/components/ui/checkbox";
import type { OwnItem } from "@/hooks/use-app-data";
import { money } from "@/lib/format";
import { SERVICE_CATEGORIES, SERVICE_LIST } from "@/lib/service-list";
import { itemId, itemLabel, sameItem, type ExtraSetting, type ItemRef } from "@/lib/service-rules";
import { cn } from "@/lib/utils";
import type { ExtraDraft } from "./service-draft";
import { inputCls } from "./ui";

const tickBoxCls =
  "size-6 rounded-md border-(--bk-border-strong) data-[state=checked]:border-(--bk-pink) data-[state=checked]:bg-(--bk-pink) data-[state=checked]:text-(--bk-white)";
const rowGrid = "grid grid-cols-[minmax(0,1fr)_3.75rem_3.75rem] items-center gap-2";

interface Row {
  ref: ItemRef;
  name: string;
  flagged: boolean;
  note?: string;
}

/**
 * Every service in the list, each with an Included box and an Extra box (owner's request, 12 Dec
 * 2026). Ticking Extra opens a box for its price. `carried` are the extras of the service this one
 * started from: they're shown first, highlighted with their old price, for her to tick Included or
 * Extra again here.
 */
export function ItemChoices({
  included,
  extras,
  ownItems,
  carried,
  carriedFrom,
  onIncluded,
  onExtra,
  onPrice,
}: {
  included: readonly ItemRef[];
  extras: readonly ExtraDraft[];
  ownItems: readonly OwnItem[];
  carried: readonly ExtraSetting[];
  carriedFrom?: string | undefined;
  onIncluded: (ref: ItemRef, on: boolean) => void;
  onExtra: (ref: ItemRef, on: boolean) => void;
  onPrice: (ref: ItemRef, value: string) => void;
}) {
  const isCarried = (ref: ItemRef) => carried.some((c) => sameItem(c.ref, ref));
  const groups: [string, Row[]][] = SERVICE_CATEGORIES.map((category) => [
    category,
    SERVICE_LIST.filter((i) => i.category === category).map((i) => ({
      ref: { key: i.key },
      name: i.label,
      flagged: i.noProtection,
      ...(i.note ? { note: i.note } : {}),
    })),
  ]);
  if (ownItems.length > 0) {
    groups.push([
      "Your own",
      ownItems.map((o) => ({ ref: { ownId: o.id }, name: o.name, flagged: o.no_protection })),
    ]);
  }
  const shown = groups
    .map(([g, rows]): [string, Row[]] => [g, rows.filter((r) => !isCarried(r.ref))])
    .filter(([, rows]) => rows.length > 0);
  const carriedRows: Row[] = carried.map((c) => ({
    ref: c.ref,
    name: itemLabel(c.ref, ownItems),
    flagged: false,
    note: `Extra in ${carriedFrom ?? "your last service"} for ${money(c.price_cents)}`,
  }));

  const row = (r: Row, highlight: boolean) => {
    const isIn = included.some((t) => sameItem(t, r.ref));
    const extra = extras.find((x) => sameItem(x.ref, r.ref));
    return (
      <div
        key={itemId(r.ref)}
        className={cn(
          "flex flex-col gap-1.5 border-b border-(--bk-hairline) py-2",
          highlight && "rounded-xl border-b-0 bg-(--bk-pink-soft) px-2",
        )}
      >
        <div className={rowGrid}>
          <span className="flex min-w-0 flex-col">
            <span className="text-[16px] font-extrabold text-(--bk-ink)">{r.name}</span>
            {r.note || r.flagged ? (
              <span className="text-[13px] leading-snug font-bold text-(--bk-muted)">
                {r.note}
                {r.note && r.flagged ? " · " : ""}
                {r.flagged ? <span className="text-(--bk-orange-deep)">No protection</span> : null}
              </span>
            ) : null}
          </span>
          <span className="grid place-items-center">
            <Checkbox
              checked={isIn}
              aria-label={`${r.name} included`}
              onCheckedChange={(v) => onIncluded(r.ref, v === true)}
              className={tickBoxCls}
            />
          </span>
          <span className="grid place-items-center">
            <Checkbox
              checked={extra !== undefined}
              aria-label={`${r.name} extra`}
              onCheckedChange={(v) => onExtra(r.ref, v === true)}
              className={tickBoxCls}
            />
          </span>
        </div>
        {extra ? (
          <label className="grid grid-cols-[minmax(0,1fr)_7rem] items-center gap-2">
            <span className="text-right text-[14px] font-bold text-(--bk-plum)">
              Extra price for {r.name}
            </span>
            <input
              className={cn(inputCls, "h-11 px-3")}
              inputMode="decimal"
              placeholder="+ $"
              aria-label={`${r.name} extra price in dollars`}
              value={extra.price}
              onChange={(e) => onPrice(r.ref, e.target.value)}
            />
          </label>
        ) : null}
      </div>
    );
  };

  const heading = (title: string) => (
    <div className={cn(rowGrid, "pt-1 pb-0.5")}>
      <h4 className="text-[14px] font-black tracking-wide text-(--bk-pink-deep) uppercase">
        {title}
      </h4>
      <span className="text-center text-[12px] font-bold text-(--bk-muted)">Included</span>
      <span className="text-center text-[12px] font-bold text-(--bk-muted)">Extra</span>
    </div>
  );

  return (
    <div className="flex flex-col gap-3">
      {carriedRows.length > 0 ? (
        <section className="flex flex-col gap-1.5">
          {heading(`Extras in ${carriedFrom ?? "your last service"}`)}
          <p className="text-[14px] leading-snug text-(--bk-muted)">
            Tick Included if this service includes it, or Extra to charge for it again.
          </p>
          {carriedRows.map((r) => row(r, true))}
        </section>
      ) : null}
      {shown.map(([group, rows]) => (
        <section key={group} className="flex flex-col">
          {heading(group)}
          {rows.map((r) => row(r, false))}
        </section>
      ))}
    </div>
  );
}

import { Checkbox } from "@/components/ui/checkbox";
import type { OwnItem } from "@/hooks/use-app-data";
import { SERVICE_CATEGORIES, SERVICE_LIST } from "@/lib/service-list";
import { itemId, sameItem, type ItemRef } from "@/lib/service-rules";
import { cn } from "@/lib/utils";
import { inputCls } from "./ui";

const tickBoxCls =
  "size-6 rounded-md border-(--bk-border-strong) data-[state=checked]:border-(--bk-pink) data-[state=checked]:bg-(--bk-pink) data-[state=checked]:text-(--bk-white)";

interface Row {
  ref: ItemRef;
  name: string;
  flagged: boolean;
  note?: string;
}

/**
 * Every service in the list as a tick box, under its group's heading (Services screen, Dec 2026).
 * With `price`, each ticked item gets a box beside it for its price (the Extras box).
 */
export function ItemTicks({
  ticked,
  onTick,
  ownItems,
  price,
}: {
  ticked: readonly ItemRef[];
  onTick: (ref: ItemRef, on: boolean) => void;
  ownItems: readonly OwnItem[];
  price?: { of: (ref: ItemRef) => string; onChange: (ref: ItemRef, value: string) => void };
}) {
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

  return (
    <div className="flex flex-col gap-3">
      {groups.map(([group, rows]) => (
        <section key={group} className="flex flex-col">
          <h4 className="pt-1 pb-0.5 text-[14px] font-black tracking-wide text-(--bk-pink-deep) uppercase">
            {group}
          </h4>
          {rows.map((r) => {
            const on = ticked.some((t) => sameItem(t, r.ref));
            return (
              <div
                key={itemId(r.ref)}
                className={cn(
                  "grid min-h-12 items-center gap-3 border-b border-(--bk-hairline) py-1.5",
                  price ? "grid-cols-[minmax(0,1fr)_6.5rem]" : "grid-cols-1",
                )}
              >
                <label className="grid cursor-pointer grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
                  <Checkbox
                    checked={on}
                    aria-label={r.name}
                    onCheckedChange={(v) => onTick(r.ref, v === true)}
                    className={tickBoxCls}
                  />
                  <span className="flex min-w-0 flex-col">
                    <span className="text-[16px] font-extrabold text-(--bk-ink)">{r.name}</span>
                    {r.note || r.flagged ? (
                      <span className="text-[13px] leading-snug font-bold text-(--bk-muted)">
                        {r.note}
                        {r.note && r.flagged ? " · " : ""}
                        {r.flagged ? (
                          <span className="text-(--bk-orange-deep)">No protection</span>
                        ) : null}
                      </span>
                    ) : null}
                  </span>
                </label>
                {price && on ? (
                  <input
                    className={cn(inputCls, "h-11 px-3")}
                    inputMode="decimal"
                    placeholder="+ $"
                    aria-label={`${r.name} extra price in dollars`}
                    value={price.of(r.ref)}
                    onChange={(e) => price.onChange(r.ref, e.target.value)}
                  />
                ) : null}
              </div>
            );
          })}
        </section>
      ))}
    </div>
  );
}

import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Search } from "lucide-react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import type { OwnItem } from "@/hooks/use-app-data";
import { SERVICE_CATEGORIES } from "@/lib/service-list";
import { checkOwnItem, sameItem, searchList, searchOwn, type ItemRef } from "@/lib/service-rules";
import type { PickKind } from "./service-draft";
import { BottomSheet, Btn, Choice, inputCls } from "./ui";

/**
 * The dropdown of every service and acronym (scope 4.4): search by name or acronym, then add an
 * item to the service as included or as an extra. Anything missing can be added as the user's own.
 */
export function ItemPicker({
  open,
  onOpenChange,
  kind,
  onKindChange,
  chosen,
  ownItems,
  onPick,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  kind: PickKind;
  onKindChange: (k: PickKind) => void;
  /** Items already in this service, and how. */
  chosen: { ref: ItemRef; kind: PickKind }[];
  ownItems: OwnItem[];
  onPick: (ref: ItemRef) => void;
}) {
  const qc = useQueryClient();
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);

  const listMatches = useMemo(() => searchList(query), [query]);
  const ownMatches = useMemo(() => searchOwn(ownItems, query), [ownItems, query]);
  const statusOf = (ref: ItemRef) => chosen.find((c) => sameItem(c.ref, ref))?.kind;

  async function addOwn() {
    const name = query.trim().slice(0, 60);
    const check = checkOwnItem(name);
    if (!check.ok) {
      return void toast.error(
        check.reason === "blocked"
          ? "That can’t be added to Bookaah."
          : "Type what you’d like to add first.",
      );
    }
    setBusy(true);
    const { data, error } = await supabase
      .from("own_items")
      .insert({ name, no_protection: check.noProtection })
      .select("*")
      .single();
    setBusy(false);
    if (error || !data) {
      console.error(error?.message);
      return void toast.error("That didn’t save. Please try again.");
    }
    await qc.invalidateQueries({ queryKey: ["own_items"] });
    onPick({ ownId: data.id });
    setQuery("");
  }

  const row = (ref: ItemRef, name: string, words: string, flagged: boolean, note?: string) => {
    const status = statusOf(ref);
    return (
      <div
        key={"key" in ref ? ref.key : ref.ownId}
        className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-(--bk-hairline) py-2.5"
      >
        <span className="flex min-w-0 flex-col">
          <span className="text-[16px] font-extrabold text-(--bk-ink)">{name}</span>
          {words || flagged || note ? (
            <span className="text-[14px] leading-snug text-(--bk-muted)">
              {words}
              {note ? `${words ? " · " : ""}${note}` : ""}
              {flagged ? (
                <span className="font-bold text-(--bk-orange-deep)">
                  {words || note ? " · " : ""}no protection
                </span>
              ) : null}
            </span>
          ) : null}
        </span>
        {status ? (
          <span className="rounded-full bg-(--bk-grey-soft) px-3 py-1.5 text-[13px] font-extrabold text-(--bk-muted)">
            {status === "included" ? "Included" : "Extra"}
          </span>
        ) : (
          <Btn size="sm" variant="soft" onClick={() => onPick(ref)} aria-label={`Add ${name}`}>
            <Plus className="size-4" /> Add
          </Btn>
        )}
      </div>
    );
  };

  return (
    <BottomSheet
      open={open}
      onOpenChange={(o) => {
        if (!o) setQuery("");
        onOpenChange(o);
      }}
      title="Add from the list"
      description="Every service and acronym clients use. Not added means not offered."
    >
      <Choice
        value={kind}
        onChange={onKindChange}
        options={[
          { value: "included", label: "Add as included" },
          { value: "extra", label: "Add as extra" },
        ]}
      />
      <label className="relative block">
        <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-(--bk-muted)" />
        <input
          className={`${inputCls} pl-11`}
          placeholder="Search, e.g. DFK, GFE or Greek"
          aria-label="Search services and acronyms"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>

      {ownMatches.length > 0 ? (
        <section className="flex flex-col">
          <h3 className="pt-1 text-[14px] font-black tracking-wide text-(--bk-pink-deep) uppercase">
            Your own
          </h3>
          {ownMatches.map((o) => row({ ownId: o.id }, o.name, o.words, o.no_protection))}
        </section>
      ) : null}

      {SERVICE_CATEGORIES.map((category) => {
        const items = listMatches.filter((i) => i.category === category);
        if (items.length === 0) return null;
        return (
          <section key={category} className="flex flex-col">
            <h3 className="pt-1 text-[14px] font-black tracking-wide text-(--bk-pink-deep) uppercase">
              {category}
            </h3>
            {items.map((i) =>
              row({ key: i.key }, i.name, i.words.join(", "), i.noProtection, i.note),
            )}
          </section>
        );
      })}

      {query.trim() && listMatches.length === 0 && ownMatches.length === 0 ? (
        <div className="flex flex-col gap-2 rounded-2xl bg-(--bk-tint) p-4">
          <p className="text-[16px] leading-snug text-(--bk-text)">
            “{query.trim()}” isn’t in the list.
          </p>
          <Btn variant="outline" size="md" disabled={busy} onClick={() => void addOwn()}>
            <Plus className="size-4" /> Add “{query.trim().slice(0, 60)}” as your own
          </Btn>
        </div>
      ) : null}
    </BottomSheet>
  );
}

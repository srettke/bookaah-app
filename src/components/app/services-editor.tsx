import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { toast } from "sonner";

import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import {
  asJson,
  useProfile,
  useSave,
  useServiceSetup,
  type Fee,
  type OwnItem,
  type ServiceFull,
} from "@/hooks/use-app-data";
import { CLIENT_TYPES, FEE_NAMES } from "@/lib/service-list";
import {
  blockedStatesText,
  includedSummary,
  itemFlagged,
  itemLabel,
  parseWhoISee,
  refOf,
  type FeeCharge,
  type ItemRef,
  type ServiceSetup,
} from "@/lib/service-rules";
import { durationLabel, money } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ServiceBuilder } from "./service-builder";
import { blankService, draftFrom, type ServiceDraft } from "./service-draft";
import { BottomSheet, Btn, Choice, Field, inputCls, Panel, Tag, ToggleRow } from "./ui";

/** The note at the top of the Services screen and setup step 4 (scope 4.4). */
export function ServicesNote() {
  return (
    <Panel className="border-(--bk-pink-soft) bg-(--bk-pink-soft) text-[16px] leading-snug text-(--bk-text)">
      <strong className="font-black text-(--bk-plum)">
        Completing this is optional, but highly recommended.
      </strong>{" "}
      It lets your AI assistant answer clients’ messages with ease, so clients book faster and you
      know which services are booked in advance.
    </Panel>
  );
}

const refs = (s: ServiceSetup, kind: "included" | "extra") =>
  s.items
    .filter((i) => i.kind === kind)
    .map((i) => ({ ref: refOf(i), price: i.extra_price_cents }))
    .filter((x): x is { ref: ItemRef; price: number | null } => x.ref !== null);

function ServiceCard({
  service,
  all,
  ownItems,
  onOpen,
}: {
  service: ServiceFull;
  all: ServiceFull[];
  ownItems: OwnItem[];
  onOpen: () => void;
}) {
  const summary = includedSummary(service, all);
  const includedText = [
    ...(summary.base ? [`All of ${summary.base}, plus`] : []),
    summary.refs.map((r) => itemLabel(r, ownItems)).join(", "),
  ]
    .filter(Boolean)
    .join(" ");
  const extras = refs(service, "extra");
  const flagged = service.items.some((i) => {
    const r = refOf(i);
    return r !== null && itemFlagged(r, ownItems);
  });
  return (
    <button type="button" onClick={onOpen} className="text-left">
      <Panel className="flex flex-col gap-2">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
          <span className="truncate text-[19px] font-black text-(--bk-plum)">{service.name}</span>
          <span className="flex gap-1.5">
            {service.incall ? <Tag tone="pink">Incall</Tag> : null}
            {service.outcall ? <Tag tone="grey">Outcall</Tag> : null}
          </span>
        </div>
        {service.description ? (
          <p className="text-[15px] leading-snug text-(--bk-text)">{service.description}</p>
        ) : null}
        {service.lengths.map((l) => (
          <p key={l.id} className="text-[16px] font-bold text-(--bk-ink)">
            {[
              durationLabel(l.minutes),
              ...(service.incall && l.incall_price_cents != null
                ? [`${money(l.incall_price_cents)} incall`]
                : []),
              ...(service.outcall && l.outcall_price_cents != null
                ? [`${money(l.outcall_price_cents)} outcall`]
                : []),
            ].join(" · ")}
          </p>
        ))}
        {includedText ? (
          <p className="text-[15px] leading-snug text-(--bk-text)">
            <span className="font-extrabold text-(--bk-plum)">Includes </span>
            {includedText}
          </p>
        ) : null}
        {extras.length > 0 ? (
          <p className="text-[15px] leading-snug text-(--bk-text)">
            <span className="font-extrabold text-(--bk-plum)">Extras </span>
            {extras.map((x) => `${itemLabel(x.ref, ownItems)} +${money(x.price ?? 0)}`).join(" · ")}
          </p>
        ) : null}
        {flagged ? (
          <p className="text-[14px] leading-snug font-bold text-(--bk-orange-deep)">
            Items without protection are switched off for bookings in {blockedStatesText()}.
          </p>
        ) : null}
      </Panel>
    </button>
  );
}

interface FeeDraft {
  id: string | null;
  name: string;
  price: string;
  charge: FeeCharge;
}

const feeText = (f: Pick<Fee, "name" | "price_cents" | "charge">) =>
  `${f.name} +${money(f.price_cents)}${f.charge === "per_15_min" ? " per 15 min" : ""}`;

/** Fees on every booking (scope 4.4): travel, after 11 pm, short notice, hotel room, extra time. */
function FeesPanel({ fees }: { fees: Fee[] }) {
  const save = useSave();
  const [draft, setDraft] = useState<FeeDraft | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(d: FeeDraft) {
    const name = d.name.trim().slice(0, 60);
    if (!name) return void toast.error("Give the fee a name.");
    if (!d.price.trim() || !(Number(d.price) >= 0)) return void toast.error("Add the fee’s price.");
    const row = { name, price_cents: Math.round(Number(d.price) * 100), charge: d.charge };
    setBusy(true);
    const ok = await save(
      d.id ? supabase.from("fees").update(row).eq("id", d.id) : supabase.from("fees").insert(row),
      ["fees"],
      "Saved",
    );
    setBusy(false);
    if (ok) setDraft(null);
  }

  return (
    <Panel className="flex flex-col gap-2">
      <span className="text-[17px] font-black text-(--bk-plum)">Fees on every booking</span>
      {fees.length === 0 ? (
        <p className="text-[15px] text-(--bk-muted)">
          None yet. Add travel, after 11 pm, short notice, hotel room or extra time.
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {fees.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() =>
                setDraft({
                  id: f.id,
                  name: f.name,
                  price: String(f.price_cents / 100),
                  charge: f.charge === "per_15_min" ? "per_15_min" : "booking",
                })
              }
              className="rounded-full border border-(--bk-border-strong) px-3 py-1.5 text-[15px] font-bold text-(--bk-ink)"
            >
              {feeText(f)}
            </button>
          ))}
        </div>
      )}
      <Btn
        variant="outline"
        size="md"
        onClick={() => setDraft({ id: null, name: "", price: "", charge: "booking" })}
      >
        <Plus className="size-4" /> Add a fee
      </Btn>

      <BottomSheet
        open={draft !== null}
        onOpenChange={(o) => !o && setDraft(null)}
        title={draft?.id ? "Edit fee" : "Add a fee"}
      >
        {draft ? (
          <>
            <Field label="Name">
              <input
                className={inputCls}
                value={draft.name}
                maxLength={60}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              />
            </Field>
            <div className="-mt-2 flex flex-wrap gap-1.5">
              {FEE_NAMES.map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      name: n,
                      charge: n === "Extra time" ? "per_15_min" : draft.charge,
                    })
                  }
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-[14px] font-bold",
                    draft.name === n
                      ? "border-(--bk-pink) bg-(--bk-pink-soft) text-(--bk-pink-deep)"
                      : "border-(--bk-border-strong) text-(--bk-plum)",
                  )}
                >
                  {n}
                </button>
              ))}
            </div>
            <Field label="Price">
              <input
                className={inputCls}
                inputMode="decimal"
                placeholder="$"
                value={draft.price}
                onChange={(e) =>
                  setDraft({ ...draft, price: e.target.value.replace(/[^\d.]/g, "") })
                }
              />
            </Field>
            <Field label="Charged">
              <Choice
                value={draft.charge}
                onChange={(charge) => setDraft({ ...draft, charge })}
                options={[
                  { value: "booking", label: "Per booking" },
                  { value: "per_15_min", label: "Per 15 minutes" },
                ]}
              />
            </Field>
            <Btn disabled={busy} onClick={() => void submit(draft)}>
              Save fee
            </Btn>
            {draft.id ? (
              <Btn
                variant="danger"
                size="md"
                disabled={busy}
                onClick={async () => {
                  if (!draft.id) return;
                  const ok = await save(
                    supabase.from("fees").delete().eq("id", draft.id),
                    ["fees"],
                    "Removed",
                  );
                  if (ok) setDraft(null);
                }}
              >
                Remove fee
              </Btn>
            ) : null}
          </>
        ) : null}
      </BottomSheet>
    </Panel>
  );
}

/** Who I see (scope 4.4): each client type is on or off; the AI politely declines anyone off. */
function WhoISeePanel() {
  const { data: profile } = useProfile();
  const qc = useQueryClient();
  if (!profile) return null;
  const who = parseWhoISee(profile.who_i_see);
  return (
    <Panel className="flex flex-col">
      <span className="text-[17px] font-black text-(--bk-plum)">Who I see</span>
      <span className="pb-1 text-[14px] leading-snug text-(--bk-muted)">
        Your AI politely declines anyone switched off.
      </span>
      {CLIENT_TYPES.map((t) => (
        <ToggleRow key={t.key} label={t.label}>
          <Switch
            checked={who[t.key]}
            aria-label={t.label}
            onCheckedChange={async (v) => {
              const { error } = await supabase
                .from("profiles")
                .update({ who_i_see: asJson({ ...who, [t.key]: v }) })
                .eq("id", profile.id);
              if (error) {
                console.error(error.message);
                toast.error("That didn’t save. Please try again.");
              }
              await qc.invalidateQueries({ queryKey: ["profile"] });
            }}
          />
        </ToggleRow>
      ))}
    </Panel>
  );
}

/** The Services screen and setup step 4: the note, each service, fees and who the user sees. */
export function ServicesEditor() {
  const { services, ownItems, fees, isLoading } = useServiceSetup();
  const [draft, setDraft] = useState<ServiceDraft | null>(null);

  return (
    <div className="flex flex-col gap-3">
      <ServicesNote />
      {isLoading ? <p className="text-(--bk-muted)">Loading…</p> : null}
      {services?.length === 0 ? (
        <Panel className="text-[16px] leading-snug text-(--bk-text)">
          No services yet. Until you add one, your AI offers your free times and passes questions
          about services and prices to you.
        </Panel>
      ) : null}
      {services?.map((s) => (
        <ServiceCard
          key={s.id}
          service={s}
          all={services}
          ownItems={ownItems}
          onOpen={() => setDraft(draftFrom(s))}
        />
      ))}
      <Btn variant="soft" onClick={() => setDraft(blankService)}>
        <Plus className="size-5" /> Add a service
      </Btn>
      <FeesPanel fees={fees} />
      <WhoISeePanel />

      {draft ? (
        <ServiceBuilder
          draft={draft}
          onDraftChange={setDraft}
          services={services ?? []}
          ownItems={ownItems}
          onClose={() => setDraft(null)}
        />
      ) : null}
    </div>
  );
}

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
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
import { CLIENT_TYPES, FEE_NAMES, SERVICE_TYPES } from "@/lib/service-list";
import {
  blockedStatesText,
  extrasJson,
  includedRefs,
  includedSummary,
  itemFlagged,
  itemId,
  itemLabel,
  listOrder,
  parseExtras,
  parseWhoISee,
  parseWontSee,
  sameItem,
  WONT_SEE_MAX,
  withWhoISee,
  type ExtraSetting,
  type FeeCharge,
  type ItemRef,
} from "@/lib/service-rules";
import { durationLabel, money } from "@/lib/format";
import { profileSite, type ProfileReading } from "@/lib/profile-import";
import { importProfile } from "@/lib/profile-import.functions";
import { cn } from "@/lib/utils";
import { ItemTicks } from "./item-ticks";
import { ServiceBuilder } from "./service-builder";
import {
  blankService,
  dollarsText,
  draftFrom,
  money as dollars,
  toCents,
  type ServiceDraft,
} from "./service-draft";
import { areaCls, BottomSheet, Btn, Choice, Field, inputCls, Panel, Tag, ToggleRow } from "./ui";

/**
 * The profile link, first on the Services screen and setup step 4: the assistant learns from it how
 * to reply, and sends it to clients who ask. It's the same link as Settings' Profile link.
 */
function ProfileLinkPanel({
  reading,
  onRead,
}: {
  reading: boolean;
  /** Reads the saved link, to fill in services. Called by itself once a new link is saved. */
  onRead: (link: string) => void;
}) {
  const { data: profile } = useProfile();
  const save = useSave();
  const [typed, setTyped] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!profile) return null;
  const link = typed ?? profile.personal_link;
  const changed = link.trim() !== profile.personal_link;

  async function submit() {
    if (!profile) return;
    const v = link.trim();
    if (v && !/^https?:\/\/\S+\.\S+/.test(v)) return void toast.error("Links start with https://");
    setBusy(true);
    const ok = await save(
      supabase
        .from("profiles")
        .update({ personal_link: v.slice(0, 300) })
        .eq("id", profile.id),
      ["profile"],
      "Saved",
    );
    setBusy(false);
    if (ok) {
      setTyped(null);
      if (v && profileSite(v)) onRead(v);
    }
  }

  const canRead = !changed && profileSite(profile.personal_link) !== null;

  return (
    <Panel className="flex flex-col gap-2">
      <span className="text-[17px] font-black text-(--bk-plum)">Your profile link</span>
      <p className="text-[15px] leading-snug text-(--bk-text)">
        Add your profile link so your assistant knows exactly how to reply for you. If clients ask,
        it can send them your profile too.
      </p>
      <form
        noValidate
        className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <input
          className={inputCls}
          type="url"
          inputMode="url"
          placeholder="https://"
          aria-label="Your profile link"
          value={link}
          onChange={(e) => setTyped(e.target.value)}
        />
        <Btn type="submit" size="md" className="h-12" disabled={busy || !changed}>
          Save link
        </Btn>
      </form>
      {canRead ? (
        <Btn
          variant="outline"
          size="md"
          disabled={reading}
          onClick={() => onRead(profile.personal_link)}
        >
          {reading ? "Reading your profile…" : "Fill in from my profile"}
        </Btn>
      ) : null}
    </Panel>
  );
}

/** "a, b and c". */
const joinList = (parts: string[]) =>
  parts.length <= 1
    ? (parts[0] ?? "")
    : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1] ?? ""}`;
const lengthList = (minutes: number[]) =>
  joinList(minutes.map((m) => (m === 60 ? "1 hour" : durationLabel(m))));

/** What reading the profile link found, ready to start a service or the extras with. */
function ProfileReadingPanel({
  reading,
  hasExtras,
  onStartService,
  onAddExtras,
  onClose,
}: {
  reading: ProfileReading;
  hasExtras: boolean;
  onStartService: () => void;
  onAddExtras: () => void;
  onClose: () => void;
}) {
  if (reading.status !== "found") {
    const text =
      reading.status === "unsupported"
        ? "We can fill in from Escorts and Babes profiles for now. Tick your services below."
        : reading.status === "nothing"
          ? "We couldn’t find any services or prices on that page. Tick yours below."
          : "We couldn’t read your profile just now. Try again later, or tick your services below.";
    return (
      <Panel className="flex flex-col gap-2">
        <p className="text-[15px] leading-snug text-(--bk-text)">{text}</p>
        <Btn variant="outline" size="sm" className="self-start" onClick={onClose}>
          OK
        </Btn>
      </Panel>
    );
  }
  const { items, prices, extras, otherLengths } = reading.found;
  const parts = [
    ...(items.length > 0 ? [`${items.length} ${items.length === 1 ? "service" : "services"}`] : []),
    ...(extras.length > 0 ? [`${extras.length} ${extras.length === 1 ? "extra" : "extras"}`] : []),
    ...(prices.length > 0 ? [`your prices for ${lengthList(prices.map((p) => p.minutes))}`] : []),
  ];
  return (
    <Panel className="flex flex-col gap-2 border-(--bk-pink) bg-(--bk-pink-soft)">
      <span className="text-[17px] font-black text-(--bk-plum)">From your profile</span>
      <p className="text-[15px] leading-snug text-(--bk-text)">
        We found {joinList(parts)}. Check them before you save: nothing changes until you do.
      </p>
      {otherLengths.length > 0 ? (
        <p className="text-[14px] leading-snug text-(--bk-muted)">
          Your prices for {lengthList(otherLengths)} aren’t brought in. Services here have 15 min,
          30 min and 1 hour.
        </p>
      ) : null}
      {items.length > 0 || prices.length > 0 ? (
        <Btn size="md" onClick={onStartService}>
          Start a service with these
        </Btn>
      ) : null}
      {extras.length > 0 ? (
        <Btn variant="soft" size="md" onClick={onAddExtras}>
          {hasExtras ? "Add these to my extras" : "Add the extras"}
        </Btn>
      ) : null}
      <Btn variant="outline" size="sm" className="self-start" onClick={onClose}>
        Not now
      </Btn>
    </Panel>
  );
}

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
  const names = summary.refs.map((r) => itemLabel(r, ownItems)).join(", ");
  const includedText = summary.base
    ? names
      ? `All of ${summary.base}, plus ${names}`
      : `Everything ${summary.base} includes`
    : names;
  const flagged = includedRefs(service).some((r) => itemFlagged(r, ownItems));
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
        {service.lengths.map((l) => (
          <p key={l.id} className="text-[16px] font-bold text-(--bk-ink)">
            {[
              durationLabel(l.minutes),
              ...(l.incall_price_cents != null ? [`${money(l.incall_price_cents)} incall`] : []),
              ...(l.outcall_price_cents != null ? [`${money(l.outcall_price_cents)} outcall`] : []),
            ].join(" · ")}
          </p>
        ))}
        {includedText ? (
          <p className="text-[15px] leading-snug text-(--bk-text)">
            <span className="font-extrabold text-(--bk-plum)">Includes </span>
            {includedText}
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

/** Pick extras from the list and type each one's price. They go with any service. */
function ExtrasEditor({
  profileId,
  extras,
  ownItems,
  onClose,
}: {
  profileId: string;
  extras: ExtraSetting[];
  ownItems: OwnItem[];
  onClose: () => void;
}) {
  const save = useSave();
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState(() =>
    extras.map((x) => ({ ref: x.ref, price: String(x.price_cents / 100) })),
  );

  function tick(ref: ItemRef, on: boolean) {
    setRows((rs) => {
      const rest = rs.filter((r) => !sameItem(r.ref, ref));
      return on
        ? [...rest, { ref, price: rs.find((r) => sameItem(r.ref, ref))?.price ?? "" }]
        : rest;
    });
  }

  async function submit() {
    if (rows.some((r) => !(r.price.trim() && Number(r.price) >= 0))) {
      return void toast.error("Give each extra its price.");
    }
    const list: ExtraSetting[] = rows
      .map((r) => ({ ref: r.ref, price_cents: toCents(r.price) }))
      .sort((a, b) => listOrder(a.ref) - listOrder(b.ref));
    setBusy(true);
    const ok = await save(
      supabase
        .from("profiles")
        .update({ extras: asJson(extrasJson(list)) })
        .eq("id", profileId),
      ["profile"],
      "Saved",
    );
    setBusy(false);
    if (ok) onClose();
  }

  return (
    <BottomSheet
      open
      onOpenChange={(o) => !o && onClose()}
      title="Add extras"
      description="Tick each extra you offer and type its price. Clients can add them to any service."
    >
      <ItemTicks
        ticked={rows.map((r) => r.ref)}
        onTick={tick}
        ownItems={ownItems}
        price={{
          of: (ref) => rows.find((r) => sameItem(r.ref, ref))?.price ?? "",
          onChange: (ref, value) =>
            setRows((rs) =>
              rs.map((r) => (sameItem(r.ref, ref) ? { ...r, price: dollars(value) } : r)),
            ),
        }}
      />
      <Btn disabled={busy} onClick={() => void submit()}>
        Save extras
      </Btn>
    </BottomSheet>
  );
}

/** The Extras box: one list of extras, each with its price, for every service. */
function ExtrasPanel({
  ownItems,
  editing,
  onEdit,
}: {
  ownItems: OwnItem[];
  /** The extras being changed, or null when the editor is shut. */
  editing: ExtraSetting[] | null;
  onEdit: (extras: ExtraSetting[] | null) => void;
}) {
  const { data: profile } = useProfile();
  if (!profile) return null;
  const extras = parseExtras(profile.extras);
  const flagged = extras.some((x) => itemFlagged(x.ref, ownItems));
  return (
    <Panel className="flex flex-col gap-2">
      <span className="text-[17px] font-black text-(--bk-plum)">Extras</span>
      {extras.length === 0 ? (
        <p className="text-[15px] leading-snug text-(--bk-muted)">
          None yet. Extras cost more on top of a service, and clients can add them to any service.
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {extras.map((x) => (
            <span
              key={itemId(x.ref)}
              className="rounded-full border border-(--bk-border-strong) px-3 py-1.5 text-[15px] font-bold text-(--bk-ink)"
            >
              {itemLabel(x.ref, ownItems)} +{money(x.price_cents)}
            </span>
          ))}
        </div>
      )}
      {flagged ? (
        <p className="text-[14px] leading-snug font-bold text-(--bk-orange-deep)">
          Items without protection are switched off for bookings in {blockedStatesText()}.
        </p>
      ) : null}
      <Btn variant="soft" size="md" onClick={() => onEdit(extras)}>
        <Plus className="size-4" /> {extras.length > 0 ? "Change extras" : "Add extras"}
      </Btn>
      {editing ? (
        <ExtrasEditor
          profileId={profile.id}
          extras={editing}
          ownItems={ownItems}
          onClose={() => onEdit(null)}
        />
      ) : null}
    </Panel>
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

/**
 * Who I see (scope 4.4): each client type is on or off, and "I won't see" in the user's own words.
 * The AI politely declines anyone switched off or described there, without saying why.
 */
function WhoISeePanel() {
  const { data: profile } = useProfile();
  const qc = useQueryClient();
  const save = useSave();
  const [typed, setTyped] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!profile) return null;
  const who = parseWhoISee(profile.who_i_see);
  const saved = parseWontSee(profile.who_i_see);
  const wontSee = typed ?? saved;

  async function saveWontSee() {
    if (!profile) return;
    setBusy(true);
    const ok = await save(
      supabase
        .from("profiles")
        .update({
          who_i_see: asJson(
            withWhoISee(profile.who_i_see, { wont_see: wontSee.trim().slice(0, WONT_SEE_MAX) }),
          ),
        })
        .eq("id", profile.id),
      ["profile"],
      "Saved",
    );
    setBusy(false);
    if (ok) setTyped(null);
  }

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
                .update({ who_i_see: asJson(withWhoISee(profile.who_i_see, { [t.key]: v })) })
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
      <form
        className="flex flex-col gap-2 pt-3"
        onSubmit={(e) => {
          e.preventDefault();
          void saveWontSee();
        }}
      >
        <Field
          label="I won’t see"
          hint="Type anyone else you don’t see. Your AI politely says no, without giving the reason."
        >
          <textarea
            className={areaCls}
            aria-label="I won’t see"
            rows={2}
            maxLength={WONT_SEE_MAX}
            placeholder="e.g. under 25s"
            value={wontSee}
            onChange={(e) => setTyped(e.target.value)}
          />
        </Field>
        <Btn type="submit" size="md" disabled={busy || wontSee.trim() === saved}>
          Save
        </Btn>
      </form>
    </Panel>
  );
}

/**
 * The Services screen and setup step 4: the profile link, the note, each service, extras, fees and
 * who the user sees.
 */
export function ServicesEditor() {
  const { services, ownItems, fees, isLoading } = useServiceSetup();
  const { data: profile } = useProfile();
  const read = useServerFn(importProfile);
  const [draft, setDraft] = useState<ServiceDraft | null>(null);
  const [editingExtras, setEditingExtras] = useState<ExtraSetting[] | null>(null);
  const [reading, setReading] = useState<ProfileReading | null>(null);
  const [busyReading, setBusyReading] = useState(false);
  const list = services ?? [];
  const canAdd = SERVICE_TYPES.some((t) => !list.some((s) => s.name === t));
  const savedExtras = parseExtras(profile?.extras);

  async function readLink(link: string) {
    setBusyReading(true);
    try {
      setReading(await read({ data: { link } }));
    } catch (error) {
      console.error(error);
      setReading({ status: "unreadable" });
    } finally {
      setBusyReading(false);
    }
  }

  function startFromProfile() {
    if (reading?.status !== "found") return;
    const { items, prices } = reading.found;
    const blank = blankService();
    setDraft({
      ...blank,
      included: items.map((key) => ({ key })),
      prices: blank.prices.map((row) => {
        const p = prices.find((x) => x.minutes === row.minutes);
        return p
          ? { ...row, incall: dollarsText(p.incall_cents), outcall: dollarsText(p.outcall_cents) }
          : row;
      }),
    });
  }

  function addExtrasFromProfile() {
    if (reading?.status !== "found") return;
    const found = reading.found.extras
      .map((x): ExtraSetting => ({ ref: { key: x.key }, price_cents: x.price_cents }))
      .filter((x) => !savedExtras.some((s) => sameItem(s.ref, x.ref)));
    setEditingExtras([...savedExtras, ...found]);
  }

  return (
    <div className="flex flex-col gap-3">
      <ProfileLinkPanel reading={busyReading} onRead={(link) => void readLink(link)} />
      {reading ? (
        <ProfileReadingPanel
          reading={reading}
          hasExtras={savedExtras.length > 0}
          onStartService={startFromProfile}
          onAddExtras={addExtrasFromProfile}
          onClose={() => setReading(null)}
        />
      ) : null}
      <ServicesNote />
      {isLoading ? <p className="text-(--bk-muted)">Loading…</p> : null}
      {services?.length === 0 ? (
        <Panel className="text-[16px] leading-snug text-(--bk-text)">
          {profile?.personal_link
            ? "No services yet. Until you add one, your AI offers your free times and answers questions about services and prices from your profile link above. Anything it can’t answer, it passes to you."
            : "No services yet. Until you add one, your AI offers your free times and passes questions about services and prices to you. Adding your profile link above helps it answer them."}
        </Panel>
      ) : null}
      {list.map((s) => (
        <ServiceCard
          key={s.id}
          service={s}
          all={list}
          ownItems={ownItems}
          onOpen={() => setDraft(draftFrom(s))}
        />
      ))}
      {canAdd && services ? (
        <Btn variant="soft" onClick={() => setDraft(blankService(list[list.length - 1]))}>
          <Plus className="size-5" /> {list.length > 0 ? "Add another service" : "Add a service"}
        </Btn>
      ) : null}
      <ExtrasPanel ownItems={ownItems} editing={editingExtras} onEdit={setEditingExtras} />
      <FeesPanel fees={fees} />
      <WhoISeePanel />

      {draft ? (
        <ServiceBuilder
          draft={draft}
          onDraftChange={setDraft}
          services={list}
          ownItems={ownItems}
          onClose={() => setDraft(null)}
        />
      ) : null}
    </div>
  );
}

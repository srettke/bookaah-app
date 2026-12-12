import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, Check } from "lucide-react";
import { toast } from "sonner";

import { Btn, Field, inputCls, PageTitle, Panel } from "@/components/app/ui";
import { supabase } from "@/integrations/supabase/client";
import { useAccount, useClients, useProfile, useWorkPeriods } from "@/hooks/use-app-data";
import {
  fileKind,
  importPlan,
  mergeReadings,
  readContactsFile,
  TextBackupReader,
  type FoundNumber,
  type Reading,
} from "@/lib/client-import";
import { readScreenshots } from "@/lib/client-import.functions";
import { placesOf } from "@/lib/client-filters";
import { formatPhone } from "@/lib/phone";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/app/clients_/import")({
  head: () => ({ meta: [{ title: "Import clients — Bookaah" }] }),
  component: ImportClients,
});

/** Shrinks a screenshot on the phone before it's sent, so it uploads fast. */
async function shrink(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1000 / bitmap.width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.82);
}

async function readBackupFile(file: File, onProgress: (n: number) => void): Promise<Reading> {
  const reader = new TextBackupReader();
  const stream = file.stream().pipeThrough(new TextDecoderStream()).getReader();
  for (;;) {
    const { done, value } = await stream.read();
    if (done) break;
    reader.push(value);
    onProgress(reader.messages);
  }
  return reader.done();
}

function shortDate(iso: string | null): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-AU", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function detail(f: FoundNumber): string {
  const bits: string[] = [];
  if (f.texts > 0) bits.push(`${f.texts} ${f.texts === 1 ? "text" : "texts"}`);
  if (f.lastAt) bits.push(`last ${shortDate(f.lastAt)}`);
  if (bits.length === 0)
    bits.push(f.sources.includes("contacts") ? "From contacts" : "From a screenshot");
  return bits.join(" · ");
}

export function ImportClients() {
  const { data: profile } = useProfile();
  const { data: account } = useAccount();
  const { data: clients } = useClients();
  const { data: periods } = useWorkPeriods();
  const qc = useQueryClient();
  const read = useServerFn(readScreenshots);

  const [readings, setReadings] = useState<Reading[]>([]);
  const [existing, setExisting] = useState<string[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [unticked, setUnticked] = useState<Set<string>>(new Set());
  const [place, setPlace] = useState("");
  const [saving, setSaving] = useState(false);
  const [imported, setImported] = useState<{ count: number; place: string } | null>(null);

  const found = useMemo(() => mergeReadings(readings), [readings]);
  const plan = useMemo(
    () => importPlan(found, existing ?? [], [profile?.primary_mobile, account?.bookaah_number]),
    [found, existing, profile?.primary_mobile, account?.bookaah_number],
  );
  const chosen = plan.fresh.filter((f) => !unticked.has(f.phone));
  const places = placesOf(periods, clients);

  async function loadExisting() {
    if (existing) return;
    const { data, error } = await supabase.from("clients").select("phone").limit(20000);
    if (error) console.error(error.message);
    setExisting((data ?? []).map((c) => c.phone));
  }

  async function addFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setImported(null);
    void loadExisting();
    const images: File[] = [];
    const more: Reading[] = [];
    let unknown = 0;
    try {
      for (const file of Array.from(files)) {
        const head = await file.slice(0, 400).text();
        const kind = fileKind(file.name, head);
        if (kind === "contacts") {
          setBusy("Reading your contacts…");
          more.push(readContactsFile(await file.text()));
        } else if (kind === "texts") {
          setBusy("Reading your text history…");
          more.push(
            await readBackupFile(file, (n) =>
              setBusy(`Reading your text history… ${n.toLocaleString("en-AU")} messages`),
            ),
          );
        } else if (kind === "image") {
          images.push(file);
        } else {
          unknown += 1;
        }
      }
      for (let i = 0; i < images.length; i += 3) {
        setBusy(`Reading screenshots… ${Math.min(i + 3, images.length)} of ${images.length}`);
        const batch = await Promise.all(images.slice(i, i + 3).map(shrink));
        const answer = await read({ data: { images: batch } });
        if (!answer.ok) {
          toast.error("Your AI couldn’t read those screenshots. Please try again.");
          break;
        }
        more.push({ found: answer.found, skipped: answer.skipped });
      }
    } catch (e) {
      console.error(e);
      toast.error("That file couldn’t be read. Check it’s the right one and try again.");
    } finally {
      setBusy(null);
    }
    if (unknown > 0) toast.error("Some files weren’t contacts, a text backup or screenshots.");
    const total = more.reduce((n, r) => n + r.found.length, 0);
    if (more.length > 0 && total === 0)
      toast.error("No Australian mobile numbers were found in that.");
    setReadings((r) => [...r, ...more]);
  }

  async function importChosen() {
    if (chosen.length === 0) return;
    setSaving(true);
    const where = place.trim().slice(0, 60);
    let count = 0;
    try {
      for (let i = 0; i < chosen.length; i += 200) {
        const rows = chosen
          .slice(i, i + 200)
          .map((f) => ({ phone: f.phone, nickname: f.name, location: where }));
        const { error } = await supabase
          .from("clients")
          .upsert(rows, { onConflict: "user_id,phone", ignoreDuplicates: true });
        if (error) throw new Error(error.message);
        count += rows.length;
      }
    } catch (e) {
      console.error(e);
      toast.error(
        count > 0
          ? `${count} imported, then it stopped. Please try again for the rest.`
          : "That didn’t save. Please try again.",
      );
    }
    setSaving(false);
    if (count > 0) {
      await qc.invalidateQueries({ queryKey: ["clients"] });
      setExisting((e) => [...(e ?? []), ...chosen.slice(0, count).map((f) => f.phone)]);
      setImported({ count, place: where });
      setReadings([]);
      setUnticked(new Set());
      toast.success(`${count} ${count === 1 ? "client" : "clients"} imported`);
    }
  }

  const toggle = (phone: string) =>
    setUnticked((s) => {
      const next = new Set(s);
      if (next.has(phone)) next.delete(phone);
      else next.add(phone);
      return next;
    });

  return (
    <>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
        <Link
          to="/app/clients"
          aria-label="Back to Clients"
          className="grid size-11 place-items-center rounded-full bg-(--bk-white) text-(--bk-plum)"
        >
          <ArrowLeft className="size-5" />
        </Link>
        <PageTitle title="Import clients" />
      </div>
      <p className="text-[16px] leading-snug text-(--bk-text)">
        Bring in the numbers from your work phone. Nothing is texted to anyone: they’re just added
        to your clients, ready for group texts. Numbers you already have are left alone.
      </p>

      {imported ? (
        <Panel className="flex flex-col gap-3 border-(--bk-green-border) bg-(--bk-green-soft)">
          <p className="text-[17px] leading-snug font-extrabold text-(--bk-green-deep)">
            {imported.count} {imported.count === 1 ? "client" : "clients"} imported
            {imported.place ? ` as ${imported.place}` : ""}.
          </p>
          <div className="flex flex-wrap gap-2">
            <Link
              to="/app/clients"
              className="flex h-11 items-center rounded-xl border border-(--bk-border-strong) bg-(--bk-white) px-4 text-[16px] font-extrabold text-(--bk-plum)"
            >
              See your clients
            </Link>
            <Link
              to="/app/bulk"
              search={imported.place ? { where: imported.place } : {}}
              className="flex h-11 items-center rounded-xl bg-(--bk-pink) px-4 text-[16px] font-extrabold text-(--bk-white)"
            >
              Message them
            </Link>
          </div>
        </Panel>
      ) : null}

      <Way
        title="Your contacts"
        badge="iPhone and Android · best"
        accept=".vcf,text/vcard,text/x-vcard"
        button="Choose contacts file"
        disabled={busy !== null}
        onFiles={addFiles}
        steps={[
          <>
            <strong>iPhone:</strong> open Contacts, tap <strong>Lists</strong> (top left), press and
            hold <strong>All Contacts</strong>, tap <strong>Export</strong>, then{" "}
            <strong>Save to Files</strong>.
          </>,
          <>
            <strong>Android:</strong> open Contacts, tap <strong>Fix &amp; manage</strong>, then{" "}
            <strong>Export to file</strong>.
          </>,
          <>Then tap the button below and pick the file (it ends in .vcf).</>,
        ]}
      />

      <Way
        title="Your text history"
        badge="Android only · gets everyone who’s texted"
        accept=".xml,text/xml,application/xml"
        button="Choose text backup"
        disabled={busy !== null}
        onFiles={addFiles}
        steps={[
          <>
            Install <strong>SMS Backup &amp; Restore</strong> (free) from the Google Play Store.
          </>,
          <>
            Open it, tap <strong>Back up</strong>, choose <strong>Messages</strong> only and save it
            on your phone.
          </>,
          <>Then tap the button below and pick the backup (it ends in .xml).</>,
        ]}
      />

      <Way
        title="Screenshots"
        badge="Any phone · for numbers you never saved"
        accept="image/*"
        multiple
        button="Choose screenshots"
        disabled={busy !== null}
        onFiles={addFiles}
        steps={[
          <>Open Messages and screenshot your list of conversations. Scroll down and repeat.</>,
          <>
            Tap the button below and pick them all. Your AI reads the numbers; the pictures aren’t
            kept.
          </>,
          <>Saved contacts show as names, not numbers, so use your contacts file for those.</>,
        ]}
      />

      {busy ? (
        <p className="rounded-2xl bg-(--bk-lilac) px-4 py-3 text-[16px] font-bold text-(--bk-plum)">
          {busy}
        </p>
      ) : null}

      {found.length > 0 ? (
        <Panel className="flex flex-col gap-3">
          <h2 className="text-[19px] font-black text-(--bk-plum)">
            {plan.fresh.length} new {plan.fresh.length === 1 ? "number" : "numbers"} found
          </h2>
          {plan.already > 0 ? (
            <p className="text-[15px] text-(--bk-muted)">
              {plan.already} {plan.already === 1 ? "is" : "are"} already in your clients.
            </p>
          ) : null}
          {plan.fresh.length > 0 ? (
            <>
              <Field label="Where are these clients?">
                <input
                  className={inputCls}
                  list="import-places"
                  value={place}
                  maxLength={60}
                  placeholder="e.g. Melbourne"
                  onChange={(e) => setPlace(e.target.value)}
                />
                <datalist id="import-places">
                  {places.map((p) => (
                    <option key={p} value={p} />
                  ))}
                </datalist>
              </Field>
              <p className="-mt-1 text-[14px] leading-snug text-(--bk-muted)">
                Leave it empty to use where you’re working today. You can change any client’s place
                later.
              </p>
              <div className="flex gap-2">
                <Btn size="sm" variant="outline" onClick={() => setUnticked(new Set())}>
                  Tick all
                </Btn>
                <Btn
                  size="sm"
                  variant="outline"
                  onClick={() => setUnticked(new Set(plan.fresh.map((f) => f.phone)))}
                >
                  Untick all
                </Btn>
              </div>
              <ul className="flex max-h-[420px] flex-col overflow-y-auto rounded-2xl border border-(--bk-hairline)">
                {plan.fresh.map((f) => {
                  const on = !unticked.has(f.phone);
                  return (
                    <li key={f.phone} className="border-b border-(--bk-hairline) last:border-0">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={on}
                        onClick={() => toggle(f.phone)}
                        className="grid w-full grid-cols-[auto_minmax(0,1fr)] items-center gap-3 px-3 py-2.5 text-left"
                      >
                        <span
                          className={cn(
                            "grid size-6 place-items-center rounded-md border-2",
                            on
                              ? "border-(--bk-pink) bg-(--bk-pink) text-(--bk-white)"
                              : "border-(--bk-border-strong)",
                          )}
                        >
                          {on ? <Check className="size-4" /> : null}
                        </span>
                        <span className="flex min-w-0 flex-col">
                          <span className="truncate text-[16px] font-extrabold text-(--bk-plum)">
                            {f.name || formatPhone(f.phone)}
                          </span>
                          <span className="truncate text-[13px] text-(--bk-muted)">
                            {f.name ? `${formatPhone(f.phone)} · ` : ""}
                            {detail(f)}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              <Btn onClick={() => void importChosen()} disabled={saving || chosen.length === 0}>
                {saving
                  ? "Importing…"
                  : `Import ${chosen.length} ${chosen.length === 1 ? "client" : "clients"}`}
              </Btn>
            </>
          ) : null}
        </Panel>
      ) : null}
    </>
  );
}

function Way({
  title,
  badge,
  steps,
  accept,
  multiple,
  button,
  disabled,
  onFiles,
}: {
  title: string;
  badge: string;
  steps: ReactNode[];
  accept: string;
  multiple?: boolean;
  button: string;
  disabled: boolean;
  onFiles: (files: FileList | null) => Promise<void>;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <Panel className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 className="text-[19px] font-black text-(--bk-plum)">{title}</h2>
        <span className="text-[14px] font-bold text-(--bk-pink-deep)">{badge}</span>
      </div>
      <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-[15px] leading-snug text-(--bk-text)">
        {steps.map((s, i) => (
          <li key={i}>{s}</li>
        ))}
      </ol>
      <input
        ref={input}
        type="file"
        accept={accept}
        multiple={multiple}
        className="hidden"
        onChange={(e) => {
          void onFiles(e.target.files).finally(() => {
            if (input.current) input.current.value = "";
          });
        }}
      />
      <Btn variant="soft" disabled={disabled} onClick={() => input.current?.click()}>
        {button}
      </Btn>
    </Panel>
  );
}

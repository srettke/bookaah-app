import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Fragment, useMemo, useRef, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";

import {
  areaCls,
  BottomSheet,
  Btn,
  Field,
  inputCls,
  PageTitle,
  Panel,
  ToggleRow,
} from "@/components/app/ui";
import { Switch } from "@/components/ui/switch";
import { creditsFor } from "@/lib/credits";
import { formatPhone } from "@/lib/phone";
import {
  DEFAULT_FIRST_MESSAGE,
  firstMessageFor,
  readLeadList,
  STATUS_LABEL,
  type LeadRow,
  type LeadStatus,
  TRIAL_MESSAGES,
  trialResults,
} from "@/lib/sales";
import {
  deleteSalesLead,
  importSalesLeads,
  queueFirstMessages,
  salesAccess,
  salesLeads,
  salesThread,
  sendSalesReply,
  setSalesAi,
  customersWaiting,
  issueNumberFor,
  testOwnerEmail,
  textMeTrialMessages,
  unqueueFirstMessages,
  type SalesLead,
} from "@/lib/sales.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/app/sales")({
  head: () => ({ meta: [{ title: "Sales — Bookaah" }] }),
  component: SalesScreen,
});

const FILTERS: { key: string; label: string; statuses: LeadStatus[] }[] = [
  { key: "needs", label: "Needs you", statuses: ["handover"] },
  { key: "talking", label: "Talking", statuses: ["replied", "interested"] },
  { key: "texted", label: "Texted", statuses: ["sent", "queued"] },
  { key: "new", label: "Not texted", statuses: ["new", "failed"] },
  { key: "done", label: "Signed up", statuses: ["signed_up"] },
  { key: "out", label: "Out", statuses: ["not_interested", "opted_out"] },
];

const STATUS_TONE: Partial<Record<LeadStatus, string>> = {
  handover: "bg-(--bk-red-soft) text-(--bk-red-deep)",
  interested: "bg-(--bk-green-soft) text-(--bk-green-deep)",
  signed_up: "bg-(--bk-green) text-(--bk-white)",
  opted_out: "bg-(--bk-grey-soft) text-(--bk-muted)",
  not_interested: "bg-(--bk-grey-soft) text-(--bk-muted)",
  failed: "bg-(--bk-red-soft) text-(--bk-red-deep)",
};

function SalesScreen() {
  const access = useServerFn(salesAccess);
  const { data: allowed, isLoading } = useQuery({
    queryKey: ["sales-access"],
    queryFn: () => access(),
    staleTime: 10 * 60 * 1000,
  });
  if (isLoading) return <p className="text-(--bk-muted)">Loading…</p>;
  if (!allowed?.allowed) return <p className="text-(--bk-muted)">This page isn’t available.</p>;
  return <SalesArea number={allowed.number} />;
}

function SalesArea({ number }: { number: string }) {
  const qc = useQueryClient();
  const list = useServerFn(salesLeads);
  const importLeads = useServerFn(importSalesLeads);
  const queue = useServerFn(queueFirstMessages);
  const unqueue = useServerFn(unqueueFirstMessages);
  const testEmail = useServerFn(testOwnerEmail);
  const textTrials = useServerFn(textMeTrialMessages);
  const { data: leads } = useQuery({
    queryKey: ["sales-leads"],
    queryFn: () => list(),
    refetchInterval: 15_000,
  });
  const [filter, setFilter] = useState("needs");
  const [open, setOpen] = useState<SalesLead | null>(null);
  const [pasted, setPasted] = useState("");
  const [source, setSource] = useState("");
  const [fileRows, setFileRows] = useState<LeadRow[] | null>(null);
  const [template, setTemplate] = useState(DEFAULT_FIRST_MESSAGE);
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const f of FILTERS)
      c[f.key] = (leads ?? []).filter((l) => f.statuses.includes(l.status as LeadStatus)).length;
    return c;
  }, [leads]);
  const shown = (leads ?? []).filter((l) =>
    (FILTERS.find((f) => f.key === filter)?.statuses ?? []).includes(l.status as LeadStatus),
  );
  const waiting = (leads ?? []).filter((l) => l.status === "queued").length;
  const trial = useMemo(() => trialResults(leads ?? []), [leads]);
  const untexted = (leads ?? []).filter((l) => l.status === "new" || l.status === "failed");

  const preview = useMemo(
    () => (fileRows ? { rows: fileRows, skipped: 0 } : readLeadList(pasted, source)),
    [fileRows, pasted, source],
  );
  const sample = firstMessageFor(template, "Mia");
  const refresh = () => qc.invalidateQueries({ queryKey: ["sales-leads"] });

  async function addPeople() {
    if (!source.trim()) return void toast.error("Say where they agreed to hear from you.");
    const rows = preview.rows.map((r) => ({ ...r, source: r.source || source.trim() }));
    if (rows.length === 0) return void toast.error("No Australian mobiles found in that.");
    setBusy(true);
    try {
      let added = 0;
      for (let i = 0; i < rows.length; i += 500) {
        added += (await importLeads({ data: { rows: rows.slice(i, i + 500) } })).added;
      }
      toast.success(
        `${added} added${rows.length > added ? `, ${rows.length - added} already on the list` : ""}`,
      );
      setPasted("");
      setFileRows(null);
      setFilter("new");
      await refresh();
    } catch (e) {
      console.error(e);
      toast.error("That didn’t save. Please try again.");
    }
    setBusy(false);
  }

  async function startTexting(trial = false) {
    if (untexted.length === 0) return;
    setBusy(true);
    try {
      const ids = untexted.map((l) => l.id);
      let queued = 0;
      for (let i = 0; i < ids.length; i += 500) {
        queued += (await queue({ data: { leadIds: ids.slice(i, i + 500), template, trial } }))
          .queued;
      }
      toast.success(`${queued} queued. They go out within a minute.`);
      setFilter("texted");
      await refresh();
    } catch (e) {
      console.error(e);
      toast.error("That didn’t start. Please try again.");
    }
    setBusy(false);
  }

  return (
    <>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
        <Link
          to="/app/settings"
          aria-label="Back to Settings"
          className="grid size-11 place-items-center rounded-full bg-(--bk-white) text-(--bk-plum)"
        >
          <ArrowLeft className="size-5" />
        </Link>
        <PageTitle title="Sales" />
      </div>
      <p className="text-[15px] leading-snug text-(--bk-text)">
        Only you can see this. Texts come from {formatPhone(number)} and are paid from your Mobile
        Message balance. Only add people who agreed to hear from you.
      </p>
      <Link
        to="/app/sales/report"
        className="flex h-12 items-center justify-center rounded-full bg-(--bk-plum) px-4 text-[16px] font-extrabold text-(--bk-white)"
      >
        Sales report
      </Link>
      <WaitingForNumber />
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            const { sent } = await testEmail();
            if (sent) toast.success("Test email sent to info@bookaah.com.");
            else toast.error("The test email didn’t send.");
          } catch {
            toast.error("The test email didn’t send.");
          }
          setBusy(false);
        }}
        className="h-11 self-start rounded-full border border-(--bk-border-strong) bg-(--bk-white) px-4 text-[15px] font-extrabold text-(--bk-plum)"
      >
        Send a test sign-up email
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            const { sent, total } = await textTrials();
            if (sent === total) toast.success(`All ${total} trial messages texted to your mobile.`);
            else toast.error(`${sent} of ${total} trial messages went. Please try again.`);
          } catch {
            toast.error("The trial messages didn’t send.");
          }
          setBusy(false);
        }}
        className="h-11 self-start rounded-full border border-(--bk-border-strong) bg-(--bk-white) px-4 text-[15px] font-extrabold text-(--bk-plum)"
      >
        Text me the 5 trial messages
      </button>

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilter(f.key)}
            className={cn(
              "h-10 rounded-full px-4 text-[15px] font-extrabold",
              filter === f.key
                ? "bg-(--bk-plum) text-(--bk-white)"
                : "border border-(--bk-border-strong) bg-(--bk-white) text-(--bk-plum)",
            )}
          >
            {f.label} {counts[f.key] ?? 0}
          </button>
        ))}
      </div>

      <Panel className="flex flex-col gap-1 p-2">
        {shown.length === 0 ? (
          <p className="p-3 text-[15px] text-(--bk-muted)">No one here.</p>
        ) : (
          shown.slice(0, 300).map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => setOpen(l)}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-(--bk-tint)"
            >
              <span className="flex min-w-0 flex-col">
                <span className="flex items-center gap-2 truncate text-[16px] font-extrabold text-(--bk-plum)">
                  {l.unread ? (
                    <span className="size-2.5 shrink-0 rounded-full bg-(--bk-pink)" />
                  ) : null}
                  {l.name || formatPhone(l.phone)}
                </span>
                <span className="truncate text-[13px] text-(--bk-muted)">
                  {l.name ? `${formatPhone(l.phone)} · ` : ""}
                  {l.source}
                </span>
              </span>
              <span
                className={cn(
                  "rounded-full px-2.5 py-1 text-[12px] font-extrabold",
                  STATUS_TONE[l.status as LeadStatus] ?? "bg-(--bk-lilac) text-(--bk-plum)",
                )}
              >
                {STATUS_LABEL[l.status as LeadStatus] ?? l.status}
              </span>
            </button>
          ))
        )}
      </Panel>

      <Panel className="flex flex-col gap-3">
        <h2 className="text-[19px] font-black text-(--bk-plum)">First message</h2>
        <textarea
          className={cn(areaCls, "min-h-36")}
          value={template}
          maxLength={640}
          onChange={(e) => setTemplate(e.target.value)}
          aria-label="First message"
        />
        <p className="text-[13px] leading-snug text-(--bk-muted)">
          {"{name}"} becomes their first name. “Reply STOP to opt out” is always kept. About{" "}
          {creditsFor(sample)} {creditsFor(sample) === 1 ? "text" : "texts"} each.
        </p>
        <p className="rounded-xl bg-(--bk-tint) p-3 text-[14px] leading-snug text-(--bk-text)">
          {sample}
        </p>
        {waiting > 0 ? (
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
            <p className="text-[15px] font-bold text-(--bk-plum)">
              Sending now: {waiting} waiting.
            </p>
            <Btn
              size="sm"
              variant="outline"
              onClick={() =>
                void unqueue().then((r) => {
                  toast(`${r.stopped} stopped`);
                  return refresh();
                })
              }
            >
              Stop
            </Btn>
          </div>
        ) : null}
        <Btn disabled={busy || untexted.length === 0} onClick={() => void startTexting()}>
          {untexted.length === 0
            ? "Everyone has been texted"
            : `Text ${untexted.length} ${untexted.length === 1 ? "person" : "people"} not texted yet`}
        </Btn>
        {untexted.length > 0 ? (
          <Btn variant="outline" disabled={busy} onClick={() => void startTexting(true)}>
            {`Trial instead: share ${untexted.length} across the ${TRIAL_MESSAGES.length} trial messages`}
          </Btn>
        ) : null}
      </Panel>

      {trial.some((t) => t.people > 0) ? (
        <Panel className="flex flex-col gap-3">
          <h2 className="text-[19px] font-black text-(--bk-plum)">Trial results</h2>
          <div className="grid grid-cols-[minmax(0,1fr)_repeat(6,auto)] gap-x-2.5 gap-y-2 text-[13px]">
            <span className="font-extrabold text-(--bk-muted)">Message</span>
            <span className="font-extrabold text-(--bk-muted)">Sent</span>
            <span className="font-extrabold text-(--bk-muted)">Tapped</span>
            <span className="font-extrabold text-(--bk-muted)">Replied</span>
            <span className="font-extrabold text-(--bk-muted)">Joined</span>
            <span className="font-extrabold text-(--bk-muted)">Paid</span>
            <span className="font-extrabold text-(--bk-muted)">STOP</span>
            {trial.map((t) => (
              <Fragment key={t.key}>
                <span className="font-bold text-(--bk-plum)">{t.label}</span>
                <span className="text-right">
                  {t.texted}/{t.people}
                </span>
                <span className="text-right">{t.clicked}</span>
                <span className="text-right">{t.replied}</span>
                <span className="text-right">{t.signedUp}</span>
                <span className="text-right font-extrabold text-(--bk-green-deep)">{t.paid}</span>
                <span className="text-right">{t.optedOut}</span>
              </Fragment>
            ))}
          </div>
        </Panel>
      ) : null}

      <Panel className="flex flex-col gap-3">
        <h2 className="text-[19px] font-black text-(--bk-plum)">Add people</h2>
        <Field label="Where did they agree to hear from you?">
          <input
            className={inputCls}
            value={source}
            maxLength={200}
            placeholder="e.g. Said yes on the phone, Dec 2026"
            onChange={(e) => setSource(e.target.value)}
          />
        </Field>
        <textarea
          className={cn(areaCls, "min-h-28")}
          value={pasted}
          onChange={(e) => {
            setFileRows(null);
            setPasted(e.target.value);
          }}
          placeholder={"Paste a list, one per line:\nMia, 0412 345 678\nSarah, 0423 456 789"}
          aria-label="List of people"
        />
        <input
          ref={fileInput}
          type="file"
          accept=".csv,.txt,.vcf,text/csv,text/plain,text/vcard"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            void f.text().then((t) => {
              const r = readLeadList(t, source);
              setFileRows(r.rows);
              setPasted("");
              toast(
                `${r.rows.length} found in ${f.name}${r.skipped ? `, ${r.skipped} skipped` : ""}`,
              );
              if (fileInput.current) fileInput.current.value = "";
            });
          }}
        />
        <div className="flex flex-wrap gap-2">
          <Btn size="md" variant="outline" onClick={() => fileInput.current?.click()}>
            Choose a spreadsheet (CSV) or contacts file
          </Btn>
        </div>
        <Btn disabled={busy || preview.rows.length === 0} onClick={() => void addPeople()}>
          {preview.rows.length === 0
            ? "Add people"
            : `Add ${preview.rows.length} ${preview.rows.length === 1 ? "person" : "people"}`}
        </Btn>
        <p className="text-[13px] leading-snug text-(--bk-muted)">
          A spreadsheet needs a column called Mobile (or Phone), and can have Name and Source. Save
          it as CSV. Adding never texts anyone.
        </p>
      </Panel>

      <LeadSheet lead={open} onClose={() => setOpen(null)} onChanged={refresh} />
    </>
  );
}

function LeadSheet({
  lead,
  onClose,
  onChanged,
}: {
  lead: SalesLead | null;
  onClose: () => void;
  onChanged: () => Promise<void>;
}) {
  const thread = useServerFn(salesThread);
  const send = useServerFn(sendSalesReply);
  const setAi = useServerFn(setSalesAi);
  const remove = useServerFn(deleteSalesLead);
  const [draft, setDraft] = useState("");
  const [ai, setAiState] = useState<boolean | null>(null);
  const { data: messages, refetch } = useQuery({
    queryKey: ["sales-thread", lead?.id],
    queryFn: () => thread({ data: { leadId: lead?.id ?? "" } }),
    enabled: Boolean(lead),
    refetchInterval: 10_000,
  });
  if (!lead) return null;
  const aiOn = ai ?? lead.ai_on;

  return (
    <BottomSheet
      open={Boolean(lead)}
      onOpenChange={(o) => {
        if (!o) {
          setAiState(null);
          setDraft("");
          onClose();
          void onChanged();
        }
      }}
      title={lead.name || formatPhone(lead.phone)}
      description={`${formatPhone(lead.phone)} · ${STATUS_LABEL[lead.status as LeadStatus] ?? lead.status} · ${lead.source}`}
    >
      <ToggleRow
        label="Sales AI replies"
        hint={
          lead.status === "opted_out"
            ? "They replied STOP, so nothing more is sent."
            : "Off when it has handed them to you. Switch it back on to let it carry on."
        }
      >
        <Switch
          aria-label="Sales AI replies"
          checked={aiOn}
          disabled={lead.status === "opted_out"}
          onCheckedChange={(v) => {
            setAiState(v);
            void setAi({ data: { leadId: lead.id, on: v } });
          }}
        />
      </ToggleRow>
      <div className="flex max-h-[45dvh] flex-col gap-2 overflow-y-auto rounded-2xl bg-(--bk-tint) p-3">
        {(messages ?? []).length === 0 ? (
          <p className="text-[14px] text-(--bk-muted)">No texts yet.</p>
        ) : (
          (messages ?? []).map((m) => (
            <div
              key={m.id}
              className={cn(
                "max-w-[85%] rounded-2xl px-3 py-2 text-[15px] leading-snug",
                m.direction === "in"
                  ? "self-start bg-(--bk-white) text-(--bk-ink)"
                  : "self-end bg-(--bk-plum) text-(--bk-white)",
              )}
            >
              {m.body}
              <span className="mt-1 block text-[11px] opacity-70">
                {m.direction === "out" ? (m.author === "ai" ? "Sales AI" : "You") : "Them"}
                {m.delivery === "failed" ? " · didn’t send" : ""} ·{" "}
                {new Date(m.created_at).toLocaleString("en-AU", {
                  day: "numeric",
                  month: "short",
                  hour: "numeric",
                  minute: "2-digit",
                })}
              </span>
            </div>
          ))
        )}
      </div>
      {lead.status !== "opted_out" ? (
        <>
          <textarea
            className={cn(areaCls, "min-h-20")}
            value={draft}
            maxLength={640}
            placeholder="Text them yourself"
            onChange={(e) => setDraft(e.target.value)}
            aria-label="Your text"
          />
          <Btn
            disabled={!draft.trim()}
            onClick={() =>
              void send({ data: { leadId: lead.id, body: draft } }).then((r) => {
                if (r.ok) {
                  setDraft("");
                  toast.success("Sent");
                } else toast.error("That didn’t send.");
                return refetch();
              })
            }
          >
            Send
          </Btn>
        </>
      ) : null}
      <Btn
        variant="danger"
        size="md"
        onClick={() =>
          void remove({ data: { leadId: lead.id } }).then(() => {
            toast("Taken off the list");
            onClose();
            return onChanged();
          })
        }
      >
        Take off the list
      </Btn>
    </BottomSheet>
  );
}

/** Paid sign-ups without a number yet, each with a button to order it (owner's request). */
function WaitingForNumber() {
  const list = useServerFn(customersWaiting);
  const issue = useServerFn(issueNumberFor);
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ["sales-waiting"], queryFn: () => list() });
  const [busy, setBusy] = useState<string | null>(null);
  if (!data?.length) return null;
  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-(--bk-border-strong) bg-(--bk-white) p-3">
      <p className="text-[16px] font-extrabold text-(--bk-plum)">Paid, waiting for a number</p>
      {data.map((c) => (
        <div key={c.userId} className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-[15px] font-bold text-(--bk-text)">
              {c.name || "No name"} · {formatPhone(c.mobile)}
            </p>
            <p className="text-[13px] text-(--bk-muted)">
              {c.status === "failed" ? `Failed: ${c.error ?? "unknown"}` : c.status}
            </p>
          </div>
          <button
            type="button"
            disabled={busy !== null}
            onClick={async () => {
              setBusy(c.userId);
              try {
                const r = await issue({ data: { userId: c.userId } });
                if (r.status === "active" && r.number) {
                  toast.success(`Number issued: ${formatPhone(r.number)}. She's been texted.`);
                } else {
                  toast.error(`Not issued yet (${r.status}). Check the reason and try again.`);
                }
              } catch {
                toast.error("Couldn’t order the number.");
              }
              setBusy(null);
              void qc.invalidateQueries({ queryKey: ["sales-waiting"] });
            }}
            className="h-10 shrink-0 rounded-full bg-(--bk-pink) px-4 text-[14px] font-extrabold text-(--bk-white)"
          >
            {busy === c.userId ? "Ordering…" : "Issue number"}
          </button>
        </div>
      ))}
    </div>
  );
}

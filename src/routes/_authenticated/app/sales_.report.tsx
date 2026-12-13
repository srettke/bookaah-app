import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";

import { PageTitle } from "@/components/app/ui";
import { formatPhone } from "@/lib/phone";
import { salesAccess, salesReport, type SalesReportRow } from "@/lib/sales.functions";

export const Route = createFileRoute("/_authenticated/app/sales_/report")({
  head: () => ({ meta: [{ title: "Sales report — Bookaah" }] }),
  component: SalesReportScreen,
});

const day = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString("en-AU", {
        timeZone: "Australia/Perth",
        day: "numeric",
        month: "short",
        hour: "numeric",
        minute: "2-digit",
      })
    : "";

/** A spreadsheet of the report, for Excel or Google Sheets. */
function csv(rows: SalesReportRow[]): string {
  const head = [
    "Mobile",
    "Name",
    "Registered",
    "Set up",
    "Paid",
    "Bookaah number",
    "Credits",
    "From our texts",
  ];
  const esc = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  return [
    head,
    ...rows.map((r) => [
      formatPhone(r.mobile),
      r.name,
      day(r.registeredAt),
      r.setupAt ? `Yes, ${day(r.setupAt)}` : "No",
      r.paidAt ? `Yes, ${day(r.paidAt)}` : "No",
      r.number ? formatPhone(r.number) : r.paidAt ? `Not issued (${r.numberStatus})` : "",
      String(r.credits),
      r.leadCode ? `Yes (${r.leadCode})` : "",
    ]),
  ]
    .map((line) => line.map(esc).join(","))
    .join("\n");
}

function SalesReportScreen() {
  const access = useServerFn(salesAccess);
  const report = useServerFn(salesReport);
  const { data: allowed, isLoading } = useQuery({
    queryKey: ["sales-access"],
    queryFn: () => access(),
    staleTime: 10 * 60 * 1000,
  });
  const { data: rows } = useQuery({
    queryKey: ["sales-report"],
    queryFn: () => report(),
    enabled: Boolean(allowed?.allowed),
    refetchInterval: 60_000,
  });
  if (isLoading) return <p className="text-(--bk-muted)">Loading…</p>;
  if (!allowed?.allowed) return <p className="text-(--bk-muted)">This page isn’t available.</p>;

  const all = rows ?? [];
  const setUp = all.filter((r) => r.setupAt).length;
  const paid = all.filter((r) => r.paidAt).length;
  const issued = all.filter((r) => r.number).length;

  const download = () => {
    const blob = new Blob([csv(all)], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `Bookaah sales report ${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
        <Link
          to="/app/sales"
          aria-label="Back to Sales"
          className="grid size-11 place-items-center rounded-full bg-(--bk-white) text-(--bk-plum)"
        >
          <ArrowLeft className="size-5" />
        </Link>
        <PageTitle title="Sales report" />
      </div>
      <div className="grid grid-cols-4 gap-2">
        {[
          ["Registered", all.length],
          ["Set up", setUp],
          ["Paid", paid],
          ["Numbers", issued],
        ].map(([label, n]) => (
          <div key={label} className="rounded-2xl bg-(--bk-white) p-3 text-center">
            <p className="text-[22px] font-black text-(--bk-plum)">{n}</p>
            <p className="text-[12px] font-bold text-(--bk-muted)">{label}</p>
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={download}
        disabled={!all.length}
        className="h-11 self-start rounded-full border border-(--bk-border-strong) bg-(--bk-white) px-4 text-[15px] font-extrabold text-(--bk-plum)"
      >
        Download as a spreadsheet
      </button>
      <div className="flex flex-col gap-2">
        {all.map((r) => (
          <div key={r.mobile + r.registeredAt} className="rounded-2xl bg-(--bk-white) p-3">
            <div className="flex items-baseline justify-between gap-2">
              <p className="truncate text-[16px] font-extrabold text-(--bk-plum)">
                {formatPhone(r.mobile)}
                {r.name ? ` · ${r.name}` : ""}
              </p>
              <p className="shrink-0 text-[12px] text-(--bk-muted)">{day(r.registeredAt)}</p>
            </div>
            <div className="mt-1 grid grid-cols-3 gap-2 text-[13px]">
              <p>
                <span className="block text-(--bk-muted)">Set up</span>
                <span className="font-bold">{r.setupAt ? "Yes" : "No"}</span>
              </p>
              <p>
                <span className="block text-(--bk-muted)">Paid</span>
                <span className="font-bold">{r.paidAt ? `Yes, ${day(r.paidAt)}` : "No"}</span>
              </p>
              <p>
                <span className="block text-(--bk-muted)">Number</span>
                <span className="font-bold">
                  {r.number
                    ? formatPhone(r.number)
                    : r.paidAt
                      ? `Not issued (${r.numberStatus})`
                      : "—"}
                </span>
              </p>
            </div>
            {r.leadCode ? (
              <p className="mt-1 text-[12px] text-(--bk-muted)">From our texts ({r.leadCode})</p>
            ) : null}
          </div>
        ))}
      </div>
    </>
  );
}

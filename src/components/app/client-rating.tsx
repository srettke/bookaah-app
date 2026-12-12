import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { useMyRatings, useRatingCounts } from "@/hooks/use-app-data";
import { ratingSummary, type Colour } from "@/lib/traffic-light";
import { cn } from "@/lib/utils";
import { Dot } from "./ui";

const CHOICES: { value: Colour; label: string; on: string }[] = [
  {
    value: "green",
    label: "Green",
    on: "border-(--bk-green) bg-(--bk-green-soft) text-(--bk-green-deep)",
  },
  {
    value: "orange",
    label: "Orange",
    on: "border-(--bk-orange) bg-(--bk-white) text-(--bk-orange-deep)",
  },
  { value: "red", label: "Red", on: "border-(--bk-red) bg-(--bk-red-soft) text-(--bk-red)" },
  {
    value: "grey",
    label: "Not sure",
    on: "border-(--bk-border-strong) bg-(--bk-lilac) text-(--bk-plum)",
  },
];

/**
 * Rate a client any time (owner's request, 12 Dec 2026), and see what every provider thinks: one
 * rating each, counted by colour, with "Mixed ratings" when there's no clear majority. Only numbers
 * that have texted her can be rated (the database checks).
 */
export function ClientRating({ clientId, phone }: { clientId: string; phone: string }) {
  const qc = useQueryClient();
  const { data: counts } = useRatingCounts();
  const { data: mine } = useMyRatings();
  const c = counts?.[phone] ?? { green: 0, orange: 0, red: 0, grey: 0 };
  const summary = ratingSummary(c);
  const current = mine?.get(clientId) ?? null;

  async function rate(colour: Colour) {
    const { error } =
      current === colour
        ? await supabase.from("client_ratings").delete().eq("client_id", clientId)
        : await supabase.from("client_ratings").upsert(
            { client_id: clientId, phone, colour, updated_at: new Date().toISOString() },
            {
              onConflict: "user_id,phone",
            },
          );
    if (error) {
      toast.error("You can rate numbers once they’ve texted you.");
      return;
    }
    toast.success(current === colour ? "Rating removed" : "Rating saved");
    await Promise.all(
      ["my-ratings", "rating-counts", "network"].map((k) =>
        qc.invalidateQueries({ queryKey: [k] }),
      ),
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <span className="flex flex-wrap items-center gap-x-2 text-[15px] font-bold text-(--bk-text)">
        <Dot colour={summary.average} />
        {summary.total
          ? `${c.green} green · ${c.orange} orange · ${c.red} red`
          : "No ratings from providers yet"}
        {summary.label ? (
          <span className="rounded-full bg-(--bk-lilac) px-2 py-0.5 text-[13px] font-extrabold text-(--bk-plum)">
            {summary.label}
          </span>
        ) : null}
      </span>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Your rating">
        {CHOICES.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={current === o.value}
            onClick={() => void rate(o.value)}
            className={cn(
              "h-9 rounded-full border px-3 text-[14px] font-extrabold",
              current === o.value ? o.on : "border-(--bk-border) bg-(--bk-white) text-(--bk-muted)",
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

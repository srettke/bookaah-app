import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { networkColour, type Colour, type RatingCounts } from "./traffic-light";

/** Shared colour for each of the caller's own client numbers. Colours only, never the totals behind them. */
export const getNetworkColours = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<Record<string, Colour>> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.rpc("network_stats", { p_user: context.userId });
    if (error) {
      console.error("network_stats failed", error.message);
      return {};
    }
    const out: Record<string, Colour> = {};
    for (const row of data ?? []) {
      out[row.phone] = networkColour({
        bookings: row.bookings,
        providers: row.providers,
        attended: row.attended,
        noShows: row.no_shows,
        redProviders: row.red_providers,
        orangeRatings: row.orange_ratings,
        ratings: row.ratings,
      });
    }
    return out;
  });

/** How many providers rated each of the caller's client numbers each colour. Counts only. */
export const getRatingCounts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<Record<string, RatingCounts>> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.rpc("rating_counts", { p_user: context.userId });
    if (error) {
      console.error("rating_counts failed", error.message);
      return {};
    }
    const out: Record<string, RatingCounts> = {};
    for (const r of data ?? []) {
      out[r.phone] = { green: r.green, orange: r.orange, red: r.red, grey: r.grey };
    }
    return out;
  });

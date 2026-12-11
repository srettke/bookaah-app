import type { Tables } from "@/integrations/supabase/types";
import type { GroupFilters } from "./app-types";
import { isRegular, type Colour } from "./traffic-light";

export interface ClientStats {
  booked: number;
  seen: number;
  noShows: number;
  lastSeen: string | null;
  ratings: Colour[];
}

/** The provider's own history with each client, from their bookings. */
export function clientStats(
  bookings: Pick<
    Tables<"bookings">,
    "client_id" | "status" | "attendance" | "rating" | "starts_at"
  >[],
): Map<string, ClientStats> {
  const map = new Map<string, ClientStats>();
  for (const b of bookings) {
    if (b.status === "cancelled" || b.status === "pending") continue;
    const s = map.get(b.client_id) ?? {
      booked: 0,
      seen: 0,
      noShows: 0,
      lastSeen: null,
      ratings: [],
    };
    s.booked += 1;
    if (b.attendance === "arrived") {
      s.seen += 1;
      if (!s.lastSeen || b.starts_at > s.lastSeen) s.lastSeen = b.starts_at;
    }
    if (b.attendance === "no_show") s.noShows += 1;
    if (b.rating === "green" || b.rating === "orange" || b.rating === "red")
      s.ratings.push(b.rating);
    map.set(b.client_id, s);
  }
  return map;
}

/** Who, Where and Colour combine. */
export function matchesFilters(
  client: { location: string },
  stats: ClientStats | undefined,
  colour: Colour,
  f: GroupFilters,
): boolean {
  if (f.who === "seen" && !(stats && stats.seen > 0)) return false;
  if (f.who === "regulars" && !isRegular(stats?.booked ?? 0)) return false;
  if (f.who === "not_seen" && stats && stats.seen > 0) return false;
  if (f.where && client.location !== f.where) return false;
  if (f.colour !== "any" && colour !== f.colour) return false;
  return true;
}

export function placesOf(
  periods: { location: string }[] | undefined,
  clients: { location: string }[] | undefined,
): string[] {
  const set = new Set<string>();
  for (const p of periods ?? []) set.add(p.location);
  for (const c of clients ?? []) if (c.location) set.add(c.location);
  return [...set].sort();
}

export function isFiltered(f: GroupFilters): boolean {
  return f.who !== "all" || f.where !== "" || f.colour !== "any";
}

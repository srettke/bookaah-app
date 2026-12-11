import { cn } from "./utils";

/** Search on the Messages and Clients screens: a name, part of a number, or words from texts. */

const digits = (s: string) => s.replace(/\D/g, "");

/** What's typed, made safe to look for inside message text (ilike treats % and _ as wildcards). */
export function textPattern(query: string): string {
  return `%${query.trim().replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

/**
 * Whether a client matches the search: their name, their number written either way
 * (0412 345 678 or +61 412 345 678), or a message to or from them (found on the server).
 */
export function matchesSearch(
  client: { id: string; nickname: string; phone: string },
  query: string,
  messageHits?: ReadonlySet<string>,
): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  if (client.nickname.toLowerCase().includes(q)) return true;
  const d = digits(q);
  if (d.length >= 3 && d.length === q.replace(/[\s()+-]/g, "").length) {
    const phone = digits(client.phone);
    const local = phone.startsWith("61") ? `0${phone.slice(2)}` : phone;
    if (phone.includes(d) || local.includes(d)) return true;
  }
  return messageHits?.has(client.id) ?? false;
}

/** Someone the provider has booked or seen before: a booking that wasn't cancelled. */
export const isKnown = (stats: { booked: number } | undefined) => (stats?.booked ?? 0) > 0;

/** The outline on a client's row: black when blocked, light blue once booked or seen. */
export function clientRowCls(blocked: boolean, known: boolean): string {
  return cn(
    blocked && "border-2 border-(--bk-ink)",
    !blocked && known && "border-2 border-(--bk-blue-border) bg-(--bk-blue-soft)",
  );
}

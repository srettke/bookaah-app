import { normaliseAuMobile } from "./phone";

/**
 * A sign-up's first week: 1,000 credits or 7 days, whichever ends first (20c a message, owner's
 * decision 13 Dec 2026; it was 2,000 at 10c, and people who bought then keep what they bought).
 */
export const FIRST_WEEK_CREDITS = 1000;
export const WEEK_DAYS = 7;

export type OrderOutcome =
  | { kind: "active"; number: string; renewsOn: string | null }
  /** Not known to have failed: keep the same order key and try again, so the card is never charged twice. */
  | { kind: "retry"; code: string }
  | { kind: "failed"; code: string };

const RETRY_CODES = new Set([
  "purchase_in_progress",
  "previous_purchase_processing",
  "payment_error",
  "purchases_unavailable",
]);

function field(body: unknown, key: string): string | null {
  if (body == null || typeof body !== "object") return null;
  const v = (body as Record<string, unknown>)[key];
  return typeof v === "string" && v ? v : null;
}

/** Reads the supplier's answer to a number order. */
export function orderOutcome(httpStatus: number, body: unknown): OrderOutcome {
  if (httpStatus === 200 || httpStatus === 201) {
    const number = normaliseAuMobile(field(body, "number") ?? "");
    if (!number) return { kind: "retry", code: "unreadable_number" };
    const renew = field(body, "renew_date");
    return {
      kind: "active",
      number,
      renewsOn: renew && /^\d{4}-\d{2}-\d{2}$/.test(renew) ? renew : null,
    };
  }
  const code = field(body, "code") ?? `http_${httpStatus}`;
  if (httpStatus === 202 || httpStatus === 429 || httpStatus >= 500 || RETRY_CODES.has(code))
    return { kind: "retry", code };
  // 409 without a code: the same order is still being processed.
  if (httpStatus === 409 && !field(body, "code")) return { kind: "retry", code };
  return { kind: "failed", code };
}

export function firstWeekEnds(now: Date): Date {
  return new Date(now.getTime() + WEEK_DAYS * 24 * 60 * 60 * 1000);
}

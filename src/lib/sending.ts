import { normaliseAuMobile } from "./phone";

/**
 * Whether a text typed by the user goes out as a real SMS. Bulk texts and safety alert texts
 * have their own switches; alert texts stay off until they are connected.
 */
export const SENDING_ON: boolean = true;
export const BULK_SENDING_ON: boolean = true;
export const ALERT_TEXTS_ON: boolean = false;
/** Texts to her own mobile when the AI books someone or holds a booking for her OK. */
export const BOOKING_TEXTS_ON: boolean = true;
/** Texts to her own mobile when the AI is stuck with a client and hands over. */
export const STUCK_TEXTS_ON: boolean = true;
/** Alerts (not confirmed, rate them, credits) go as a text when no push reaches her (1 credit). */
export const ALERT_SMS_ON: boolean = true;

export type SendBlock = "no_number" | "no_credits" | "week_over" | "opted_out" | "blocked";

type SendAccount = {
  bookaah_number: string | null;
  number_status: string;
  credits: number;
  period_ends_at: string | null;
};
type SendClient = { opted_out: boolean; blocked: boolean };

/** True once this account has a working number and single texts are switched on. */
export function canText(
  account: Pick<SendAccount, "bookaah_number" | "number_status"> | null | undefined,
): boolean {
  return SENDING_ON && Boolean(account?.bookaah_number) && account?.number_status === "active";
}

/** Why a text can't go out, or null when it can. Outgoing stops when credits or the week run out. */
export function sendBlock(
  account: SendAccount | null | undefined,
  client: SendClient,
  cost: number,
  now: Date,
  bulk = false,
): SendBlock | null {
  if (!canText(account) || !account) return "no_number";
  if (client.blocked) return "blocked";
  // Opting out stops bulk messages only; booking texts still go.
  if (bulk && client.opted_out) return "opted_out";
  if (!account.period_ends_at || new Date(account.period_ends_at).getTime() <= now.getTime())
    return "week_over";
  if (account.credits < cost) return "no_credits";
  return null;
}

/** What the person is told when a text didn't go. */
export function sendFailText(reason: string): string {
  switch (reason) {
    case "no_number":
      return "You don’t have a Bookaah number yet, so this wasn’t sent as a text.";
    case "no_credits":
      return "Not sent: you’re out of credits.";
    case "week_over":
      return "Not sent: your week has ended.";
    case "opted_out":
      return "Not sent: this client has opted out of texts.";
    case "blocked":
      return "Not sent: this client is blocked.";
    default:
      return "That text didn’t send. Please try again.";
  }
}

/** The supplier takes numbers as 614XXXXXXXX, without the plus. */
export function supplierNumber(phone: string): string | null {
  const e164 = normaliseAuMobile(phone);
  return e164 ? e164.slice(1) : null;
}

export type SendOutcome = { ok: true; supplierId: string | null } | { ok: false; code: string };

/** Reads the supplier's answer to sending one text. Only a clear "success" counts as sent. */
export function sendOutcome(httpStatus: number, body: unknown): SendOutcome {
  const record = body != null && typeof body === "object" ? (body as Record<string, unknown>) : {};
  if (httpStatus < 200 || httpStatus >= 300) {
    const code = record["code"];
    return { ok: false, code: typeof code === "string" && code ? code : `http_${httpStatus}` };
  }
  const results = record["results"];
  const first: unknown = Array.isArray(results) ? results[0] : null;
  if (first == null || typeof first !== "object") return { ok: false, code: "no_result" };
  const result = first as Record<string, unknown>;
  if (result["status"] !== "success") {
    const why = result["status"] === "blocked" ? "supplier_blocked" : result["error"];
    return { ok: false, code: typeof why === "string" && why ? why : "supplier_error" };
  }
  const id = result["message_id"];
  return { ok: true, supplierId: typeof id === "string" && id ? id : null };
}

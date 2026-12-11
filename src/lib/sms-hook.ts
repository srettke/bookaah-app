import { normaliseAuMobile } from "./phone";

/**
 * Supabase's "Send SMS" hook. Supabase Auth calls it with each sign-in code, and the app texts the
 * code through Mobile Message. These are the pure parts: checking the call, reading it, and the
 * words of the text.
 */

/** How far, in seconds, a signed call's time may be from now. */
const TOLERANCE_S = 300;

function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function bytesToBase64(buffer: ArrayBuffer): string {
  let binary = "";
  for (const b of new Uint8Array(buffer)) binary += String.fromCharCode(b);
  return btoa(binary);
}

function sameText(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/**
 * Checks a call signed the Standard Webhooks way, as Supabase signs its Auth hooks: an HMAC-SHA256
 * of "id.timestamp.body", keyed with the secret after its "v1,whsec_" prefix, sent as one or more
 * space-separated "v1,<base64>" signatures. Calls more than 5 minutes from now are refused.
 */
export async function hookSignatureOk(
  secret: string,
  call: { id: string; timestamp: string; signature: string },
  rawBody: string,
  nowMs: number,
): Promise<boolean> {
  const key64 = secret
    .trim()
    .replace(/^v1,/, "")
    .replace(/^whsec_/, "");
  const seconds = Number(call.timestamp);
  if (!key64 || !call.id || !/^\d+$/.test(call.timestamp)) return false;
  if (Math.abs(nowMs / 1000 - seconds) > TOLERANCE_S) return false;
  let keyBytes: Uint8Array<ArrayBuffer>;
  try {
    keyBytes = base64ToBytes(key64);
  } catch {
    return false;
  }
  const key = await crypto.subtle.importKey(
    "raw",
    keyBytes,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const expected = bytesToBase64(
    await crypto.subtle.sign(
      "HMAC",
      key,
      new TextEncoder().encode(`${call.id}.${call.timestamp}.${rawBody}`),
    ),
  );
  return call.signature
    .trim()
    .split(/\s+/)
    .some((part) => {
      const comma = part.indexOf(",");
      return (
        comma > 0 && part.slice(0, comma) === "v1" && sameText(part.slice(comma + 1), expected)
      );
    });
}

/**
 * The number to text and the code, from Supabase's call. The code goes to the number already on
 * the account. Only Australian mobiles are texted.
 */
export function readSmsHook(payload: unknown): { phone: string; otp: string } | null {
  const record =
    payload != null && typeof payload === "object" ? (payload as Record<string, unknown>) : {};
  const user = record["user"];
  const sms = record["sms"];
  const rawPhone =
    user != null && typeof user === "object" ? (user as Record<string, unknown>)["phone"] : null;
  const otp =
    sms != null && typeof sms === "object" ? (sms as Record<string, unknown>)["otp"] : null;
  if (typeof rawPhone !== "string" || typeof otp !== "string" || !/^\d{4,10}$/.test(otp)) {
    return null;
  }
  const phone = normaliseAuMobile(rawPhone);
  return phone ? { phone, otp } : null;
}

/** The text with the code. Short enough for one SMS. */
export function otpText(otp: string): string {
  return `Your Bookaah code is ${otp}. Don't share it with anyone.`;
}

/**
 * Who sign-in codes come from, as Mobile Message takes it: a number on the account (614XXXXXXXX)
 * or an approved sender name of up to 11 letters and digits.
 */
export function otpSender(setting: string | undefined): string | null {
  const raw = (setting ?? "").trim();
  const mobile = normaliseAuMobile(raw);
  if (mobile) return mobile.slice(1);
  return /^[A-Za-z0-9 ]{1,11}$/.test(raw) && /[A-Za-z]/.test(raw) ? raw : null;
}

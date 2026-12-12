import { z } from "zod";
import { normaliseAuMobile } from "./phone";

const STOP_WORDS = new Set(["stop", "stopall", "stop all", "unsubscribe", "optout", "opt out"]);

/** Replying STOP (or similar) opts a client out of bulk messages. */
export function isStopReply(text: string): boolean {
  const word = text
    .trim()
    .toLowerCase()
    .replace(/[^a-z ]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return STOP_WORDS.has(word);
}

const inboundSchema = z.object({
  to: z.string().max(40),
  sender: z.string().max(40),
  message: z.string().max(5000).optional().default(""),
  received_at: z.string().max(60).optional().default(""),
  type: z.string().max(40).optional().default("inbound"),
});

export type InboundText = {
  to: string;
  /** A mobile as +614XXXXXXXX; any other sender (a name like "MyBank", a short code) as sent. */
  from: string;
  body: string;
  stop: boolean;
  key: string;
  /**
   * A verification code or another automated text, such as an advertising site checking the
   * number. It's saved and shown to her like any text, but the AI never answers it.
   */
  automated: boolean;
};

/** A sender that isn't a mobile, tidied: letters, digits and a few marks, at most 20 characters. */
function otherSender(sender: string): string | null {
  const tidy = sender
    .replace(/[^\p{L}\p{N} +&._-]/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 20);
  return tidy || null;
}

const HAS_CODE = /(?:^|\D)\d{4,8}(?:\D|$)/;
const CODE_WORDS = [
  /\bverif(?:y|ying|ied|ication)\b/i,
  /\botp\b/i,
  /\bone[- ]?time\b/i,
  /\bpass ?code\b/i,
  /\b(?:security|confirmation|activation|access|login|log-?in|sign-?in|auth|authentication) code\b/i,
  /\b(?:your|the|this) code\b/i,
  /\bcode\s*(?:is|:|#)/i,
  /\bpin\s*(?:is|:)/i,
];

/** A verification code: a 4 to 8 digit number with words like "verification code" or "OTP". */
export function isCodeText(body: string): boolean {
  return HAS_CODE.test(body) && CODE_WORDS.some((w) => w.test(body));
}

/**
 * Reads the supplier's "a text arrived" notice. Texts from anyone but an Australian mobile (a
 * business name, short code or landline) are kept too, marked automated: that's how verification
 * codes from websites arrive. Null when it isn't a text to a Bookaah number.
 */
export function readInbound(payload: unknown): InboundText | null {
  const parsed = inboundSchema.safeParse(payload);
  if (!parsed.success) return null;
  const { to, sender, message, received_at, type } = parsed.data;
  const ours = normaliseAuMobile(to);
  if (!ours) return null;
  const mobile = normaliseAuMobile(sender);
  const from = mobile ?? otherSender(sender);
  if (!from) return null;
  const unsubscribe = type === "unsubscribe";
  const body = (message.trim() || (unsubscribe ? "STOP" : "")).slice(0, 1600);
  if (!body) return null;
  return {
    to: ours,
    from,
    body,
    stop: unsubscribe || isStopReply(body),
    key: `${ours}|${from}|${received_at}|${message}`,
    automated: !mobile || isCodeText(body),
  };
}

function hex(bytes: ArrayBuffer): string {
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function sha256Hex(text: string): Promise<string> {
  return hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
}

/** Checks the supplier's signature: HMAC-SHA256 of "timestamp.body", no older than 5 minutes. */
export async function signatureOk(
  secret: string,
  timestamp: string,
  rawBody: string,
  signature: string,
  nowMs: number,
): Promise<boolean> {
  const seconds = Number(timestamp);
  if (!secret || !Number.isFinite(seconds) || Math.abs(nowMs / 1000 - seconds) > 300) return false;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const expected = hex(
    await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${timestamp}.${rawBody}`)),
  );
  const given = signature.trim().toLowerCase();
  if (given.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ given.charCodeAt(i);
  return diff === 0;
}

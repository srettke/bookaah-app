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

export type InboundText = { to: string; from: string; body: string; stop: boolean; key: string };

/** Reads the supplier's "a reply arrived" notice. Null when it isn't a text between two mobiles. */
export function readInbound(payload: unknown): InboundText | null {
  const parsed = inboundSchema.safeParse(payload);
  if (!parsed.success) return null;
  const { to, sender, message, received_at, type } = parsed.data;
  const ours = normaliseAuMobile(to);
  const from = normaliseAuMobile(sender);
  if (!ours || !from) return null;
  const unsubscribe = type === "unsubscribe";
  const body = (message.trim() || (unsubscribe ? "STOP" : "")).slice(0, 1600);
  if (!body) return null;
  return {
    to: ours,
    from,
    body,
    stop: unsubscribe || isStopReply(body),
    key: `${ours}|${from}|${received_at}|${message}`,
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

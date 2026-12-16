/**
 * Offering to block a client (owner's request, 16 Dec 2026): her assistant texts her about a
 * number, asking whether to block it and rate it red. If she replies BLOCK (or yes), it's done.
 * For now it's sent once, for one client the owner named (block-ask.server.ts), not automatically. Pure parts here; sending
 * and doing it are in block-ask.server.ts and owner-assistant.server.ts.
 */
import { formatPhone } from "./phone";

/** The last 3 digits, so she can say which number: "089". */
export function lastDigits(phone: string): string {
  return phone.replace(/\D/g, "").slice(-3);
}

function firstName(workingName: string): string {
  return workingName.trim().split(/\s+/)[0] || "there";
}

export function blockAskText(o: { workingName: string; assistantName: string; phone: string }) {
  const me = o.assistantName.trim() || "your assistant";
  return `Hi ${firstName(o.workingName)}, ${me} here x I'm always learning, and it looks like ${formatPhone(o.phone)} is bothering you. Should I block them and give them a red rating? Reply BLOCK ${lastDigits(o.phone)}`;
}

export function blockedText(phone: string): string {
  return `Done, ${formatPhone(phone)} is blocked and rated red. I won't reply to them, and other workers will see them as red.`;
}

/**
 * Her reply to the ask: "BLOCK 089", "block", "yes" or "yes please". The digits, if she gave
 * them, say which number; null when it isn't a reply to the ask.
 */
export function readBlockReply(
  text: string,
): { digits: string | null; word: "block" | "yes" } | null {
  const t = text.trim().toLowerCase();
  const block = t.match(/^block\b[\s,.!]*(?:(?:them|it|that|number)\s*)?(\d{3,4})?[\s.!x]*$/);
  if (block) return { digits: block[1] ?? null, word: "block" };
  return /^(yes|yep|yeah|yes please|please do|do it|block them|yes block( them)?)[\s.!x]*$/.test(t)
    ? { digits: null, word: "yes" }
    : null;
}

/**
 * What Bookaah's notifications say. A locked phone shows them to anyone holding it, so each
 * provider chooses how much they give away; the default gives nothing away.
 */

export type NotifyPreview = "private" | "sender" | "full";

export const NOTIFY_PREVIEWS: { value: NotifyPreview; label: string; example: string }[] = [
  { value: "private", label: "Just “New text”", example: "Nothing about who it’s from." },
  { value: "sender", label: "Who it’s from", example: "“New text from Dave”" },
  { value: "full", label: "Who and the message", example: "“Dave: Are you free at 3?”" },
];

export function parsePreview(value: unknown): NotifyPreview {
  return value === "sender" || value === "full" ? value : "private";
}

/** What the phone receives. The service worker shows it and puts `badge` on the app icon. */
export type PushMessage = { title: string; body: string; tag: string; url: string; badge: number };

/** Longest message text shown in a notification. */
const PREVIEW_CHARS = 140;

function clip(text: string, max: number): string {
  const one = text.replace(/\s+/g, " ").trim();
  return one.length <= max ? one : `${one.slice(0, max - 1).trimEnd()}…`;
}

/** The notification for a new text from a client, worded for the lock-screen choice. */
export function newTextNotification(
  preview: NotifyPreview,
  from: { clientId: string; name: string },
  text: string,
  badge: number,
): PushMessage {
  const thread = `/app/messages/${from.clientId}`;
  if (preview === "full") {
    return {
      title: from.name,
      body: clip(text, PREVIEW_CHARS) || "New text",
      tag: `text-${from.clientId}`,
      url: thread,
      badge,
    };
  }
  if (preview === "sender") {
    return {
      title: "Bookaah",
      body: `New text from ${from.name}`,
      tag: `text-${from.clientId}`,
      url: thread,
      badge,
    };
  }
  // Private: one notification for all new texts, opening the Messages list.
  return { title: "Bookaah", body: "New text", tag: "texts", url: "/app/messages", badge };
}

/**
 * A test that looks like a new text: one more on the icon's number, which goes back to the real
 * count when Bookaah is next opened.
 */
export function testNotification(unread: number): PushMessage {
  return {
    title: "Bookaah",
    body: "Notifications are on. New texts show like this, with a red number on the Bookaah icon until you read them.",
    tag: "test",
    url: "/app/settings",
    badge: unread + 1,
  };
}

/** The AI's alerts to her (scope 5): a booking made or waiting for her OK, or a chat for her. */
export type AiAlertKind = "new_booking" | "approval" | "ai_question" | "hand_over";

const AI_ALERTS: Record<AiAlertKind, { private: string; named: (name: string) => string }> = {
  new_booking: { private: "New booking", named: (n) => `New booking with ${n}` },
  approval: { private: "A booking needs your OK", named: (n) => `${n}’s booking needs your OK` },
  ai_question: {
    private: "A client asked if they’re texting an AI",
    named: (n) => `${n} asked if they’re texting an AI`,
  },
  hand_over: {
    private: "Your assistant needs you to reply",
    named: (n) => `Your assistant needs you to reply to ${n}`,
  },
};

/** An AI alert, worded for the lock-screen choice: who it's about only when she allows it. */
export function aiAlertNotification(
  kind: AiAlertKind,
  preview: NotifyPreview,
  client: { clientId: string; name: string },
  badge: number,
): PushMessage {
  const words = AI_ALERTS[kind];
  return {
    title: "Bookaah",
    body: preview === "private" ? words.private : words.named(client.name),
    tag: `ai-${kind}-${client.clientId}`,
    url: `/app/messages/${client.clientId}`,
    badge,
  };
}

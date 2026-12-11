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

export function testNotification(badge: number): PushMessage {
  return {
    title: "Bookaah",
    body: "Notifications are on. This is how Bookaah will tell you about new texts.",
    tag: "test",
    url: "/app/settings",
    badge,
  };
}

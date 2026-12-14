/**
 * Asking her for her profile link (owner's request, 14 Dec 2026). Her assistant sends a client the
 * link to her ad when they ask for more info or photos, so without one it can't. Her assistant
 * texts her, from her Bookaah number, once when her number is ready and she has no link, and again
 * (at most once a day) when a client asks for photos and there's still no link. Pure parts here;
 * sending is in onboarding.server.ts and ai-reply.server.ts.
 */

/** A client asking for photos, pictures, her ad or more info. */
export function asksForPhotos(text: string): boolean {
  return /\b(pics?|pix|photos?|pictures?|selfies?|snaps?|images?|verif\w*|your (ad|profile|website|site|link)|more info\w*|what do you look like|send (me )?(a )?(pic|photo|link))\b/i.test(
    text,
  );
}

function firstName(workingName: string): string {
  return workingName.trim().split(/\s+/)[0] || "there";
}

/** One text (160 characters or fewer for most names), from her assistant to her. */
export function linkAskText(workingName: string, assistantName: string): string {
  const me = assistantName.trim() || "your assistant";
  return `Hi ${firstName(workingName)}, ${me} here x Can you add your profile link in Bookaah (Settings > Profile link)? Then I can send it to clients who ask for more info or photos.`;
}

/** When a client has just asked for photos and there's no link to send. */
export function photosAskedText(workingName: string, assistantName: string): string {
  const me = assistantName.trim() || "your assistant";
  return `Hi ${firstName(workingName)}, ${me} here x A client just asked for photos and I don't have a link to send. Add your ad link in Bookaah (Settings > Profile link) and I'll send it next time.`;
}

/**
 * A link to her ad in her own text ("here it is https://…" or "escortsandbabes.com.au/…"), made
 * whole with https://, or null.
 */
export function readProfileLink(text: string): string | null {
  const m =
    text.match(/\bhttps?:\/\/[^\s<>"]+/i) ??
    text.match(
      /\b(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|net|org|au|me|io|link|bio|xxx|co)(?:\.au)?\/[^\s<>"]+/i,
    );
  if (!m) return null;
  const raw = m[0].replace(/[).,!?]+$/, "");
  const url = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  return url.length <= 300 ? url : null;
}

/** She saved her link by texting it to her assistant. */
export function linkSavedText(link: string): string {
  return `Saved, thank you! I'll send ${link} to clients who ask for more info or photos. You can change it in Bookaah under Settings > Profile link.`;
}

/** She answered the ask without a link (e.g. the site's name): how to send it. */
export function linkHowText(): string {
  return "Thanks! I need the link itself. Open your ad on your phone, tap Share (or the address bar) and copy the link, then paste it in a text to me here. I'll save it for you.";
}

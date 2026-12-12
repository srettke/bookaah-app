/**
 * Importing clients' numbers from her work phone (owner's request, 12 Dec 2026), three ways:
 * a contacts file (.vcf, iPhone or Android), an Android text history backup ("SMS Backup &
 * Restore", .xml) and screenshots read by the AI. Everything here is pure, so the screen and the
 * tests read files the same way. Only Australian mobiles are kept, stored as +614XXXXXXXX.
 */
import { normaliseAuMobile } from "./phone";

export type ImportSource = "contacts" | "texts" | "screenshot";

export type FoundNumber = {
  phone: string;
  /** The name the phone had for them, if any. */
  name: string;
  /** Texts in the backup (0 when the source doesn't say). */
  texts: number;
  /** When they last texted or were texted, ISO (backup only). */
  lastAt: string | null;
  sources: ImportSource[];
};

export type Reading = { found: FoundNumber[]; skipped: number };

const NAME_MAX = 60;

function cleanName(raw: string): string {
  const name = raw.replace(/\s+/g, " ").trim();
  if (!name || /^\(?unknown\)?$/i.test(name) || /^null$/i.test(name)) return "";
  // A "name" that's only a number tells us nothing.
  if (/^[+\d\s()-]+$/.test(name)) return "";
  return name.slice(0, NAME_MAX);
}

function add(
  map: Map<string, FoundNumber>,
  phone: string,
  name: string,
  source: ImportSource,
  at: string | null = null,
) {
  const prev = map.get(phone);
  if (!prev) {
    map.set(phone, {
      phone,
      name,
      texts: source === "texts" ? 1 : 0,
      lastAt: at,
      sources: [source],
    });
    return;
  }
  if (!prev.name && name) prev.name = name;
  if (source === "texts") prev.texts += 1;
  if (at && (!prev.lastAt || at > prev.lastAt)) prev.lastAt = at;
  if (!prev.sources.includes(source)) prev.sources.push(source);
}

// ---- Contacts file (vCard) ----

function decodeQuotedPrintable(s: string): string {
  const bytes: number[] = [];
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === "=" && /^[0-9A-Fa-f]{2}$/.test(s.slice(i + 1, i + 3))) {
      bytes.push(parseInt(s.slice(i + 1, i + 3), 16));
      i += 2;
    } else {
      bytes.push(s.charCodeAt(i) & 0xff);
    }
  }
  return new TextDecoder().decode(new Uint8Array(bytes));
}

function vcardValue(params: string, value: string): string {
  let v = value;
  if (/ENCODING=QUOTED-PRINTABLE/i.test(params)) v = decodeQuotedPrintable(v);
  return v.replace(/\\n/gi, " ").replace(/\\([,;\\])/g, "$1");
}

/** Every Australian mobile in a contacts file, with the contact's name. */
export function readContactsFile(text: string): Reading {
  // Unfold: a line starting with a space or tab continues the one before; quoted-printable
  // lines ending in "=" continue too.
  const lines = text
    .replace(/\r\n/g, "\n")
    .replace(/=\n/g, "")
    .replace(/\n[ \t]/g, "")
    .split("\n");
  const map = new Map<string, FoundNumber>();
  let skipped = 0;
  let name = "";
  let fallbackName = "";
  let phones: string[] = [];
  for (const line of lines) {
    const m = /^(?:item\d+\.)?([A-Za-z-]+)((?:;[^:]*)?):(.*)$/.exec(line.trim());
    if (!m) continue;
    const [, key = "", params = "", value = ""] = m;
    const k = key.toUpperCase();
    if (k === "BEGIN") {
      name = "";
      fallbackName = "";
      phones = [];
    } else if (k === "FN") {
      name = cleanName(vcardValue(params, value));
    } else if (k === "N") {
      const [last = "", first = ""] = vcardValue(params, value).split(";");
      fallbackName = cleanName(`${first} ${last}`);
    } else if (k === "TEL") {
      phones.push(value);
    } else if (k === "END") {
      for (const p of phones) {
        const phone = normaliseAuMobile(p);
        if (phone) add(map, phone, name || fallbackName, "contacts");
        else skipped += 1;
      }
      phones = [];
    }
  }
  return { found: [...map.values()], skipped };
}

// ---- Android text history backup (SMS Backup & Restore) ----

function xmlAttr(tag: string, attr: string): string | null {
  const m = new RegExp(`\\s${attr}="([^"]*)"`).exec(tag);
  if (!m) return null;
  return (m[1] ?? "")
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n: string) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

/**
 * Reads a text history backup in pieces, so a file of hundreds of megabytes (picture messages
 * are kept inside it) never has to be in memory at once. Feed it text with `push`, then `done`.
 */
export class TextBackupReader {
  private carry = "";
  private map = new Map<string, FoundNumber>();
  private skipped = 0;
  private seen = 0;

  push(chunk: string) {
    const text = this.carry + chunk;
    let at = 0;
    for (;;) {
      const sms = text.indexOf("<sms ", at);
      const mms = text.indexOf("<mms ", at);
      const start = sms < 0 ? mms : mms < 0 ? sms : Math.min(sms, mms);
      if (start < 0) {
        // Keep enough to catch a tag split across pieces.
        this.carry = text.slice(Math.max(at, text.length - 4));
        return;
      }
      const end = text.indexOf(">", start);
      if (end < 0) {
        this.carry = text.slice(start);
        return;
      }
      this.readTag(text.slice(start, end + 1));
      at = end + 1;
    }
  }

  private readTag(tag: string) {
    this.seen += 1;
    const address = xmlAttr(tag, "address") ?? "";
    const name = cleanName(xmlAttr(tag, "contact_name") ?? "");
    const date = Number(xmlAttr(tag, "date") ?? "");
    // Dates are milliseconds; some phones write seconds for picture messages.
    const ms = date > 1e12 ? date : date > 1e9 ? date * 1000 : NaN;
    const iso = Number.isFinite(ms) ? new Date(ms).toISOString() : null;
    // A group message lists several numbers joined by "~".
    const parts = address.split("~").filter((p) => p.trim());
    for (const p of parts) {
      const phone = normaliseAuMobile(p);
      if (phone) add(this.map, phone, parts.length === 1 ? name : "", "texts", iso);
      else this.skipped += 1;
    }
  }

  /** How many messages have been read so far. */
  get messages() {
    return this.seen;
  }

  done(): Reading {
    return { found: [...this.map.values()], skipped: this.skipped };
  }
}

/** Reads a whole backup that's already in memory (tests, small files). */
export function readTextBackup(text: string): Reading {
  const r = new TextBackupReader();
  r.push(text);
  return r.done();
}

// ---- Screenshots, read by the AI ----

/** The tool the AI fills in for each batch of screenshots. */
export const SCREENSHOT_TOOL = {
  type: "function",
  function: {
    name: "numbers",
    description: "Every phone number visible in the screenshots, with the name shown beside it.",
    parameters: {
      type: "object",
      properties: {
        entries: {
          type: "array",
          items: {
            type: "object",
            properties: {
              phone: { type: "string", description: "The number exactly as shown." },
              name: { type: "string", description: "The name shown with it, or empty." },
            },
            required: ["phone", "name"],
          },
        },
      },
      required: ["entries"],
    },
  },
} as const;

export const SCREENSHOT_PROMPT =
  "These are screenshots from a phone's Messages app: a list of conversations, or one conversation. " +
  "List every phone number you can see, each once, with the name shown beside it if there is one. " +
  "Copy only digits you can read clearly; never guess or complete a number. Leave out short codes, " +
  "business names, email addresses and anything that isn't a phone number. Answer only by calling the numbers tool.";

/** Checks the AI's answer and keeps the Australian mobiles in it. */
export function readScreenshotAnswer(args: unknown): Reading {
  let data = args;
  if (typeof data === "string") {
    try {
      data = JSON.parse(data);
    } catch {
      return { found: [], skipped: 0 };
    }
  }
  const entries = (data as { entries?: unknown })?.entries;
  const map = new Map<string, FoundNumber>();
  let skipped = 0;
  if (!Array.isArray(entries)) return { found: [], skipped };
  for (const e of entries.slice(0, 500)) {
    const phone = normaliseAuMobile(String((e as { phone?: unknown })?.phone ?? ""));
    const name = cleanName(String((e as { name?: unknown })?.name ?? ""));
    if (phone) add(map, phone, name, "screenshot");
    else skipped += 1;
  }
  return { found: [...map.values()], skipped };
}

// ---- Putting it together ----

/** All readings as one list, one row per number, most texted (then most recent) first. */
export function mergeReadings(readings: Reading[]): FoundNumber[] {
  const map = new Map<string, FoundNumber>();
  for (const r of readings) {
    for (const f of r.found) {
      const prev = map.get(f.phone);
      if (!prev) {
        map.set(f.phone, { ...f, sources: [...f.sources] });
        continue;
      }
      if (!prev.name && f.name) prev.name = f.name;
      prev.texts += f.texts;
      if (f.lastAt && (!prev.lastAt || f.lastAt > prev.lastAt)) prev.lastAt = f.lastAt;
      for (const s of f.sources) if (!prev.sources.includes(s)) prev.sources.push(s);
    }
  }
  return [...map.values()].sort(
    (a, b) =>
      b.texts - a.texts ||
      (b.lastAt ?? "").localeCompare(a.lastAt ?? "") ||
      a.name.localeCompare(b.name) ||
      a.phone.localeCompare(b.phone),
  );
}

/** Which found numbers are new, leaving out clients she already has and her own numbers. */
export function importPlan(
  found: FoundNumber[],
  existing: Iterable<string>,
  own: (string | null | undefined)[],
): { fresh: FoundNumber[]; already: number } {
  const have = new Set(existing);
  const mine = new Set(own.filter((p): p is string => Boolean(p)));
  let already = 0;
  const fresh: FoundNumber[] = [];
  for (const f of found) {
    if (mine.has(f.phone)) continue;
    if (have.has(f.phone)) already += 1;
    else fresh.push(f);
  }
  return { fresh, already };
}

/** What kind of file it is, from its name and first bytes. */
export function fileKind(name: string, head: string): "contacts" | "texts" | "image" | null {
  const lower = name.toLowerCase();
  if (lower.endsWith(".vcf") || /BEGIN:VCARD/i.test(head)) return "contacts";
  if (lower.endsWith(".xml") || /<(smses|sms |mms )/i.test(head)) return "texts";
  if (/\.(png|jpe?g|heic|heif|webp)$/i.test(lower)) return "image";
  return null;
}

/**
 * Reading a provider's directory profile to fill in their services (Services screen, Dec 2026).
 * Only Escorts and Babes profiles for now: their "Things I Prefer In Private" list, the "Rates
 * From" table and extras written as "CIM $100" in About Me. Pure functions, so they run on the
 * server and in tests alike.
 */
import { SERVICE_LIST, SERVICE_MINUTES } from "./service-list";
import { normaliseWords } from "./service-rules";

export type ProfileSite = "escortsandbabes";

export interface ImportedPrice {
  minutes: number;
  incall_cents: number | null;
  outcall_cents: number | null;
}

export interface ProfileImport {
  /** Keys of the list items the profile offers, in the list's order. */
  items: string[];
  /** Prices for the lengths the Services screen has: 15 min, 30 min and 1 hour. */
  prices: ImportedPrice[];
  /** Extras with their prices, e.g. CIM +$100. Not also in items. */
  extras: { key: string; price_cents: number }[];
  /** Other lengths the profile prices, e.g. 120 for 2 hours, which aren't brought in. */
  otherLengths: number[];
}

export type ProfileReading =
  | { status: "found"; found: ProfileImport }
  | { status: "unsupported" }
  | { status: "unreadable" }
  | { status: "nothing" };

/** The site a profile link is on, if Bookaah can read it. Only these are ever fetched. */
export function profileSite(link: string): ProfileSite | null {
  let url: URL;
  try {
    url = new URL(link.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (url.username || url.password || url.port) return null;
  const host = url.hostname.toLowerCase();
  if (host !== "escortsandbabes.com.au" && host !== "www.escortsandbabes.com.au") return null;
  return /^\/Profile\//i.test(url.pathname) ? "escortsandbabes" : null;
}

// What Escorts and Babes calls each item. Most are the list's own names; these are the others,
// for items Sam folded into one (Sex toys is Toys, Overnight stays is Overnight, and so on).
const ALIASES: Record<string, string> = {
  "overnight stays": "overnight",
  "sex toys": "toys",
  cd: "cross_dressing",
  "affectionate kissing": "light_kissing",
  lk: "light_kissing",
  "affectionate cuddling": "cuddling_touching",
  "costumes and role play": "role_play",
  "social escort": "escort",
  relief: "hand_relief",
  "full body massage": "massage",
  "full oil massage": "massage",
  "erotic sensual massage": "massage",
  "erotic relaxation": "massage",
  "light bondage": "bondage",
  "b d": "bondage",
  "slave sub play": "submission",
};

const BY_NAME = new Map<string, string>();
for (const i of SERVICE_LIST) BY_NAME.set(normaliseWords(i.name), i.key);
for (const [label, key] of Object.entries(ALIASES)) BY_NAME.set(label, key);

// A client word names an item only when no other item uses it too.
const BY_WORD = (() => {
  const seen = new Map<string, string | null>();
  for (const i of SERVICE_LIST) {
    for (const w of i.words) {
      const n = normaliseWords(w);
      if (!n) continue;
      seen.set(n, seen.has(n) && seen.get(n) !== i.key ? null : i.key);
    }
  }
  return seen;
})();

/** The list item an Escorts and Babes label stands for, e.g. "Rimming - On me". */
export function itemForLabel(label: string): string | null {
  return BY_NAME.get(normaliseWords(label)) ?? null;
}

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  rsquo: "’",
  lsquo: "‘",
  rdquo: "”",
  ldquo: "“",
  hellip: "…",
  bull: "•",
};

function decode(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, code: string) => {
    if (code[0] === "#") {
      const n =
        code[1] === "x" || code[1] === "X"
          ? parseInt(code.slice(2), 16)
          : parseInt(code.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m;
    }
    return ENTITIES[code.toLowerCase()] ?? m;
  });
}

/** An HTML fragment as lines of plain text. */
function textLines(html: string): string[] {
  return decode(
    html
      .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, " ")
      .replace(/<br\s*\/?>|<\/(p|li|div|h[1-6]|tr)>/gi, "\n")
      .replace(/<[^>]+>/g, " "),
  )
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

const classRe = (cls: string) =>
  new RegExp(`<div[^>]*class="[^"]*\\b${cls}\\b[^"]*"[^>]*>([\\s\\S]*?)</div>`, "gi");

function spanText(html: string, cls: string): string {
  const m = new RegExp(
    `<span[^>]*class="[^"]*\\b${cls}\\b[^"]*"[^>]*>([\\s\\S]*?)</span>`,
    "i",
  ).exec(html);
  return m ? textLines(m[1] ?? "").join(" ") : "";
}

/** "15min" is 15, "1hr" 60, "1.5hrs" 90, "2 hours" 120. */
export function lengthMinutes(text: string): number | null {
  const m = /^(\d+(?:\.\d+)?)\s*(m|mins?|minutes?|h|hrs?|hours?)\b/i.exec(text.trim());
  if (!m) return null;
  const n = Number(m[1]);
  const minutes = Math.round((m[2] ?? "").toLowerCase().startsWith("h") ? n * 60 : n);
  return minutes > 0 && minutes <= 24 * 60 ? minutes : null;
}

const PRICE_RE = /\$\s?(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?/g;

/** "$1,300" is 130000 cents. Anything else is null. */
export function priceCents(text: string): number | null {
  const all = [...text.matchAll(PRICE_RE)];
  if (all.length !== 1) return null;
  const m = all[0]!;
  const dollars = Number((m[1] ?? "").replace(/,/g, ""));
  const cents = Number(((m[2] ?? "") + "00").slice(0, 2));
  const total = dollars * 100 + cents;
  return Number.isFinite(total) && total > 0 && total <= 10_000_000 ? total : null;
}

const FILLER = new Set(["extra", "extras", "each", "add", "plus", "for", "only", "an", "a"]);

/** An About Me line that is just an item and its price, like "CIM $100" or "Greek + $200". */
function extraFromLine(line: string): { key: string; price_cents: number } | null {
  if (line.length > 60) return null;
  const price = priceCents(line);
  if (price === null) return null;
  const rest = normaliseWords(line.replace(PRICE_RE, " "))
    .split(" ")
    .filter((w) => w && !FILLER.has(w))
    .join(" ");
  if (!rest) return null;
  const key = BY_NAME.get(rest) ?? BY_WORD.get(rest) ?? null;
  return key ? { key, price_cents: price } : null;
}

/** Fills in what an Escorts and Babes profile page says. Anything it can't read is left out. */
export function readEscortsAndBabes(html: string): ProfileImport {
  const order = (k: string) => SERVICE_LIST.findIndex((i) => i.key === k);

  // Things I Prefer In Private.
  const listed = new Set<string>();
  for (const [, block] of html.matchAll(classRe("advertiser-preferred-list"))) {
    for (const [, li] of (block ?? "").matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)) {
      const key = itemForLabel(textLines(li ?? "").join(" "));
      if (key) listed.add(key);
    }
  }

  // Rates From: one row per length, with an in-call and an out-call price.
  const prices: ImportedPrice[] = [];
  const otherLengths: number[] = [];
  for (const [, row] of html.matchAll(classRe("advertiser-rates__row"))) {
    const minutes = lengthMinutes(spanText(row ?? "", "time-block"));
    if (minutes === null) continue;
    const incall = priceCents(spanText(row ?? "", "rate-incall"));
    const outcall = priceCents(spanText(row ?? "", "rate-outcall"));
    if (incall === null && outcall === null) continue;
    if (!SERVICE_MINUTES.includes(minutes)) {
      if (!otherLengths.includes(minutes)) otherLengths.push(minutes);
      continue;
    }
    if (prices.some((p) => p.minutes === minutes)) continue;
    prices.push({ minutes, incall_cents: incall, outcall_cents: outcall });
  }
  prices.sort((a, b) => a.minutes - b.minutes);
  otherLengths.sort((a, b) => a - b);

  // Extras written in About Me, one to a line.
  const extras: { key: string; price_cents: number }[] = [];
  const at = html.search(/id="display-about_me"/i);
  const start = at === -1 ? -1 : html.indexOf(">", at) + 1;
  if (start > 0) {
    const rest = html.slice(start, start + 200_000);
    const end = rest.search(/id="form-about_me"|id="display-reviews"|advertiser-preferred-list/i);
    for (const line of textLines(end === -1 ? rest : rest.slice(0, end))) {
      const extra = extraFromLine(line);
      if (extra && !extras.some((x) => x.key === extra.key)) extras.push(extra);
    }
  }
  extras.sort((a, b) => order(a.key) - order(b.key));

  const items = [...listed]
    .filter((k) => !extras.some((x) => x.key === k))
    .sort((a, b) => order(a) - order(b));
  return { items, prices, extras, otherLengths };
}

/** Whether a reading found anything worth filling in. */
export const foundAnything = (r: ProfileImport) =>
  r.items.length > 0 || r.prices.length > 0 || r.extras.length > 0;

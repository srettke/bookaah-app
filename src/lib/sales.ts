/**
 * The owner's Sales area (owner's request, 12 Dec 2026): workers who agreed to hear about
 * Bookaah get a first text from the sales number, and a sales AI (Grok) answers their replies,
 * handing anything tricky to Sam. What it's told, its tool, reading its answer, reading an
 * uploaded list and the first message are all here, pure and tested.
 */
import type { ChatMessage } from "./ai-reply";
import { readContactsFile } from "./client-import";
import { count, dollars, PER_MESSAGE, SIGNUP_CENTS, SIGNUP_CREDITS, PACKS_LINE } from "./payments";
import { normaliseAuMobile } from "./phone";

/** The number sales texts come from and replies go to (the owner's old Bookaah number). */
export const SALES_NUMBER = "+61420166231";
/** Who can open the Sales area: the owner, by the mobile he signs in with. */
export const SALES_ADMIN_MOBILES = ["+61417969021"];
/** First messages all go out in the next minute's run (owner's decision, 13 Dec 2026), up to this many. */
export const SALES_PER_MINUTE = 200;
/** The AI waits this long after a reply, so a few quick texts get one answer. */
export const SALES_REPLY_WAIT_MS = 45_000;

export type LeadStatus =
  | "new"
  | "queued"
  | "sent"
  | "replied"
  | "interested"
  | "handover"
  | "not_interested"
  | "signed_up"
  | "opted_out"
  | "failed";

export const STATUS_LABEL: Record<LeadStatus, string> = {
  new: "Not texted yet",
  queued: "Waiting to send",
  sent: "Texted",
  replied: "Replied",
  interested: "Interested",
  handover: "Needs you",
  not_interested: "Not interested",
  signed_up: "Signed up",
  opted_out: "Opted out",
  failed: "Didn’t send",
};

export const DEFAULT_FIRST_MESSAGE =
  "Make $1,000 extra in bookings in your first week or we pay you $1,000 (T&Cs apply). Get your time back and get more bookings with no splits or commissions, for just 20c a message. Check out how it works: bookaah.com Aah, bookings made easy. That's Bookaah. Reply STOP to opt out";

/**
 * First messages being trialled (owner's wording, 13 Dec 2026). Plain characters only, so each
 * goes as 2 SMS parts (up to 306 characters); one long dash would make it 3 or more.
 */
export const TRIAL_MESSAGES: readonly { key: string; label: string; text: string }[] = [
  {
    key: "guarantee",
    label: "A. The guarantee",
    text: "Make $1,000 extra in bookings in your first week or we pay you $1,000 (T&Cs apply). Get your time back and get more bookings with no splits or commissions, for just 20c a message. Check out how it works: bookaah.com Aah, bookings made easy. That's Bookaah. Reply STOP to opt out",
  },
  {
    key: "sleep",
    label: "B. Waking up to bookings",
    text: "Imagine waking up to bookings your AI assistant made while you slept. Bookaah texts clients back and books them in. No splits or commissions, just 20c a message. Check out how it works: bookaah.com $1,000 extra in bookings in your first week or we pay you $1,000 (T&Cs apply). Reply STOP to opt out",
  },
  {
    key: "curiosity",
    label: "C. Curiosity",
    text: "What if every client text got a reply in under a minute, even while you're busy? Bookaah's AI assistant does it for just 20c a message, no commissions. Check out how it works: bookaah.com $1,000 extra in bookings in your first week or we pay you $1,000 (T&Cs apply). Reply STOP to opt out",
  },
  {
    key: "time-wasters",
    label: "D. Time wasters",
    text: "Sick of replying to time wasters? Bookaah's AI assistant answers every client text and books the real ones in. No splits or commissions, just 20c a message. Check out how it works: bookaah.com $1,000 extra in bookings in your first week or we pay you $1,000 (T&Cs apply). Reply STOP to opt out",
  },
  {
    key: "question",
    label: "E. A question",
    text: "Quick question: how many bookings do you miss when you can't get to your phone? Bookaah's AI assistant replies and books them in for you, for just 20c a message. Check out how it works: bookaah.com $1,000 extra in bookings in your first week or we pay you $1,000 (T&Cs apply). Reply STOP to opt out",
  },
];

/** The first message for one person: {name} filled in (or dropped), and the opt-out kept. */
export function firstMessageFor(template: string, name: string): string {
  const first = name.trim().split(/\s+/)[0] ?? "";
  let text = template.trim();
  text = first ? text.replace(/\{name\}/g, first) : text.replace(/\s*\{name\}/g, "");
  text = text.replace(/^Hi,/, "Hi");
  if (!/reply stop/i.test(text)) text = `${text} Reply STOP to opt out.`;
  return text.slice(0, 640);
}

export type LeadRow = { phone: string; name: string; source: string };

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted) {
      if (c === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cur += c;
    } else if (c === '"') quoted = true;
    else if (c === "," || c === "\t" || c === ";") {
      out.push(cur.trim());
      cur = "";
    } else cur += c;
  }
  out.push(cur.trim());
  return out;
}

/**
 * People from a spreadsheet (CSV), a pasted list or a contacts file: one row per Australian
 * mobile. Columns are found by their headings (name, mobile/phone/number, source/where/consent/
 * notes); without headings, the cell that's a mobile is the number and the first other is the name.
 * `fallbackSource` is used where a row says nothing about where they agreed.
 */
export function readLeadList(
  text: string,
  fallbackSource: string,
): { rows: LeadRow[]; skipped: number } {
  const source = fallbackSource.trim().slice(0, 200);
  if (/BEGIN:VCARD/i.test(text)) {
    const r = readContactsFile(text);
    return {
      rows: r.found.map((f) => ({ phone: f.phone, name: f.name, source })),
      skipped: r.skipped,
    };
  }
  const lines = text
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .filter((l) => l.trim());
  const rows = new Map<string, LeadRow>();
  let skipped = 0;
  let cols: { name: number; phone: number; source: number } | null = null;
  const first = lines[0] ? splitCsvLine(lines[0]).map((c) => c.toLowerCase()) : [];
  if (first.some((c) => /mobile|phone|number/.test(c))) {
    cols = {
      name: first.findIndex((c) => /name/.test(c)),
      phone: first.findIndex((c) => /mobile|phone|number/.test(c)),
      source: first.findIndex((c) => /source|where|consent|agreed|note/.test(c)),
    };
    lines.shift();
  }
  for (const line of lines) {
    const cells = splitCsvLine(line);
    let phone: string | null = null;
    let name = "";
    let where = "";
    if (cols) {
      phone = normaliseAuMobile(cells[cols.phone] ?? "");
      name = cols.name >= 0 ? (cells[cols.name] ?? "") : "";
      where = cols.source >= 0 ? (cells[cols.source] ?? "") : "";
    } else {
      const at = cells.findIndex((c) => normaliseAuMobile(c));
      phone = at >= 0 ? normaliseAuMobile(cells[at] ?? "") : null;
      name = cells.find((c, i) => i !== at && c && !/\d{6,}/.test(c)) ?? "";
    }
    if (!phone) {
      skipped += 1;
      continue;
    }
    if (!rows.has(phone)) {
      rows.set(phone, {
        phone,
        name: name.replace(/\s+/g, " ").trim().slice(0, 60),
        source: (where.trim() || source).slice(0, 200),
      });
    }
  }
  return { rows: [...rows.values()], skipped };
}

/** What the sales AI knows about Bookaah. Prices come from the same place the app charges. */
export function salesFacts(): string {
  return [
    "Bookaah (bookaah.com) is an SMS booking assistant for independent sex workers in Australia, run by Swimthru Nominees Pty Ltd.",
    "She gets a dedicated Australian mobile number for work (no SIM, no second phone) and uses Bookaah as an app on her phone's Home Screen.",
    "Her AI assistant, which she names (e.g. Jess), texts clients in her words and tone, answers questions about her services and rates from her own menu, and books them into the hours she sets. She switches it on when she's not working; while it's off, client texts come to her as notifications.",
    'She can text her assistant from her own phone: "what have I got tomorrow?", "move my 12pm to 3pm", "text my Melbourne clients I\'m there Monday". Group texts need her YES and a PIN.',
    "Client safety: a shared colour history of client numbers across Bookaah providers (green, orange, red), deposits by her own PayID for any booking she chooses, confirmation texts and reminders before bookings, and optional I'm Safe check-ins with a panic button for outcalls.",
    "Bookaah never takes commission (0%) and never handles clients' money. Data is kept in Australia. Every group text has an opt-out.",
    `Price: from ${PER_MESSAGE} a message. ${dollars(SIGNUP_CENTS)} to start gets ${count(SIGNUP_CREDITS)} messages, with the dedicated number free, full AI features and her personal assistant. Messages never expire. Top-ups any time: ${PACKS_LINE} (the bigger the pack, the cheaper each message). Incoming texts are free. Optional auto top-up.`,
    "The $1,000 first-week guarantee: if Bookaah doesn't make her $1,000 in her first week, Bookaah pays her $1,000. Conditions apply (her assistant must be on for at least 24 hours, among others): bookaah.com/guarantee-terms.",
    "How signing up works (say it this way, and don't quote the price here unless she asks what it costs): sign in at bookaah.com with your mobile, set your menu, hours and assistant, buy your credits, and you're ready to earn more without sitting on your phone for hours texting. Her number arrives as soon as she buys her credits, ready for her ads.",
    "There's a 90-second video on bookaah.com showing it in use.",
    "If she's already a Bookaah customer and asks how to do something, the step-by-step guide is bookaah.com/start. Hand over anything about a payment, her number or her account.",
  ].join("\n");
}

export function salesPrompt(name: string, code?: string | null): string {
  return [
    "You are Bookaah's sales assistant, texting from Bookaah's number. You're talking with an independent sex worker who agreed to hear about Bookaah.",
    name ? `Her name is ${name}.` : "",
    "",
    "What you know (only ever use these facts; never invent features, prices, promises or numbers):",
    salesFacts(),
    "",
    "How to text:",
    "- Warm, friendly, plain Australian English, like a real person who respects her time. No pressure, no hype, no emojis unless she uses them.",
    "- Keep each reply short: one or two sentences, under 300 characters, unless she asks for detail.",
    "- Answer what she asked, then, when it fits, point her to bookaah.com to sign up.",
    `- Put her video link, ${videoLink(code)}, in your replies (it shows Bookaah in action in under 90 seconds), but not in a hand-over or a close, and not again once she says she's watched it.`,
    "- Never judge or comment on her work. Never ask for personal details, photos or her rates.",
    '- Never name anyone at Bookaah, never say how long setup takes, and don\'t start replies with filler like "Good question" or "Great question".',
    "- If she sincerely asks whether you're a person or an AI, say you're Bookaah's AI assistant and that someone from the team can jump in any time.",
    "",
    "Use action handover (with a short holding reply: \"I'll get someone to get back to you shortly.\") when: she asks for a person, she's upset, angry or complaining, she asks something the facts above can't answer (if the facts cover it, even in other words, answer it yourself), she raises legal, tax or safety worries beyond the facts, or anything feels off.",
    "Use action close when she says she's not interested: thank her kindly in one short sentence and don't try again.",
    "Set interested to true when she says she'll sign up, wants to try it, or asks how to start.",
    "Answer only by calling the sales_reply tool.",
  ]
    .filter((l) => l !== null)
    .join("\n");
}

export const SALES_TOOL = {
  type: "function",
  function: {
    name: "sales_reply",
    description: "The text to send her, and what happens next.",
    parameters: {
      type: "object",
      properties: {
        reply: { type: "string", description: "The text to send, under 300 characters." },
        action: { type: "string", enum: ["reply", "handover", "close"] },
        interested: { type: "boolean" },
      },
      required: ["reply", "action", "interested"],
    },
  },
} as const;

export type SalesMessage = { direction: "in" | "out"; body: string };

export function salesChat(
  name: string,
  thread: SalesMessage[],
  code?: string | null,
): ChatMessage[] {
  const out: ChatMessage[] = [{ role: "system", content: salesPrompt(name, code) }];
  for (const m of thread.slice(-30)) {
    const body = m.body.trim();
    if (body) out.push({ role: m.direction === "in" ? "user" : "assistant", content: body });
  }
  return out;
}

export type SalesAnswer = {
  reply: string;
  action: "reply" | "handover" | "close";
  interested: boolean;
};

/** Checks the AI's answer. Anything it can't read becomes a hand-over with a holding reply. */
export function readSalesAnswer(args: unknown): SalesAnswer {
  let data = args;
  if (typeof data === "string") {
    try {
      data = JSON.parse(data);
    } catch {
      data = { reply: data, action: "reply" };
    }
  }
  const d = (data ?? {}) as Record<string, unknown>;
  const action = d["action"] === "handover" || d["action"] === "close" ? d["action"] : "reply";
  let reply = typeof d["reply"] === "string" ? d["reply"].replace(/\s+/g, " ").trim() : "";
  if (reply.length > 480) reply = `${reply.slice(0, 477).trimEnd()}…`;
  if (!reply) {
    return {
      reply: "Thanks, I'll get someone to get back to you shortly.",
      action: "handover",
      interested: false,
    };
  }
  return { reply, action, interested: d["interested"] === true };
}

/** Where a lead stands after the AI's answer. */
export function statusAfter(current: LeadStatus, answer: SalesAnswer): LeadStatus {
  if (current === "signed_up" || current === "opted_out") return current;
  if (answer.action === "handover") return "handover";
  if (answer.action === "close") return "not_interested";
  if (answer.interested || current === "interested") return "interested";
  return "replied";
}

/** Shares people across the trial messages in turn, so each message gets an even group. */
export function trialSplit<T>(people: readonly T[]): { person: T; key: string; text: string }[] {
  return people.map((person, i) => {
    const m = TRIAL_MESSAGES[i % TRIAL_MESSAGES.length]!;
    return { person, key: m.key, text: m.text };
  });
}

const REPLIED: readonly string[] = [
  "replied",
  "interested",
  "handover",
  "not_interested",
  "signed_up",
];

export type TrialResult = {
  key: string;
  label: string;
  people: number;
  texted: number;
  clicked: number;
  paid: number;
  replied: number;
  signedUp: number;
  optedOut: number;
};

/** How each trial message is doing: who it went to, who replied, signed up or opted out. */
export function trialResults(
  leads: readonly {
    variant: string | null;
    status: string;
    clicked_at?: string | null;
    paid_at?: string | null;
  }[],
): TrialResult[] {
  return TRIAL_MESSAGES.map((m) => {
    const group = leads.filter((l) => l.variant === m.key);
    return {
      key: m.key,
      label: m.label,
      people: group.length,
      texted: group.filter((l) => !["new", "queued", "failed"].includes(l.status)).length,
      clicked: group.filter((l) => l.clicked_at).length,
      paid: group.filter((l) => l.paid_at).length,
      replied: group.filter((l) => REPLIED.includes(l.status)).length,
      signedUp: group.filter((l) => l.status === "signed_up").length,
      optedOut: group.filter((l) => l.status === "opted_out").length,
    };
  });
}

/** Her personal link, which tells Bookaah who signed up from which text. */
export function personalLink(code: string): string {
  return `bookaah.com/j/${code}`;
}

/** Puts her personal link in place of the first plain "bookaah.com" in a text. */
export function withPersonalLink(text: string, code: string | null | undefined): string {
  if (!code) return text;
  return text.replace(/bookaah\.com(?![/\w])/i, personalLink(code));
}

/** The longest a lead code gets in practice (4 digits and a letter), for length checks. */
export const LONGEST_CODE = "0000z";

/** Sent once, 3 days after the first message, to leads who never replied. */
export const FOLLOW_UP_MESSAGE =
  "Just checking you saw our text. Bookaah's AI assistant replies to client texts and books them in while you're busy, for just 20c a message, no commissions. See how it works: bookaah.com $1,000 extra in bookings in your first week or we pay you $1,000 (T&Cs apply). Reply STOP to opt out";

export const FOLLOW_UP_AFTER_MS = 3 * 24 * 60 * 60 * 1000;

/** Leads due their one follow-up: still not replied, first text 3 days ago or more. */
export function followUpDue(
  lead: { status: string; sent_at: string | null; followed_up_at: string | null },
  now: Date,
): boolean {
  if (lead.status !== "sent" || lead.followed_up_at || !lead.sent_at) return false;
  return now.getTime() - new Date(lead.sent_at).getTime() >= FOLLOW_UP_AFTER_MS;
}

/** The cookie a personal link leaves on her phone, read when she signs in. 30 days. */
export const LEAD_COOKIE = "bk_lead";
export const LEAD_COOKIE_MAX_AGE = 30 * 24 * 60 * 60;

/** A lead code as it appears in a link: 4 digits and up to 2 letters. */
export function readLeadCode(raw: string | null | undefined): string | null {
  const code = (raw ?? "").trim().toLowerCase();
  return /^\d{4}[a-z]{0,2}$/.test(code) ? code : null;
}

/** The lead code in a Cookie header or document.cookie, if there is one. */
export function leadCodeFromCookies(cookies: string): string | null {
  for (const part of cookies.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === LEAD_COOKIE) return readLeadCode(decodeURIComponent(v.join("=")));
  }
  return null;
}

/** Her personal link to the video page, bookaah.com/v/<code>. */
export function videoLink(code: string | null | undefined): string {
  return code ? `bookaah.com/v/${code}` : "bookaah.com/watch";
}

/** Sent once, 24 hours after the first message, to leads who haven't replied or registered. */
export function videoMessage(code: string | null | undefined): string {
  return `See Bookaah in action in under 90 seconds: ${videoLink(code)} Reply STOP to opt out`;
}

export const VIDEO_AFTER_MS = 24 * 60 * 60 * 1000;

/** Leads due the video text: still not replied or registered, first text 24 hours ago or more. */
export function videoDue(
  lead: { status: string; sent_at: string | null; video_sent_at: string | null },
  now: Date,
): boolean {
  if (lead.status !== "sent" || lead.video_sent_at || !lead.sent_at) return false;
  return now.getTime() - new Date(lead.sent_at).getTime() >= VIDEO_AFTER_MS;
}

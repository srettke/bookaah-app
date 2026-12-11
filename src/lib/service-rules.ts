import { z } from "zod";

import {
  BLOCKED_WORDS,
  CLIENT_TYPES,
  listItem,
  NO_PROTECTION_BLOCKED_STATES,
  SERVICE_LIST,
  type AuState,
  type ClientType,
} from "./service-list";

/** Lower case, letters and digits only, single spaces: "P-spot!" becomes "p spot". */
export function normaliseWords(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Whole words only, so "rim" doesn't match "trim". */
function hasPhrase(normalisedText: string, phrase: string): boolean {
  const p = normaliseWords(phrase);
  return p.length > 0 && ` ${normalisedText} `.includes(` ${p} `);
}

export interface OwnItemLike {
  id: string;
  name: string;
  words: string;
  no_protection: boolean;
}

/** An item from the built-in list (by key) or one of the user's own items (by id). */
export type ItemRef = { key: string } | { ownId: string };

export interface ItemColumns {
  item_key: string | null;
  own_item_id: string | null;
}

export function refOf(i: ItemColumns): ItemRef | null {
  if (i.item_key) return { key: i.item_key };
  if (i.own_item_id) return { ownId: i.own_item_id };
  return null;
}

export function sameItem(a: ItemRef, b: ItemRef): boolean {
  return "key" in a ? "key" in b && a.key === b.key : "ownId" in b && a.ownId === b.ownId;
}

/** How an item is written on cards and bookings, e.g. "DFK" or the user's own wording. */
export function itemLabel(ref: ItemRef, own: readonly OwnItemLike[]): string {
  if ("key" in ref) return listItem(ref.key)?.label ?? "Removed item";
  return own.find((o) => o.id === ref.ownId)?.name ?? "Removed item";
}

export function itemFlagged(ref: ItemRef, own: readonly OwnItemLike[]): boolean {
  if ("key" in ref) return listItem(ref.key)?.noProtection ?? false;
  return own.find((o) => o.id === ref.ownId)?.no_protection ?? false;
}

/** Finds the items a client's text mentions, by name, acronym or client word (scope 4.4.2). */
export function matchItems(text: string, own: readonly OwnItemLike[] = []): ItemRef[] {
  const t = normaliseWords(text);
  const found: ItemRef[] = [];
  for (const item of SERVICE_LIST) {
    if ([item.name, ...item.words].some((w) => hasPhrase(t, w))) found.push({ key: item.key });
  }
  for (const o of own) {
    if ([o.name, ...o.words.split(",")].some((w) => hasPhrase(t, w))) found.push({ ownId: o.id });
  }
  return found;
}

export type OwnItemCheck =
  { ok: false; reason: "empty" | "blocked" } | { ok: true; noProtection: boolean };

/**
 * Checks an item a user adds themselves: refused if it matches the blocked words, and flagged
 * "no protection" automatically if it matches a flagged item in the list (scope 4.4.1).
 */
export function checkOwnItem(name: string, words = ""): OwnItemCheck {
  if (!normaliseWords(name)) return { ok: false, reason: "empty" };
  const t = normaliseWords(`${name} ${words}`);
  if (BLOCKED_WORDS.some((w) => hasPhrase(t, w))) return { ok: false, reason: "blocked" };
  const noProtection = SERVICE_LIST.some(
    (i) => i.noProtection && [i.name, ...i.words].some((w) => hasPhrase(t, w)),
  );
  return { ok: true, noProtection };
}

/** Whether services without protection are switched off in this state. */
export function blocksNoProtection(state: AuState | null | undefined): boolean {
  return state != null && NO_PROTECTION_BLOCKED_STATES.includes(state);
}

/** Whether an item can be part of a booking in this state. */
export function allowedIn(flagged: boolean, state: AuState | null | undefined): boolean {
  return !(flagged && blocksNoProtection(state));
}

export type Kind = "incall" | "outcall";

export interface LengthPrices {
  minutes: number;
  incall_price_cents: number | null;
  outcall_price_cents: number | null;
}

export function lengthPrice(length: LengthPrices, kind: Kind): number | null {
  return kind === "incall" ? length.incall_price_cents : length.outcall_price_cents;
}

export type FeeCharge = "booking" | "per_15_min";

export interface ChosenFee {
  name: string;
  price_cents: number;
  charge: FeeCharge;
  /** Extra minutes, for a fee charged per 15 minutes (extra time). */
  minutes?: number;
}

export function feeCost(fee: ChosenFee): number {
  if (fee.charge === "per_15_min") {
    return fee.price_cents * Math.ceil(Math.max(0, fee.minutes ?? 0) / 15);
  }
  return fee.price_cents;
}

/** Minutes that per-15-minute fees add to the booking. */
export function extraMinutes(fees: readonly ChosenFee[]): number {
  return fees
    .filter((f) => f.charge === "per_15_min")
    .reduce((sum, f) => sum + Math.max(0, f.minutes ?? 0), 0);
}

/**
 * Total = the length's incall or outcall price + each extra chosen from that service + fees
 * (scope 4.4.3).
 */
export function bookingTotal(
  baseCents: number,
  extras: readonly { price_cents: number }[],
  fees: readonly ChosenFee[],
): number {
  return (
    baseCents +
    extras.reduce((sum, x) => sum + x.price_cents, 0) +
    fees.reduce((sum, f) => sum + feeCost(f), 0)
  );
}

export interface ServiceItemLike extends ItemColumns {
  kind: string;
  extra_price_cents: number | null;
}

export interface ServiceSetup {
  id: string;
  name: string;
  copied_from: string | null;
  incall: boolean;
  outcall: boolean;
  lengths: LengthPrices[];
  items: ServiceItemLike[];
}

export interface Offer {
  includedIn: string[];
  extraIn: { service: string; price_cents: number }[];
}

/**
 * What the AI can say about an item (scope 4.4.2): which services include it, and which have it
 * as an extra and at what price. Nothing in either list means it isn't offered, which is also the
 * answer for an item without protection in a state where that's an offence.
 */
export function offerFor(
  ref: ItemRef,
  services: readonly ServiceSetup[],
  opts: { state?: AuState | null; own?: readonly OwnItemLike[] } = {},
): Offer {
  const none: Offer = { includedIn: [], extraIn: [] };
  if (!allowedIn(itemFlagged(ref, opts.own ?? []), opts.state)) return none;
  const offer: Offer = { includedIn: [], extraIn: [] };
  for (const s of services) {
    const row = s.items.find((i) => {
      const r = refOf(i);
      return r !== null && sameItem(r, ref);
    });
    if (!row) continue;
    if (row.kind === "extra")
      offer.extraIn.push({ service: s.name, price_cents: row.extra_price_cents ?? 0 });
    else offer.includedIn.push(s.name);
  }
  return offer;
}

export const isOffered = (o: Offer) => o.includedIn.length > 0 || o.extraIn.length > 0;

/**
 * What a service card lists as included. When a service includes everything the service it was
 * copied from includes, the card says "All of Standard, plus …" (scope 4.4, the design).
 */
export function includedSummary(
  service: ServiceSetup,
  all: readonly ServiceSetup[],
): { base: string | null; refs: ItemRef[] } {
  const included = (s: ServiceSetup) =>
    s.items
      .filter((i) => i.kind === "included")
      .map(refOf)
      .filter((r): r is ItemRef => r !== null);
  const mine = included(service);
  const parent = all.find((s) => s.id === service.copied_from);
  const theirs = parent ? included(parent) : [];
  if (!parent || theirs.length === 0 || !theirs.every((t) => mine.some((m) => sameItem(m, t)))) {
    return { base: null, refs: mine };
  }
  return { base: parent.name, refs: mine.filter((m) => !theirs.some((t) => sameItem(m, t))) };
}

/** Who the provider sees, on until switched off (scope 4.4). */
export function parseWhoISee(v: unknown): Record<ClientType, boolean> {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const out = {} as Record<ClientType, boolean>;
  for (const t of CLIENT_TYPES) out[t.key] = o[t.key] !== false;
  return out;
}

const chosenSchema = z.array(z.object({ name: z.string(), price_cents: z.number() }));

/** The extras or fees saved on a booking, with what each cost. */
export function parseChosen(v: unknown): { name: string; price_cents: number }[] {
  const r = chosenSchema.safeParse(v);
  return r.success ? r.data : [];
}

/** "Standard + BBBJ": the service and any extras, as the booking card shows them (scope 4.4). */
export function serviceWithExtras(serviceName: string, extras: unknown): string {
  return [serviceName, ...parseChosen(extras).map((x) => x.name)].join(" + ");
}

/** "the ACT", or "the ACT and NSW": the states where items without protection are switched off. */
export function blockedStatesText(
  states: readonly AuState[] = NO_PROTECTION_BLOCKED_STATES,
): string {
  const names = states.map((s) => (s === "ACT" || s === "NT" ? `the ${s}` : s));
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1] ?? ""}`;
}

/** Items in the list whose name, label, acronyms or client words contain what's typed. */
export function searchList(query: string): typeof SERVICE_LIST {
  const q = normaliseWords(query);
  if (!q) return SERVICE_LIST;
  return SERVICE_LIST.filter((i) =>
    [i.name, i.label, ...i.words].some((w) => normaliseWords(w).includes(q)),
  );
}

export function searchOwn<T extends OwnItemLike>(own: readonly T[], query: string): T[] {
  const q = normaliseWords(query);
  if (!q) return [...own];
  return own.filter((o) => normaliseWords(`${o.name} ${o.words}`).includes(q));
}

import type { ServiceFull } from "@/hooks/use-app-data";
import { SERVICE_MINUTES } from "@/lib/service-list";
import { includedRefs, serviceExtras, type ItemRef, type ServiceSetup } from "@/lib/service-rules";

/** One length's prices as typed, in dollars. An empty box means it isn't offered. */
export interface PriceDraft {
  minutes: number;
  incall: string;
  outcall: string;
}

export interface ServiceDraft {
  id: string | null;
  /** Standard, GFE or PSE; empty until one is picked. */
  name: string;
  /** Kept as it was: the builder no longer asks for one. */
  description: string;
  copiedFrom: string | null;
  prices: PriceDraft[];
  included: ItemRef[];
  /** Items ticked Extra, each with its price as typed, in dollars. */
  extras: ExtraDraft[];
}

export interface ExtraDraft {
  ref: ItemRef;
  price: string;
}

export const dollarsText = (cents: number | null) => (cents == null ? "" : String(cents / 100));
export const toCents = (v: string) => Math.round(Number(v) * 100);
export const money = (v: string) => v.replace(/[^\d.]/g, "");

/** 15 min, 30 min and 1 hour, plus any other length the service already has. */
export function priceRows(lengths: ServiceSetup["lengths"]): PriceDraft[] {
  const minutes = [...new Set([...SERVICE_MINUTES, ...lengths.map((l) => l.minutes)])].sort(
    (a, b) => a - b,
  );
  return minutes.map((m) => {
    const l = lengths.find((x) => x.minutes === m);
    return {
      minutes: m,
      incall: dollarsText(l?.incall_price_cents ?? null),
      outcall: dollarsText(l?.outcall_price_cents ?? null),
    };
  });
}

/**
 * A new service. "Add another service" starts with everything the last one includes, to add to
 * or take from; the last one's extras are shown first for her to tick Included or Extra again
 * (`carriedExtras`). The prices start empty.
 */
export function blankService(from?: ServiceSetup): ServiceDraft {
  return {
    id: null,
    name: "",
    description: "",
    copiedFrom: from?.id ?? null,
    prices: priceRows([]),
    included: from ? includedRefs(from) : [],
    extras: [],
  };
}

export function draftFrom(s: ServiceFull): ServiceDraft {
  return {
    id: s.id,
    name: s.name,
    description: s.description,
    copiedFrom: s.copied_from,
    prices: priceRows(s.lengths),
    included: includedRefs(s),
    extras: serviceExtras(s).map((x) => ({ ref: x.ref, price: dollarsText(x.price_cents) })),
  };
}

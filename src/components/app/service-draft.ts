import type { ServiceFull } from "@/hooks/use-app-data";
import { refOf, type ItemRef, type ServiceSetup } from "@/lib/service-rules";

export type PickKind = "included" | "extra";

export interface LengthDraft {
  minutes: string;
  incall: string;
  outcall: string;
}
export interface ItemDraft {
  ref: ItemRef;
  kind: PickKind;
  price: string;
}
export interface ServiceDraft {
  id: string | null;
  name: string;
  description: string;
  incall: boolean;
  outcall: boolean;
  copiedFrom: string | null;
  lengths: LengthDraft[];
  items: ItemDraft[];
}

export const blankService: ServiceDraft = {
  id: null,
  name: "",
  description: "",
  incall: true,
  outcall: false,
  copiedFrom: null,
  lengths: [{ minutes: "60", incall: "", outcall: "" }],
  items: [],
};

export const dollarsText = (cents: number | null) => (cents == null ? "" : String(cents / 100));
export const toCents = (v: string) => Math.round(Number(v) * 100);
export const money = (v: string) => v.replace(/[^\d.]/g, "");

/** The parts of a service that "Copy from another service" carries over. */
export function copyParts(
  s: ServiceSetup,
): Pick<ServiceDraft, "incall" | "outcall" | "lengths" | "items"> {
  return {
    incall: s.incall,
    outcall: s.outcall,
    lengths: s.lengths.map((l) => ({
      minutes: String(l.minutes),
      incall: dollarsText(l.incall_price_cents),
      outcall: dollarsText(l.outcall_price_cents),
    })),
    items: s.items.flatMap((i) => {
      const ref = refOf(i);
      return ref
        ? [
            {
              ref,
              kind: i.kind === "extra" ? "extra" : "included",
              price: dollarsText(i.extra_price_cents),
            } as ItemDraft,
          ]
        : [];
    }),
  };
}

export function draftFrom(s: ServiceFull): ServiceDraft {
  return {
    id: s.id,
    name: s.name,
    description: s.description,
    copiedFrom: s.copied_from,
    ...copyParts(s),
  };
}

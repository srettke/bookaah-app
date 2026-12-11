import { describe, expect, it } from "vitest";

import { listItem, SERVICE_CATEGORIES, SERVICE_LIST } from "@/lib/service-list";
import {
  allowedIn,
  bookableExtras,
  bookingTotal,
  checkOwnItem,
  extraMinutes,
  extrasJson,
  feeCost,
  includedRefs,
  includedSummary,
  isOffered,
  itemLabel,
  matchItems,
  offerFor,
  parseExtras,
  parseWhoISee,
  parseWontSee,
  serviceWithExtras,
  withWhoISee,
  type ServiceSetup,
} from "@/lib/service-rules";
import { bookingLine } from "@/lib/format";

const keys = (refs: ReturnType<typeof matchItems>) =>
  refs.map((r) => ("key" in r ? r.key : `own:${r.ownId}`)).sort();

describe("the list of services and acronyms", () => {
  it("has the 78 items Sam kept, each with its own key, in 15 groups", () => {
    expect(SERVICE_LIST).toHaveLength(78);
    expect(new Set(SERVICE_LIST.map((i) => i.key)).size).toBe(78);
    expect(SERVICE_CATEGORIES).toHaveLength(15);
    const names = SERVICE_LIST.map((i) => i.name);
    for (const kept of [
      "Kissing",
      "DFK",
      "BBBJ",
      "Greek",
      "Toys",
      "MILF",
      "Overnight",
      "Filming",
    ]) {
      expect(names).toContain(kept);
    }
    for (const dropped of ["DT", "MSOG", "Tromboning", "Needle play", "GFE", "PSE"]) {
      expect(names).not.toContain(dropped);
    }
  });
  it("flags the items without protection", () => {
    expect(
      SERVICE_LIST.filter((i) => i.noProtection)
        .map((i) => i.key)
        .sort(),
    ).toEqual([
      "atm",
      "mutual_natural_oral",
      "natural_oral",
      "oral_to_completion",
      "oral_without_protection",
      "rimming",
      "rimming_give",
      "rimming_receive",
      "snowballing",
      "swallow",
    ]);
  });
  it("keeps nothing that the blocked words would refuse", () => {
    for (const i of SERVICE_LIST) expect(checkOwnItem(i.name, i.words.join(" ")).ok).toBe(true);
  });
  it("writes items the short way on cards", () => {
    expect(listItem("deep_french_kissing")?.label).toBe("DFK");
    expect(listItem("oral_without_protection")?.label).toBe("BBBJ");
    expect(listItem("light_kissing")?.label).toBe("Kissing");
    expect(listItem("oral_on_me")?.label).toBe("DATY");
  });
});

describe("matching what clients text (4.4.2)", () => {
  it("finds items by acronym or client word, whatever the case", () => {
    expect(keys(matchItems("Do you do BBBJ?"))).toEqual(["oral_without_protection"]);
    expect(keys(matchItems("any dfk"))).toEqual(["deep_french_kissing"]);
    expect(keys(matchItems("Is Greek extra?"))).toEqual(["greek"]);
    expect(keys(matchItems("p-spot massage please"))).toEqual(["massage", "prostate_massage"]);
  });
  it("matches whole words only", () => {
    expect(keys(matchItems("can you trim your hair"))).toEqual([]);
  });
  it("returns every item a shared word could mean", () => {
    expect(keys(matchItems("any anal play?"))).toEqual(["anal_play", "greek"]);
  });
  it("matches the user's own items too", () => {
    const own = [{ id: "o1", name: "Sauna", words: "steam room", no_protection: false }];
    expect(keys(matchItems("Can we use the steam room?", own))).toEqual(["own:o1"]);
  });
});

describe("items users add themselves", () => {
  it("refuses blocked words", () => {
    expect(checkOwnItem("school role play")).toEqual({ ok: false, reason: "blocked" });
    expect(checkOwnItem("Breath play")).toEqual({ ok: false, reason: "blocked" });
    expect(checkOwnItem("  ")).toEqual({ ok: false, reason: "empty" });
  });
  it("flags anything matching an item without protection", () => {
    expect(checkOwnItem("Natural special")).toEqual({ ok: true, noProtection: true });
    expect(checkOwnItem("Sauna", "steam room")).toEqual({ ok: true, noProtection: false });
  });
});

const standard: ServiceSetup = {
  id: "s1",
  name: "Standard",
  copied_from: null,
  incall: true,
  outcall: true,
  lengths: [{ minutes: 60, incall_price_cents: 40000, outcall_price_cents: 45000 }],
  items: [
    { item_key: "light_kissing", own_item_id: null, kind: "included", extra_price_cents: null },
    {
      item_key: "deep_french_kissing",
      own_item_id: null,
      kind: "included",
      extra_price_cents: null,
    },
  ],
};
const gfe: ServiceSetup = {
  id: "s2",
  name: "GFE",
  copied_from: "s1",
  incall: true,
  outcall: true,
  lengths: [{ minutes: 60, incall_price_cents: 50000, outcall_price_cents: 55000 }],
  items: [
    { item_key: "light_kissing", own_item_id: null, kind: "included", extra_price_cents: null },
    {
      item_key: "deep_french_kissing",
      own_item_id: null,
      kind: "included",
      extra_price_cents: null,
    },
    {
      item_key: "oral_without_protection",
      own_item_id: null,
      kind: "included",
      extra_price_cents: null,
    },
  ],
};
const extras = [
  { ref: { key: "oral_without_protection" }, price_cents: 10000 },
  { ref: { key: "greek" }, price_cents: 20000 },
];

describe("what's offered (4.4.2)", () => {
  it("says which services include an item, and its price as an extra", () => {
    const offer = offerFor({ key: "oral_without_protection" }, [standard, gfe], { extras });
    expect(offer).toEqual({ includedIn: ["GFE"], extraPrice: 10000 });
    expect(offerFor({ key: "greek" }, [standard, gfe], { extras })).toEqual({
      includedIn: [],
      extraPrice: 20000,
    });
  });
  it("isn't offered when it's in no service and isn't an extra", () => {
    expect(isOffered(offerFor({ key: "massage" }, [standard, gfe], { extras }))).toBe(false);
  });
  it("switches off items without protection for bookings in the ACT", () => {
    const bbbj = { key: "oral_without_protection" };
    expect(isOffered(offerFor(bbbj, [standard, gfe], { state: "ACT", extras }))).toBe(false);
    expect(isOffered(offerFor(bbbj, [standard, gfe], { state: "WA", extras }))).toBe(true);
    expect(allowedIn(true, "ACT")).toBe(false);
    expect(allowedIn(false, "ACT")).toBe(true);
    expect(allowedIn(true, null)).toBe(true);
  });
  it("writes a copied service as everything in the original, plus what's new", () => {
    const summary = includedSummary(gfe, [standard, gfe]);
    expect(summary.base).toBe("Standard");
    expect(summary.refs.map((r) => itemLabel(r, []))).toEqual(["BBBJ"]);
    expect(includedSummary(standard, [standard, gfe]).base).toBeNull();
  });
});

describe("extras for every service", () => {
  it("reads the extras saved on the profile, leaving out anything unreadable", () => {
    expect(
      parseExtras([
        { key: "greek", price_cents: 20000 },
        { ownId: "o1", price_cents: 5000 },
        { price_cents: 100 },
        { key: "toys", price_cents: -1 },
      ]),
    ).toEqual([
      { ref: { key: "greek" }, price_cents: 20000 },
      { ref: { ownId: "o1" }, price_cents: 5000 },
    ]);
    expect(parseExtras(null)).toEqual([]);
    expect(extrasJson([{ ref: { key: "greek" }, price_cents: 20000 }])).toEqual([
      { key: "greek", price_cents: 20000 },
    ]);
  });
  it("leaves out items taken out of the list, and an extra saved twice", () => {
    const old = {
      ...standard,
      items: [
        ...standard.items,
        { item_key: "lap_dance", own_item_id: null, kind: "included", extra_price_cents: null },
      ],
    };
    expect(includedRefs(old)).toEqual([{ key: "light_kissing" }, { key: "deep_french_kissing" }]);
    expect(
      parseExtras([
        { key: "lap_dance", price_cents: 100 },
        { key: "greek", price_cents: 20000 },
        { key: "greek", price_cents: 30000 },
      ]),
    ).toEqual([{ ref: { key: "greek" }, price_cents: 20000 }]);
  });
  it("offers a booking every extra its service doesn't already include", () => {
    expect(bookableExtras(standard, extras).map((x) => x.ref)).toEqual([
      { key: "oral_without_protection" },
      { key: "greek" },
    ]);
    expect(bookableExtras(gfe, extras).map((x) => x.ref)).toEqual([{ key: "greek" }]);
    expect(bookableExtras(undefined, extras)).toHaveLength(2);
  });
});

describe("booking totals (4.4.3)", () => {
  it("adds the length's price, the extras and the fees", () => {
    expect(
      bookingTotal(
        40000,
        [{ price_cents: 10000 }],
        [{ name: "Travel", price_cents: 5000, charge: "booking" }],
      ),
    ).toBe(55000);
  });
  it("charges extra time per 15 minutes, rounding up, and adds the minutes", () => {
    const fee = {
      name: "Extra time",
      price_cents: 7500,
      charge: "per_15_min" as const,
      minutes: 30,
    };
    expect(feeCost(fee)).toBe(15000);
    expect(feeCost({ ...fee, minutes: 20 })).toBe(15000);
    expect(extraMinutes([fee])).toBe(30);
    expect(bookingTotal(40000, [], [fee])).toBe(55000);
  });
});

describe("cards and settings", () => {
  it("writes the service with its extras, as the booking card shows it", () => {
    expect(serviceWithExtras("Standard", [{ name: "BBBJ", price_cents: 10000 }])).toBe(
      "Standard + BBBJ",
    );
    const line = bookingLine(
      {
        starts_at: new Date(2026, 11, 10, 15, 30).toISOString(),
        ends_at: new Date(2026, 11, 10, 16, 30).toISOString(),
        service_name: "Standard",
        minutes: 60,
        kind: "incall",
        price_cents: 50000,
        extras: [{ name: "BBBJ", price_cents: 10000 }],
      },
      "Dave",
    );
    expect(line).toBe("3:30–4:30 pm · Dave · Standard + BBBJ · 1 hr · Incall · $500");
  });
  it("sees everyone until a client type is switched off", () => {
    expect(parseWhoISee({})).toEqual({
      men: true,
      women: true,
      couples: true,
      trans_nb: true,
      disability: true,
    });
    expect(parseWhoISee({ couples: false }).couples).toBe(false);
  });
  it("keeps 'I won't see' in the user's own words beside who they see", () => {
    expect(parseWontSee({ couples: false, wont_see: "  under 25s " })).toBe("under 25s");
    expect(parseWontSee({})).toBe("");
    expect(parseWontSee(null)).toBe("");
    expect(withWhoISee({ couples: false, wont_see: "under 25s" }, { men: false })).toEqual({
      couples: false,
      wont_see: "under 25s",
      men: false,
    });
  });
});

describe("the picker's search", () => {
  it("finds items by acronym, name or client word as you type", async () => {
    const { searchList, searchOwn, blockedStatesText } = await import("@/lib/service-rules");
    expect(searchList("dfk").map((i) => i.key)).toEqual(["deep_french_kissing"]);
    expect(searchList("gre").map((i) => i.key)).toEqual(["greek"]);
    expect(searchList("")).toHaveLength(78);
    expect(
      searchOwn([{ id: "o1", name: "Sauna", words: "", no_protection: false }], "sau"),
    ).toHaveLength(1);
    expect(blockedStatesText()).toBe("the ACT");
    expect(blockedStatesText(["ACT", "NSW"])).toBe("the ACT and NSW");
  });
});

describe("money", () => {
  it("writes dollars the Australian way", async () => {
    const { money } = await import("@/lib/format");
    expect(money(40000)).toBe("$400");
    expect(money(105000)).toBe("$1,050");
    expect(money(1250)).toBe("$12.50");
  });
});

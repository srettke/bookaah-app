import { describe, expect, it } from "vitest";

import {
  assistantOn,
  localInputValue,
  nextSwitch,
  offChoices,
  switchTimeLabel,
} from "@/lib/assistant";
import { clientRowCls, isKnown, matchesSearch, textPattern } from "@/lib/client-search";
import { lengthName } from "@/lib/format";

const now = new Date(2026, 11, 11, 16, 0);
const later = new Date(2026, 11, 11, 17, 30).toISOString();
const earlier = new Date(2026, 11, 11, 15, 0).toISOString();

describe("the assistant switch", () => {
  it("is on or off as switched until its set time, then turns over", () => {
    expect(assistantOn({ ai_on: true, ai_switch_at: null }, now)).toBe(true);
    expect(assistantOn({ ai_on: false, ai_switch_at: later }, now)).toBe(false);
    expect(assistantOn({ ai_on: false, ai_switch_at: earlier }, now)).toBe(true);
    expect(assistantOn({ ai_on: true, ai_switch_at: earlier }, now)).toBe(false);
  });
  it("says when it next switches, only while that's still to come", () => {
    expect(nextSwitch({ ai_on: false, ai_switch_at: later }, now)?.toISOString()).toBe(later);
    expect(nextSwitch({ ai_on: false, ai_switch_at: earlier }, now)).toBeNull();
    expect(nextSwitch({ ai_on: true, ai_switch_at: null }, now)).toBeNull();
  });
  it("offers off for an hour, three hours, until tomorrow morning or until turned on", () => {
    const choices = offChoices(now);
    expect(choices.map((c) => c.label)).toEqual([
      "For 1 hour",
      "For 3 hours",
      "Until 9 am tomorrow",
      "Until I turn it back on",
    ]);
    expect(choices[0]?.until?.getHours()).toBe(17);
    expect(choices[2]?.until?.getDate()).toBe(12);
    expect(choices[2]?.until?.getHours()).toBe(9);
    expect(choices[3]?.until).toBeNull();
  });
  it("writes the time the way people say it", () => {
    expect(switchTimeLabel(new Date(2026, 11, 11, 17, 30), now)).toBe("5:30 pm today");
    expect(switchTimeLabel(new Date(2026, 11, 12, 9, 0), now)).toBe("9 am tomorrow");
    expect(localInputValue(new Date(2026, 0, 2, 3, 4))).toBe("2026-01-02T03:04");
  });
});

describe("searching clients", () => {
  const client = { id: "c1", nickname: "Dave from Subiaco", phone: "+61412345678" };
  it("finds a client by name, or by their number written either way", () => {
    expect(matchesSearch(client, "")).toBe(true);
    expect(matchesSearch(client, "dave")).toBe(true);
    expect(matchesSearch(client, "0412 345")).toBe(true);
    expect(matchesSearch(client, "+61 412")).toBe(true);
    expect(matchesSearch(client, "678")).toBe(true);
    expect(matchesSearch(client, "Perth")).toBe(false);
    expect(matchesSearch(client, "2 hours")).toBe(false);
  });
  it("finds a client by the words in their messages", () => {
    expect(matchesSearch(client, "hotel", new Set(["c1"]))).toBe(true);
    expect(matchesSearch(client, "hotel", new Set(["c2"]))).toBe(false);
  });
  it("looks for what's typed as plain text, not wildcards", () => {
    expect(textPattern(" 100% sure ")).toBe("%100\\% sure%");
    expect(textPattern("a_b")).toBe("%a\\_b%");
  });
  it("outlines booked and blocked clients", () => {
    expect(isKnown(undefined)).toBe(false);
    expect(isKnown({ booked: 2 })).toBe(true);
    expect(clientRowCls(true, true)).toContain("border-(--bk-ink)");
    expect(clientRowCls(false, true)).toContain("bg-(--bk-blue-soft)");
    expect(clientRowCls(false, false)).toBe("");
  });
});

describe("length names", () => {
  it("writes lengths as the price table does", () => {
    expect([15, 45, 60, 90, 120, 180].map(lengthName)).toEqual([
      "15 min",
      "45 min",
      "1 hour",
      "1.5 hours",
      "2 hours",
      "3 hours",
    ]);
  });
});

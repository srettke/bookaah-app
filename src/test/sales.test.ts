import { describe, expect, it } from "vitest";

import {
  DEFAULT_FIRST_MESSAGE,
  firstMessageFor,
  readLeadList,
  readSalesAnswer,
  salesChat,
  salesFacts,
  salesPrompt,
  statusAfter,
} from "@/lib/sales";

describe("first message", () => {
  it("fills in the first name, or drops it, and always keeps the opt-out", () => {
    expect(firstMessageFor("Hi {name}, it's Bookaah. bookaah.com", "Mia Rose")).toMatch(
      /^Hi Mia, it's/,
    );
    expect(firstMessageFor("Hi {name}, it's Bookaah. bookaah.com", "")).toMatch(/^Hi it's/);
    expect(DEFAULT_FIRST_MESSAGE).not.toMatch(/Sam/);
    expect(firstMessageFor("Hi {name}, check out bookaah.com", "Sarah")).toBe(
      "Hi Sarah, check out bookaah.com Reply STOP to opt out.",
    );
    expect(firstMessageFor(DEFAULT_FIRST_MESSAGE, "Mia").match(/Reply STOP/g)?.length).toBe(1);
  });
});

describe("reading a list", () => {
  it("reads a spreadsheet by its headings", () => {
    const r = readLeadList(
      'Name,Mobile,Source\nMia,0412 345 678,Expo Dec\n"Rose, Jr",+61423456789,\nBad,1234,',
      "Phone call",
    );
    expect(r.rows).toEqual([
      { phone: "+61412345678", name: "Mia", source: "Expo Dec" },
      { phone: "+61423456789", name: "Rose, Jr", source: "Phone call" },
    ]);
    expect(r.skipped).toBe(1);
  });

  it("reads a pasted list without headings, once per number", () => {
    const r = readLeadList(
      "Mia, 0412 345 678\n0423456789 Sarah\n0412345678, Mia again",
      "Agreed by text",
    );
    expect(r.rows.map((x) => [x.phone, x.name])).toEqual([
      ["+61412345678", "Mia"],
      ["+61423456789", ""],
    ]);
  });

  it("reads a contacts file", () => {
    const r = readLeadList("BEGIN:VCARD\nFN:Jade\nTEL:0434 456 789\nEND:VCARD", "Instagram DM");
    expect(r.rows).toEqual([{ phone: "+61434456789", name: "Jade", source: "Instagram DM" }]);
  });
});

describe("the sales AI", () => {
  it("is told the facts, the prices the app charges, and the hand-over rules", () => {
    const p = salesPrompt("Mia");
    expect(p).toContain("Her name is Mia.");
    expect(p).toContain(salesFacts());
    expect(p).toMatch(/handover/);
    expect(p).toMatch(/AI assistant/);
    expect(salesFacts()).toMatch(/\$1,000 first-week guarantee/);
  });

  it("reads the conversation in order", () => {
    const chat = salesChat("", [
      { direction: "out", body: "Hi!" },
      { direction: "in", body: "How much is it?" },
    ]);
    expect(chat.map((m) => m.role)).toEqual(["system", "assistant", "user"]);
  });

  it("checks its answer, and hands over when it can't be read", () => {
    expect(
      readSalesAnswer('{"reply":"It is $200 to start.","action":"reply","interested":false}'),
    ).toEqual({
      reply: "It is $200 to start.",
      action: "reply",
      interested: false,
    });
    expect(readSalesAnswer({ action: "reply" }).action).toBe("handover");
    expect(
      readSalesAnswer({ reply: "x".repeat(600), action: "weird" }).reply.length,
    ).toBeLessThanOrEqual(480);
  });

  it("moves the lead along", () => {
    const a = (action: "reply" | "handover" | "close", interested = false) => ({
      reply: "ok",
      action,
      interested,
    });
    expect(statusAfter("sent", a("reply"))).toBe("replied");
    expect(statusAfter("replied", a("reply", true))).toBe("interested");
    expect(statusAfter("interested", a("reply"))).toBe("interested");
    expect(statusAfter("replied", a("handover"))).toBe("handover");
    expect(statusAfter("replied", a("close"))).toBe("not_interested");
    expect(statusAfter("signed_up", a("close"))).toBe("signed_up");
  });
});

describe("trial first messages", () => {
  it("are plain text, 2 SMS parts at most, name Bookaah and carry the link and opt-out", async () => {
    const { TRIAL_MESSAGES } = await import("@/lib/sales");
    expect(TRIAL_MESSAGES).toHaveLength(5);
    for (const m of TRIAL_MESSAGES) {
      expect(m.text.length).toBeLessThanOrEqual(306);
      expect(/^[\x20-\x7E]+$/.test(m.text)).toBe(true);
      expect(m.text).toContain("Bookaah");
      expect(m.text).toContain("bookaah.com");
      expect(m.text).toMatch(/Reply STOP to opt out$/);
      expect(m.text).not.toMatch(/Sam from/);
    }
  });
});

describe("trial split and results", () => {
  it("shares 75 people evenly, 15 per message, and counts results per message", async () => {
    const { trialSplit, trialResults, TRIAL_MESSAGES } = await import("@/lib/sales");
    const plan = trialSplit(Array.from({ length: 75 }, (_, i) => i));
    for (const m of TRIAL_MESSAGES) expect(plan.filter((p) => p.key === m.key)).toHaveLength(15);
    const results = trialResults([
      { variant: "guarantee", status: "sent" },
      { variant: "guarantee", status: "signed_up" },
      { variant: "guarantee", status: "queued" },
      { variant: "sleep", status: "opted_out" },
      { variant: null, status: "replied" },
    ]);
    const a = results.find((r) => r.key === "guarantee")!;
    expect(a).toMatchObject({ people: 3, texted: 2, replied: 1, signedUp: 1, optedOut: 0 });
    expect(results.find((r) => r.key === "sleep")).toMatchObject({ texted: 1, optedOut: 1 });
  });

  it("all say $1,000 extra in bookings", async () => {
    const { TRIAL_MESSAGES } = await import("@/lib/sales");
    for (const m of TRIAL_MESSAGES) expect(m.text).toContain("$1,000 extra in bookings");
  });
});

describe("the sales assistant never names Sam", () => {
  it("leaves Sam out of what it's told and what it says", async () => {
    const { salesPrompt, readSalesAnswer } = await import("@/lib/sales");
    expect(salesPrompt("Mia")).not.toMatch(/\bSam\b/);
    expect(salesPrompt("Mia")).not.toMatch(/10 minutes/);
    expect(salesPrompt("Mia")).toContain("I'll get someone to get back to you shortly.");
    expect(readSalesAnswer({}).reply).not.toMatch(/Sam/);
  });
});

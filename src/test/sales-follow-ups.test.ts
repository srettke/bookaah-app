import { describe, expect, it } from "vitest";

import {
  FOLLOW_UP_MESSAGE,
  LONGEST_CODE,
  TRIAL_MESSAGES,
  followUpDue,
  leadCodeFromCookies,
  personalLink,
  readLeadCode,
  salesPrompt,
  videoDue,
  videoLink,
  videoMessage,
  trialResults,
  withPersonalLink,
} from "@/lib/sales";
import { nudgeDue, nudgeText, quietHours } from "@/lib/signup-nudges";

const H = 60 * 60 * 1000;

describe("personal links", () => {
  it("swap the first plain bookaah.com for bookaah.com/j/<code>", () => {
    expect(withPersonalLink("See bookaah.com now", "3193")).toBe("See bookaah.com/j/3193 now");
    expect(withPersonalLink("bookaah.com/app and bookaah.com", "3193")).toBe(
      "bookaah.com/app and bookaah.com/j/3193",
    );
    expect(withPersonalLink("See bookaah.com", null)).toBe("See bookaah.com");
    expect(personalLink("3193b")).toBe("bookaah.com/j/3193b");
  });

  it("keep every trial message and the follow-up inside 2 SMS parts", () => {
    for (const text of [...TRIAL_MESSAGES.map((m) => m.text), FOLLOW_UP_MESSAGE]) {
      const linked = withPersonalLink(text, LONGEST_CODE);
      expect(linked).toContain(`bookaah.com/j/${LONGEST_CODE}`);
      expect(linked.length).toBeLessThanOrEqual(306);
      expect(/^[\x20-\x7E]+$/.test(linked)).toBe(true);
    }
  });

  it("read codes from the link and the cookie", () => {
    expect(readLeadCode("3193")).toBe("3193");
    expect(readLeadCode("3193B")).toBe("3193b");
    expect(readLeadCode("31")).toBeNull();
    expect(readLeadCode("3193; DROP")).toBeNull();
    expect(leadCodeFromCookies("a=1; bk_lead=7712; b=2")).toBe("7712");
    expect(leadCodeFromCookies("a=1")).toBeNull();
  });
});

describe("follow-up to leads who never replied", () => {
  const now = new Date("2026-12-16T03:00:00Z");
  it("goes once, 3 days after the first text, only if they haven't replied", () => {
    const sent = (h: number) => new Date(now.getTime() - h * H).toISOString();
    expect(followUpDue({ status: "sent", sent_at: sent(72), followed_up_at: null }, now)).toBe(
      true,
    );
    expect(followUpDue({ status: "sent", sent_at: sent(71), followed_up_at: null }, now)).toBe(
      false,
    );
    expect(followUpDue({ status: "replied", sent_at: sent(80), followed_up_at: null }, now)).toBe(
      false,
    );
    expect(followUpDue({ status: "sent", sent_at: sent(80), followed_up_at: sent(1) }, now)).toBe(
      false,
    );
  });
  it("never names Sam", () => expect(FOLLOW_UP_MESSAGE).not.toMatch(/Sam/));
});

describe("nudges for registered but unpaid", () => {
  const reg = new Date("2026-12-13T00:00:00Z");
  const at = (h: number) => new Date(reg.getTime() + h * H);
  it("are due at 2 hours, 24 hours and 3 days, one at a time", () => {
    expect(nudgeDue(reg, 0, at(1))).toBeNull();
    expect(nudgeDue(reg, 0, at(2))).toEqual({ send: true, index: 0, nextCount: 1 });
    expect(nudgeDue(reg, 1, at(5))).toBeNull();
    expect(nudgeDue(reg, 1, at(24))).toEqual({ send: true, index: 1, nextCount: 2 });
    expect(nudgeDue(reg, 2, at(72))).toEqual({ send: true, index: 2, nextCount: 3 });
    expect(nudgeDue(reg, 3, at(100))).toBeNull();
  });
  it("skip a passed nudge rather than send several at once, and skip stale ones", () => {
    expect(nudgeDue(reg, 0, at(30))).toEqual({ send: true, index: 1, nextCount: 2 });
    expect(nudgeDue(reg, 0, at(100))).toEqual({ send: false, index: 2, nextCount: 3 });
  });
  it("wait overnight where she is", () => {
    // 03:00 UTC = 2pm in Sydney (summer), 11am in Perth.
    expect(quietHours(new Date("2026-12-13T03:00:00Z"), "Australia/Sydney")).toBe(false);
    // 12:00 UTC = 11pm in Sydney, 8pm in Perth.
    expect(quietHours(new Date("2026-12-13T12:00:00Z"), "Australia/Sydney")).toBe(true);
    expect(quietHours(new Date("2026-12-13T12:00:00Z"), "Australia/Perth")).toBe(false);
    expect(quietHours(new Date("2026-12-13T03:00:00Z"), "Not/AZone")).toBe(false);
  });
  it("say Bookaah, link to the app and never name Sam; no STOP line, as she's registered", () => {
    for (const text of [
      nudgeText(0, false),
      nudgeText(0, true),
      nudgeText(1, true),
      nudgeText(2, false),
    ]) {
      expect(text).toMatch(/^Bookaah: /);
      expect(text).toContain("bookaah.com/app");
      expect(text).not.toMatch(/STOP/);
      expect(text).not.toMatch(/Sam/);
      expect(text.length).toBeLessThanOrEqual(306);
    }
  });
});

describe("the video", () => {
  const now = new Date("2026-12-14T03:00:00Z");
  const sent = (h: number) => new Date(now.getTime() - h * H).toISOString();
  it("goes 24 hours after the first text, once, only to leads who haven't replied or registered", () => {
    expect(videoDue({ status: "sent", sent_at: sent(24), video_sent_at: null }, now)).toBe(true);
    expect(videoDue({ status: "sent", sent_at: sent(23), video_sent_at: null }, now)).toBe(false);
    expect(videoDue({ status: "replied", sent_at: sent(30), video_sent_at: null }, now)).toBe(
      false,
    );
    expect(videoDue({ status: "signed_up", sent_at: sent(30), video_sent_at: null }, now)).toBe(
      false,
    );
    expect(videoDue({ status: "sent", sent_at: sent(30), video_sent_at: sent(1) }, now)).toBe(
      false,
    );
  });
  it("is one SMS part with her personal video link", () => {
    expect(videoMessage("3193")).toBe(
      "See Bookaah in action in under 90 seconds: bookaah.com/v/3193 Reply STOP to opt out",
    );
    expect(videoMessage(LONGEST_CODE).length).toBeLessThanOrEqual(160);
    expect(videoLink(null)).toBe("bookaah.com/watch");
  });
  it("is in the 2-hour unpaid nudge and the sales assistant's replies", () => {
    expect(nudgeText(0, true, "3193")).toContain("bookaah.com/v/3193");
    expect(nudgeText(0, false, "3193")).toContain("bookaah.com/v/3193");
    expect(salesPrompt("Mia", "3193")).toContain("bookaah.com/v/3193");
  });
});

describe("trial results count taps and payments", () => {
  it("per message", () => {
    const r = trialResults([
      { variant: "sleep", status: "signed_up", clicked_at: "x", paid_at: "y" },
      { variant: "sleep", status: "sent", clicked_at: "x", paid_at: null },
      { variant: "sleep", status: "sent", clicked_at: null, paid_at: null },
    ]).find((t) => t.key === "sleep")!;
    expect(r).toMatchObject({ people: 3, clicked: 2, paid: 1, signedUp: 1 });
  });
});

import { describe, expect, it } from "vitest";

import { creditsFor } from "@/lib/credits";
import {
  adsText,
  AI_OFF_TEXT,
  AWAY_TEXT,
  firstBookingText,
  HOME_SCREEN_TEXT,
  inviteText,
  missText,
  missingTips,
  numberReadyText,
  onboardDue,
  PAID_TEXT,
  tipsText,
  weekText,
  type OnboardFacts,
} from "@/lib/onboarding";
import { readReferralCode, referralCodeFromCookies, referralPaidText } from "@/lib/referrals";

const H = 60 * 60 * 1000;
const NUMBER_AT = new Date("2026-12-14T02:00:00Z");
const after = (ms: number) => new Date(NUMBER_AT.getTime() + ms);

function facts(over: Partial<OnboardFacts> = {}): OnboardFacts {
  return {
    now: after(H),
    numberAt: NUMBER_AT,
    number: "+61420166231",
    paidAt: new Date(NUMBER_AT.getTime() - 60_000),
    credits: 1000,
    outOfCreditsAt: null,
    lastSeenAt: null,
    aiOn: true,
    clientTexted: true,
    pushOn: true,
    aiBookings: 0,
    weekBookings: { count: 0, cents: 0 },
    has: {
      services: true,
      hours: true,
      arrival: true,
      payid: true,
      pin: true,
      textedAssistant: true,
    },
    referralCode: "9021",
    sent: {},
    ...over,
  };
}

describe("texts to new customers", () => {
  it("says nothing to someone who hasn't paid or got a number", () => {
    expect(onboardDue(facts({ paidAt: null, numberAt: null }))).toBeNull();
  });

  it("reminds her a day after her number about ads, her assistant and the Home Screen", () => {
    const day = after(24 * H + 60_000);
    expect(onboardDue(facts({ now: day, clientTexted: false }))?.key).toBe("ads");
    expect(onboardDue(facts({ now: day, aiOn: false }))?.key).toBe("ai_on");
    expect(onboardDue(facts({ now: day, pushOn: false }))?.key).toBe("home_screen");
    expect(onboardDue(facts({ now: day }))).toBeNull();
    // Too early, and too late (she joined before this was built).
    expect(onboardDue(facts({ now: after(20 * H), clientTexted: false }))).toBeNull();
    expect(onboardDue(facts({ now: after(80 * H), clientTexted: false }))?.key).not.toBe("ads");
  });

  it("sends one a day at most, but her first booking straight away", () => {
    const day = after(24 * H + 60_000);
    const sent = { ads: day.toISOString(), last: day.toISOString() };
    expect(onboardDue(facts({ now: after(25 * H), aiOn: false, sent }))).toBeNull();
    expect(onboardDue(facts({ now: after(25 * H), aiOn: false, sent, aiBookings: 1 }))?.key).toBe(
      "first_booking",
    );
    expect(
      onboardDue(
        facts({ now: after(25 * H), sent: { ...sent, first_booking: "x" }, aiBookings: 1 }),
      ),
    ).toBeNull();
  });

  it("gives tips on day 3 for what she hasn't done", () => {
    const f = facts({
      now: after(72 * H),
      aiOn: false,
      has: { ...facts().has, services: false },
      sent: { ai_on: after(24 * H).toISOString(), last: after(24 * H).toISOString() },
    });
    expect(onboardDue(f)).toEqual({ key: "tips", text: tipsText(f) });
    expect(missingTips(f).slice(0, 2)).toEqual([
      "switch your assistant on while you're not working",
      "add your menu and prices so she can quote and book",
    ]);
    expect(tipsText(facts())).toMatch(/using everything/);
  });

  it("sums up her first week, then invites her to share her link", () => {
    const week = facts({ now: after(7 * 24 * H), weekBookings: { count: 3, cents: 150000 } });
    expect(onboardDue(week)?.text).toBe(
      "Bookaah: your first week is done. You had 3 bookings worth $1,500. Keep your assistant on while you're not working and she'll keep them coming.",
    );
    const invite = facts({
      now: after(8 * 24 * H),
      weekBookings: { count: 3, cents: 150000 },
      sent: { week: "x" },
    });
    expect(onboardDue(invite)?.text).toBe(inviteText("9021"));
    // No invite without a booking.
    expect(onboardDue({ ...invite, weekBookings: { count: 0, cents: 0 } })).toBeNull();
  });

  it("misses her 1, 3 and 7 days after her credits run out, each once per time", () => {
    const out = new Date("2026-12-20T02:00:00Z");
    const base = facts({ credits: 0, outOfCreditsAt: out, numberAt: null, sent: {} });
    const at = (d: number) => new Date(out.getTime() + d * 24 * H + 60_000);
    expect(onboardDue({ ...base, now: at(1) })?.text).toBe(missText(1));
    expect(onboardDue({ ...base, now: at(3) })?.text).toBe(missText(3));
    expect(onboardDue({ ...base, now: at(7) })?.text).toBe(missText(7));
    expect(onboardDue({ ...base, now: at(1), credits: 400 })).toBeNull();
    const key = `miss1:${out.toISOString()}`;
    expect(onboardDue({ ...base, now: at(1), sent: { [key]: "x" } })).toBeNull();
  });

  it("nudges her after 3 days without opening Bookaah", () => {
    const seen = after(10 * 24 * H);
    const f = facts({ lastSeenAt: seen, now: new Date(seen.getTime() + 72 * H + 60_000) });
    expect(onboardDue(f)?.text).toBe(AWAY_TEXT);
  });

  it("keeps every text to one SMS, names Bookaah and has no STOP line", () => {
    for (const text of [
      PAID_TEXT,
      adsText("+61420166231"),
      AI_OFF_TEXT,
      HOME_SCREEN_TEXT,
      firstBookingText(),
      tipsText(facts({ aiOn: false, clientTexted: false })),
      weekText(facts()),
      weekText(facts({ weekBookings: { count: 12, cents: 1234500 } })),
      inviteText("9021z"),
      missText(1),
      missText(3),
      missText(7),
      AWAY_TEXT,
      referralPaidText(),
      numberReadyText("+61466643405"),
    ]) {
      expect(text).toMatch(/^Bookaah: /);
      expect(text).not.toMatch(/STOP|Sam/);
      expect(creditsFor(text)).toBeLessThanOrEqual(2);
    }
  });
});

describe("number ready", () => {
  it("tells her the number in the usual format", () => {
    expect(numberReadyText("+61420166231")).toBe(
      "Bookaah: good news, your Bookaah number is ready: 0420 166 231. Put it on your ads and switch your assistant on. Step by step: bookaah.com/start",
    );
  });
});

describe("invite links", () => {
  it("reads codes from links and cookies", () => {
    expect(readReferralCode("9021")).toBe("9021");
    expect(readReferralCode("9021B")).toBe("9021b");
    expect(readReferralCode("90")).toBeNull();
    expect(referralCodeFromCookies("a=1; bk_ref=1234a")).toBe("1234a");
    expect(referralCodeFromCookies("bk_lead=1234")).toBeNull();
  });
});

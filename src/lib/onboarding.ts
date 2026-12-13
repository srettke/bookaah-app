/**
 * Texts from Bookaah to its customers as they get going (owner's register, 13 Dec 2026): what to
 * do after paying, reminders to put the number on her ads, switch her assistant on and add
 * Bookaah to her Home Screen, her first booking, tips on day 3 for what she hasn't done yet, her
 * first week's results, an invite-a-friend link, "we miss you" after her credits run out, and a
 * nudge after 3 days without opening Bookaah. They come from the sales number, paid by Bookaah,
 * never overnight in her time zone, at most one a day (her first booking aside). She's a
 * registered customer, so they carry no STOP line (owner's decision), but anyone who has replied
 * STOP to that number is never texted. Pure, so every rule and word is tested; sending is
 * onboarding.server.ts.
 */
import { money } from "./format";
import { formatPhone } from "./phone";
import { REFERRAL_CREDITS, referralLink } from "./referrals";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
/** A text this late (the job was off, or she joined before this was built) isn't sent. */
export const ONBOARD_STALE_MS = 2 * DAY;
/** At most one of these texts a day, her first booking aside. */
export const ONBOARD_GAP_MS = 20 * HOUR;

export const START_LINK = "bookaah.com/start";
const APP_LINK = "bookaah.com/app";

/** Straight after she pays the sign-up, before her number may be ready (owner's request). */
export const PAID_TEXT = `Bookaah: payment received, thank you! Your number is on its way. Here's how to get it and start taking bookings: ${START_LINK}`;

/** When her number comes through (owner's request, 13 Dec 2026). */
export function numberReadyText(number: string): string {
  return `Bookaah: good news, your Bookaah number is ready: ${formatPhone(number)}. Put it on your ads and switch your assistant on. Step by step: ${START_LINK}`;
}

export type OnboardFacts = {
  now: Date;
  /** When her number was ready (her welcome text went). */
  numberAt: Date | null;
  number: string | null;
  paidAt: Date | null;
  credits: number;
  outOfCreditsAt: Date | null;
  lastSeenAt: Date | null;
  aiOn: boolean;
  /** A client (not her own phone) has texted her Bookaah number. */
  clientTexted: boolean;
  /** Notifications reach at least one of her phones. */
  pushOn: boolean;
  /** Bookings her assistant made for her (test bookings left out). */
  aiBookings: number;
  /** Bookings in her first 7 days with her number, and what they're worth. */
  weekBookings: { count: number; cents: number };
  has: {
    services: boolean;
    hours: boolean;
    arrival: boolean;
    payid: boolean;
    pin: boolean;
    textedAssistant: boolean;
  };
  referralCode: string | null;
  /** What's been sent: key → when. "last" is the latest. */
  sent: Record<string, string>;
};

export type OnboardText = { key: string; text: string };

const at = (d: Date | null, plus: number) => (d ? d.getTime() + plus : null);

/** Due at `when`, and not so late that it would read oddly. */
function dueWindow(when: number | null, now: Date): boolean {
  if (when === null) return false;
  const late = now.getTime() - when;
  return late >= 0 && late <= ONBOARD_STALE_MS;
}

/** Things she hasn't done yet, most useful first, for the day-3 tips. */
export function missingTips(f: OnboardFacts): string[] {
  const tips: [boolean, string][] = [
    [!f.clientTexted, "put your Bookaah number on your ads"],
    [!f.aiOn, "switch your assistant on while you're not working"],
    [!f.has.services, "add your menu and prices so she can quote and book"],
    [!f.has.hours, "set your working hours"],
    [!f.pushOn, "add Bookaah to your Home Screen and turn on notifications"],
    [!f.has.arrival, "add an Arrival template so confirmed clients get directions"],
    [!f.has.payid, "add your PayID if you'd like deposits"],
    [
      !f.has.textedAssistant,
      'text your assistant from your phone, e.g. "what have I got tomorrow?"',
    ],
  ];
  return tips.filter(([missing]) => missing).map(([, tip]) => tip);
}

export function tipsText(f: OnboardFacts): string {
  const tips = missingTips(f).slice(0, 2);
  if (tips.length === 0) {
    return "Bookaah: day 3 and you're using everything. Nice work! Tip: rate each client after you see them, so you and other workers know who's safe.";
  }
  const list = tips.length === 2 ? `${tips[0]}, and ${tips[1]}` : tips[0];
  return `Bookaah: a tip for day 3. To get more bookings, ${list}. Step by step: ${START_LINK}`;
}

export function weekText(f: OnboardFacts): string {
  const { count, cents } = f.weekBookings;
  if (count === 0) {
    return `Bookaah: that's your first week. No bookings yet, so let's change that: make sure your number is on your ads and your assistant is switched on. Step by step: ${START_LINK}`;
  }
  return `Bookaah: your first week is done. You had ${count} booking${count === 1 ? "" : "s"} worth ${money(cents)}. Keep your assistant on while you're not working and she'll keep them coming.`;
}

export function inviteText(code: string): string {
  return `Bookaah: know another worker who'd love an assistant? Send her your link: ${referralLink(code)} When she joins, you get ${REFERRAL_CREDITS} free messages.`;
}

export function missText(day: 1 | 3 | 7): string {
  if (day === 1) {
    return `Bookaah: you're out of messages, so your assistant has stopped replying to clients. Top up to get her booking again: ${APP_LINK}`;
  }
  if (day === 3) {
    return `Bookaah: your assistant is still paused and client texts are going unanswered. Top up from $30 and she'll pick up where she left off: ${APP_LINK}`;
  }
  return `Bookaah: we miss you! Your number, clients and assistant are all still here. Top up any time and you're back taking bookings: ${APP_LINK}`;
}

export const AWAY_TEXT = `Bookaah: you haven't opened Bookaah for a few days. Check your messages and calendar so you don't miss a booking: ${APP_LINK}`;

export function firstBookingText(): string {
  return "Bookaah: your assistant just made your first booking! That's the first of many. Keep her switched on while you're not working and she'll keep booking for you.";
}

export function adsText(number: string | null): string {
  const n = number ? formatPhone(number) : "your Bookaah number";
  return `Bookaah: no clients have texted ${n} yet. Put it on your ads so your assistant can start booking for you. Step by step: ${START_LINK}`;
}

export const AI_OFF_TEXT =
  "Bookaah: your assistant is still switched off, so client texts are waiting for you. Switch her on from Home in Bookaah while you're not working and she'll reply and book for you.";

export const HOME_SCREEN_TEXT = `Bookaah: add Bookaah to your Home Screen and turn on notifications, so you hear about every client text and booking. Open ${APP_LINK} in your phone's browser and follow the steps.`;

/**
 * The one text due for her now, or null. Each is claimed by its key in `sent` so it goes once;
 * the "we miss you" and "not opened" texts are keyed by when her credits ran out or when she was
 * last in, so they can come again another time.
 */
export function onboardDue(f: OnboardFacts): OnboardText | null {
  const { now, sent } = f;
  if (!f.paidAt && !f.numberAt) return null;
  const last = sent["last"] ? new Date(sent["last"]).getTime() : 0;
  const spaced = now.getTime() - last >= ONBOARD_GAP_MS;

  // Her first booking: straight away, whatever else went today.
  if (f.aiBookings > 0 && !sent["first_booking"] && f.numberAt) {
    return { key: "first_booking", text: firstBookingText() };
  }
  if (!spaced) return null;

  const options: (OnboardText | null)[] = [];
  if (f.numberAt) {
    if (!sent["ads"] && !f.clientTexted && dueWindow(at(f.numberAt, DAY), now))
      options.push({ key: "ads", text: adsText(f.number) });
    if (!sent["ai_on"] && !f.aiOn && dueWindow(at(f.numberAt, DAY), now))
      options.push({ key: "ai_on", text: AI_OFF_TEXT });
    if (!sent["home_screen"] && !f.pushOn && dueWindow(at(f.numberAt, DAY), now))
      options.push({ key: "home_screen", text: HOME_SCREEN_TEXT });
    if (!sent["tips"] && dueWindow(at(f.numberAt, 3 * DAY), now))
      options.push({ key: "tips", text: tipsText(f) });
    if (!sent["week"] && dueWindow(at(f.numberAt, 7 * DAY), now))
      options.push({ key: "week", text: weekText(f) });
    if (
      !sent["invite"] &&
      f.referralCode &&
      f.weekBookings.count + f.aiBookings > 0 &&
      // A day after her week's results, so they don't land together.
      dueWindow(at(f.numberAt, 8 * DAY), now)
    )
      options.push({ key: "invite", text: inviteText(f.referralCode) });
  }
  if (f.outOfCreditsAt && f.credits <= 0) {
    const stamp = f.outOfCreditsAt.toISOString();
    for (const day of [7, 3, 1] as const) {
      const key = `miss${day}:${stamp}`;
      if (!sent[key] && dueWindow(at(f.outOfCreditsAt, day * DAY), now)) {
        options.push({ key, text: missText(day) });
        break;
      }
    }
  }
  if (f.lastSeenAt && f.credits > 0 && f.numberAt) {
    const key = `away:${f.lastSeenAt.toISOString()}`;
    if (!sent[key] && dueWindow(at(f.lastSeenAt, 3 * DAY), now))
      options.push({ key, text: AWAY_TEXT });
  }
  return options.find(Boolean) ?? null;
}

import { describe, expect, it } from "vitest";

import { parseTemplates, parseTone, type DayHours } from "@/lib/app-types";
import {
  bookingAlertText,
  chatMessages,
  checkBooking,
  clientLabel,
  chosenExtras,
  clientChangedText,
  cleanReply,
  CONFIRM_SHORTLY_TEXT,
  HAND_OVER_TEXT,
  LET_YOU_KNOW_TEXT,
  notWorkingText,
  parseDecision,
  planReply,
  signed,
  skipReason,
  stuckText,
  systemPrompt,
  withoutRepeatedOpening,
  repliedToday,
  type AiContext,
  type AiMessageRow,
  type Decision,
} from "@/lib/ai-reply";
import { clashes, fitsFreeTime, freeTimes, hoursOn, nextWorkStart } from "@/lib/availability";
import { creditsFor } from "@/lib/credits";
import { aiAlertNotification } from "@/lib/notify";
import { clockIn, dayKeyIn, dayLabel, providerTimeZone, zonedTime } from "@/lib/zoned-time";

const PERTH = "Australia/Perth";
// Tuesday 15 December 2026, 9:00 am in Perth.
const NOW = new Date("2026-12-15T01:00:00Z");
const HOURS: DayHours[] = [0, 1, 2, 3, 4, 5, 6].map((day) => ({
  day,
  on: day === 2 || day === 3,
  start: "10:00",
  end: "18:00",
}));
// A booking 12–1 pm on the Tuesday, 15 minutes' buffer either side.
const BUSY = [
  { starts_at: "2026-12-15T04:00:00Z", ends_at: "2026-12-15T05:00:00Z", status: "booked" },
];

function context(patch: Partial<AiContext> = {}): AiContext {
  const freeDays = freeTimes({
    weekly: HOURS,
    overrides: [],
    busy: BUSY,
    bufferMinutes: 15,
    now: NOW,
    zone: PERTH,
  });
  return {
    now: NOW,
    zone: PERTH,
    workingName: "Sarah",
    assistantName: "Jess",
    tone: parseTone({}),
    examples: [{ client: "hey you free?", reply: "Hey hun, yes from 12" }],
    personalLink: "https://example.com/sarah",
    templates: parseTemplates({ arrival: "Come up to 4B" }),
    services: [
      {
        id: "svc-1",
        name: "Standard",
        description: "",
        incall: true,
        outcall: true,
        lengths: [
          { minutes: 30, incall_price_cents: 25000, outcall_price_cents: 30000 },
          { minutes: 60, incall_price_cents: 40000, outcall_price_cents: 45000 },
        ],
        included: ["Kissing"],
        extras: [{ label: "Shower together", price_cents: 5000 }],
      },
    ],
    fees: [],
    sees: ["Men"],
    wontSee: "",
    freeDays,
    whereabouts: [{ day: "2026-12-15", text: "In the city at my apartment" }],
    busy: BUSY,
    bufferMinutes: 15,
    workingUntil: null,
    nextStart: new Date("2026-12-15T02:00:00Z"),
    client: { nickname: "Tom", colour: "green", address: "", bookings: [] },
    conversation: [
      { from: "client", body: "Hey, are you free today?" },
      { from: "client", body: "1 hour" },
    ],
    ...patch,
  };
}

const decision = (d: Partial<Decision>): Decision => ({ reply: "", action: "reply", ...d });
const booking = (b: Partial<NonNullable<Decision["booking"]>>) => ({
  date: "2026-12-15",
  start: "14:00",
  minutes: 60,
  service: "S1",
  kind: "incall" as const,
  address: "",
  ...b,
});

describe("time in her time zone", () => {
  it("turns her local time into the moment it happens", () => {
    expect(zonedTime("2026-12-15", "12:00", PERTH).toISOString()).toBe("2026-12-15T04:00:00.000Z");
    // Sydney is on daylight time in December (UTC+11).
    expect(zonedTime("2026-12-15", "12:00", "Australia/Sydney").toISOString()).toBe(
      "2026-12-15T01:00:00.000Z",
    );
    expect(dayKeyIn(NOW, PERTH)).toBe("2026-12-15");
    expect(dayLabel("2026-12-15")).toBe("Tue 15 Dec");
    expect(clockIn(new Date("2026-12-15T04:30:00Z"), PERTH)).toBe("12:30pm");
    expect(clockIn(NOW, PERTH)).toBe("9am");
  });

  it("uses the state she's based in, else the phone's zone, else Sydney's", () => {
    expect(providerTimeZone("Australia/Brisbane", "WA")).toBe(PERTH);
    expect(providerTimeZone("Australia/Brisbane", null)).toBe("Australia/Brisbane");
    expect(providerTimeZone("Not/AZone", null)).toBe("Australia/Sydney");
  });
});

describe("free times", () => {
  it("takes bookings and their buffer out of her hours", () => {
    const [today] = freeTimes({
      weekly: HOURS,
      overrides: [],
      busy: BUSY,
      bufferMinutes: 15,
      now: NOW,
      zone: PERTH,
    });
    expect(today?.free.map((s) => `${clockIn(s.start, PERTH)}-${clockIn(s.end, PERTH)}`)).toEqual([
      "10am-11:45am",
      "1:15pm-6pm",
    ]);
  });

  it("follows a day off or a day's own hours from the calendar", () => {
    const off = [{ day: "2026-12-15", is_off: true, start_time: null, end_time: null }];
    expect(hoursOn("2026-12-15", HOURS, off, PERTH)).toBeNull();
    const own = [
      { day: "2026-12-15", is_off: false, start_time: "14:00:00", end_time: "20:00:00" },
    ];
    expect(clockIn(hoursOn("2026-12-15", HOURS, own, PERTH)!.end, PERTH)).toBe("8pm");
  });

  it("runs hours that end after midnight into the next day", () => {
    const late: DayHours[] = [{ day: 2, on: true, start: "20:00", end: "02:00" }];
    const span = hoursOn("2026-12-15", late, [], PERTH)!;
    expect(dayKeyIn(span.end, PERTH)).toBe("2026-12-16");
  });

  it("says whether a booking fits, clashes, and when she next starts", () => {
    const days = freeTimes({
      weekly: HOURS,
      overrides: [],
      busy: BUSY,
      bufferMinutes: 15,
      now: NOW,
      zone: PERTH,
    });
    const at = (hhmm: string) => zonedTime("2026-12-15", hhmm, PERTH);
    expect(fitsFreeTime(at("14:00"), at("15:00"), days)).toBe(true);
    expect(fitsFreeTime(at("17:30"), at("18:30"), days)).toBe(false);
    expect(clashes(at("13:00"), at("14:00"), BUSY, 15)).toBe(true);
    expect(clashes(at("13:15"), at("14:15"), BUSY, 15)).toBe(false);
    expect(clockIn(nextWorkStart(HOURS, [], NOW, PERTH)!, PERTH)).toBe("10am");
  });
});

describe("tours in another time zone", () => {
  // Based in Perth, on tour in Sydney on Wednesday 16 December.
  const zoneOn = (day: string) => (day === "2026-12-16" ? "Australia/Sydney" : PERTH);
  const tourDays = () =>
    freeTimes({
      weekly: HOURS,
      overrides: [],
      busy: [],
      bufferMinutes: 15,
      now: NOW,
      zone: PERTH,
      zoneOn,
    });

  it("works out the tour days' hours in the tour's time", () => {
    const wed = tourDays().find((d) => d.day === "2026-12-16")!;
    expect(wed.zone).toBe("Australia/Sydney");
    expect(clockIn(wed.free[0]!.start, "Australia/Sydney")).toBe("10am");
    // 10 am in Sydney is 7 am in Perth.
    expect(clockIn(wed.free[0]!.start, PERTH)).toBe("7am");
  });

  it("tells Grok which days are in another time zone, and books them in it", () => {
    const ctx = context({ freeDays: tourDays() });
    expect(systemPrompt(ctx)).toContain("Wed 16 Dec (tomorrow) (Sydney time): 10am–6pm");
    expect(systemPrompt(ctx)).toContain("Tue 15 Dec (today): 10am–6pm");
    const check = checkBooking(booking({ date: "2026-12-16", start: "14:00" }), ctx);
    // 2 pm in Sydney (daylight time, UTC+11) is 3 am UTC.
    expect(check).toMatchObject({
      ok: true,
      free: true,
      booking: { starts_at: "2026-12-16T03:00:00.000Z" },
    });
  });
});

describe("what Grok is told", () => {
  it("gives her prices, free times, where she is and the fixed lines", () => {
    const prompt = systemPrompt(context());
    expect(prompt).toContain(
      'S1 "Standard" (incall and outcall). Prices: 30 min: $250 incall, $300 outcall; 1 hr: $400 incall, $450 outcall.',
    );
    expect(prompt).toContain(
      "Tue 15 Dec (today): 10am–11:45am, 1:15pm–6pm · where: In the city at my apartment",
    );
    expect(prompt).toContain("Wed 16 Dec (tomorrow): 10am–6pm");
    expect(prompt).toContain("Thu 17 Dec: not working");
    expect(prompt).toContain("I'm Sarah's AI assistant, I handle her bookings.");
    expect(prompt).toContain("Yes, I'm Sarah's booking assistant Jess");
    expect(prompt).toContain("Never invent prices");
    expect(prompt).toContain("https://example.com/sarah");
    expect(prompt).toContain("Next working: Tue 15 Dec from 10am.");
    expect(prompt).not.toContain("Don't book this client yourself");
  });

  it("tells it not to book an orange or red client", () => {
    expect(
      systemPrompt(context({ client: { nickname: "", colour: "red", address: "", bookings: [] } })),
    ).toContain("Don't book this client yourself");
  });

  it("joins texts in a row into one turn of the conversation", () => {
    const messages = chatMessages(context());
    expect(messages.map((m) => m.role)).toEqual(["system", "user"]);
    expect(messages[1]?.content).toBe("Hey, are you free today?\n1 hour");
  });
});

describe("Grok's answer", () => {
  it("is read from the tool call, as JSON text or an object", () => {
    expect(parseDecision('{"reply":"Hi","action":"reply"}')).toMatchObject({
      reply: "Hi",
      action: "reply",
    });
    expect(parseDecision({ reply: "x", action: "dance" })?.action).toBe("hand_over");
    expect(parseDecision("not json")).toBeNull();
  });

  it("books only a time that fits her free times, at her price", () => {
    const check = checkBooking(booking({}), context());
    expect(check).toMatchObject({
      ok: true,
      free: true,
      booking: { price_cents: 40000, service_name: "Standard" },
    });
    expect(checkBooking(booking({ start: "19:00" }), context())).toMatchObject({
      ok: true,
      free: false,
    });
    expect(checkBooking(booking({ start: "12:30" }), context())).toEqual({
      ok: false,
      reason: "taken",
    });
    expect(checkBooking(booking({ start: "09:05" }), context())).toEqual({
      ok: false,
      reason: "past",
    });
    expect(checkBooking(booking({ service: "S9" }), context())).toEqual({
      ok: false,
      reason: "service",
    });
    expect(checkBooking(booking({ minutes: 45 }), context())).toEqual({
      ok: false,
      reason: "length",
    });
    expect(checkBooking(booking({ kind: "outcall" }), context())).toEqual({
      ok: false,
      reason: "address",
    });
    expect(
      checkBooking(booking({ kind: "outcall", address: "1 Hay St" }), context()),
    ).toMatchObject({
      ok: true,
      booking: { price_cents: 45000, address: "1 Hay St" },
    });
  });

  it("makes the booking and tells her when it checks out", () => {
    const plan = planReply(
      decision({
        action: "book",
        reply: "Ok, all locked in for 2pm for an hour.",
        booking: booking({}),
      }),
      context(),
      { stopsAfterBooking: true },
    );
    expect(plan).toMatchObject({
      kind: "send",
      alert: "new_booking",
      stopAi: true,
      booking: { status: "booked" },
    });
  });

  it("holds orange and red clients, and times outside her hours, for her OK", () => {
    const red = planReply(
      decision({ action: "book", reply: "Locked in!", booking: booking({}) }),
      context({ client: { nickname: "", colour: "orange", address: "", bookings: [] } }),
      { stopsAfterBooking: false },
    );
    expect(red).toMatchObject({
      text: CONFIRM_SHORTLY_TEXT,
      alert: "approval",
      booking: { status: "pending" },
    });
    const late = planReply(
      decision({ action: "book", reply: "Locked in!", booking: booking({ start: "19:00" }) }),
      context(),
      { stopsAfterBooking: false },
    );
    expect(late).toMatchObject({ text: LET_YOU_KNOW_TEXT, booking: { status: "pending" } });
  });

  it("never confirms a booking that doesn't check out: it hands over instead", () => {
    const plan = planReply(
      decision({ action: "book", reply: "Locked in!", booking: booking({ start: "12:30" }) }),
      context(),
      { stopsAfterBooking: false },
    );
    expect(plan).toMatchObject({
      text: HAND_OVER_TEXT,
      booking: null,
      alert: "hand_over",
      stopAi: true,
    });
  });

  it("stays quiet on spam and admits to being an AI when asked", () => {
    expect(
      planReply(decision({ action: "spam" }), context(), { stopsAfterBooking: false }),
    ).toEqual({ kind: "spam" });
    const ai = planReply(decision({ action: "ai_question" }), context(), {
      stopsAfterBooking: false,
    });
    expect(ai).toMatchObject({ alert: "ai_question", stopAi: false });
    expect(ai.kind === "send" && ai.text).toContain("Sarah’s AI assistant");
  });

  it("cleans and signs replies like texts she types", () => {
    expect(cleanReply('  "Hey hun,\n yes from 12"  ')).toBe("Hey hun, yes from 12");
    expect(cleanReply("a. ".repeat(200)).length).toBeLessThanOrEqual(300);
    expect(signed("See you soon", "Sarah", true)).toBe("See you soon Sarah");
    expect(signed("See you soon", "Sarah", false)).toBe("See you soon");
    expect(notWorkingText("", new Date("2026-12-16T02:00:00Z"), NOW, PERTH)).toBe(
      "Sorry, I’m not working right now. I’m next working tomorrow from 10am.",
    );
  });
});

describe("extras on a booking", () => {
  it("adds the extras the client agreed to, at her prices", () => {
    expect(checkBooking(booking({ extras: ["shower together"] }), context())).toMatchObject({
      ok: true,
      booking: { price_cents: 45000, extras: [{ name: "Shower together", price_cents: 5000 }] },
    });
  });

  it("doesn't charge for what the service includes, and won't guess an extra she doesn't offer", () => {
    expect(checkBooking(booking({ extras: ["Kissing"] }), context())).toMatchObject({
      ok: true,
      booking: { price_cents: 40000, extras: [] },
    });
    expect(checkBooking(booking({ extras: ["Massage"] }), context())).toEqual({
      ok: false,
      reason: "extras",
    });
    expect(
      chosenExtras(["Shower together", "SHOWER TOGETHER"], {
        included: [],
        extras: [{ label: "Shower together", price_cents: 5000 }],
      }),
    ).toHaveLength(1);
    expect(chosenExtras(["Shower together"], { included: [], extras: [] })).toBeNull();
  });
});

describe("the text to her own mobile", () => {
  const base = {
    who: "0435 581 869",
    start: new Date("2026-12-15T07:00:00Z"),
    zone: PERTH,
    minutes: 30,
    service: "Standard",
    kind: "incall",
    priceCents: 45000,
  };

  it("uses the owner's words and asks her to send directions for an incall", () => {
    const text = bookingAlertText({
      ...base,
      who: "0435 581 869",
      extras: ["BBBJ"],
      status: "booked",
      aiStopped: true,
    });
    expect(text).toBe(
      "0435 581 869 just booked for Tue 15 Dec 3pm, 30 min Standard + BBBJ, incall, $450. In your calendar. Your AI now only handles this booking. Send directions.",
    );
  });

  it("keeps to one text when a shorter ending fits", () => {
    const text = bookingAlertText({
      ...base,
      who: "Tom",
      extras: [],
      status: "booked",
      aiStopped: true,
    });
    expect(text).toBe(
      "Tom just booked for Tue 15 Dec 3pm, 30 min Standard, incall, $450. In your calendar. Your AI now only handles this booking, the rest is yours. Send directions.",
    );
    expect(creditsFor(text)).toBe(1);
  });

  it("doesn't ask for directions when she goes to them", () => {
    expect(
      bookingAlertText({ ...base, kind: "outcall", extras: [], status: "booked", aiStopped: true }),
    ).toBe(
      "0435 581 869 just booked for Tue 15 Dec 3pm, 30 min Standard, outcall, $450. In your calendar. Your AI now only handles changes to this booking.",
    );
  });

  it("doesn't say the AI is off when she keeps it on after bookings", () => {
    expect(bookingAlertText({ ...base, extras: [], status: "booked", aiStopped: false })).toBe(
      "0435 581 869 just booked for Tue 15 Dec 3pm, 30 min Standard, incall, $450. The appointment is in your calendar. Send them directions to get to you.",
    );
  });

  it("asks for her OK when the booking is held", () => {
    expect(bookingAlertText({ ...base, extras: [], status: "pending", aiStopped: false })).toBe(
      "0435 581 869 asked to book Tue 15 Dec 3pm, 30 min Standard, incall, $450. Reply ACCEPT, DECLINE or DEPOSIT, or open Bookaah.",
    );
  });

  it("says why a booking is waiting: the client's colour or her hours", () => {
    expect(
      bookingAlertText({
        ...base,
        extras: [],
        status: "pending",
        aiStopped: false,
        heldBecause: "red",
      }),
    ).toBe(
      "0435 581 869 asked to book Tue 15 Dec 3pm, 30 min Standard, incall, $450. They're rated red. Reply ACCEPT, DECLINE or DEPOSIT, or open Bookaah.",
    );
    expect(
      bookingAlertText({
        ...base,
        who: "Tom",
        extras: [],
        status: "pending",
        aiStopped: false,
        heldBecause: "hours",
      }),
    ).toBe(
      "Tom asked to book Tue 15 Dec 3pm, 30 min Standard, incall, $450. It's outside your hours. Reply ACCEPT, DECLINE or DEPOSIT, or open Bookaah.",
    );
  });

  it("tells her when the assistant is stuck, by its name and the client's number", () => {
    expect(stuckText("Summer", clientLabel("", "0435 581 869"))).toBe(
      "Your assistant Summer is stuck with a client enquiry from 0435 581 869. Check in Bookaah.",
    );
    expect(stuckText(" ", clientLabel("Tom", "0435 581 869"))).toBe(
      "Your assistant is stuck with a client enquiry from Tom (0435 581 869). Check in Bookaah.",
    );
  });
});

describe("when the AI stays quiet", () => {
  const ago = (minutes: number) => new Date(NOW.getTime() - minutes * 60_000).toISOString();
  const row = (sender: string, minutes: number, body = "hi"): AiMessageRow => ({
    direction: sender === "client" ? "in" : "out",
    sender,
    body,
    created_at: ago(minutes),
  });
  const base = {
    assistantOn: true,
    client: { ai_on: true, blocked: false, is_spam: false },
    clientPhone: "+61412345678",
    now: NOW,
  };

  it("answers a client's latest text", () => {
    expect(skipReason({ ...base, messages: [row("client", 1)] })).toBeNull();
  });

  it("doesn't answer codes, names or short codes, or anything already answered", () => {
    expect(skipReason({ ...base, clientPhone: "EscortsBabe", messages: [row("client", 1)] })).toBe(
      "automated",
    );
    expect(
      skipReason({ ...base, messages: [row("client", 1, "Your verification code is 482913")] }),
    ).toBe("automated");
    expect(skipReason({ ...base, messages: [row("client", 2), row("ai", 1)] })).toBe("answered");
  });

  it("stays out when it's off, while she's texting, and after too many replies", () => {
    expect(skipReason({ ...base, assistantOn: false, messages: [row("client", 1)] })).toBe(
      "assistant_off",
    );
    expect(
      skipReason({
        ...base,
        client: { ...base.client, ai_on: false },
        messages: [row("client", 1)],
      }),
    ).toBe("chat_off");
    expect(skipReason({ ...base, messages: [row("user", 10), row("client", 1)] })).toBe(
      "she_is_texting",
    );
    // No cap on replies: only a bot sending the same text again and again.
    const chatty = [...Array.from({ length: 12 }, (_, i) => row("ai", 50 - i)), row("client", 1)];
    expect(skipReason({ ...base, messages: chatty })).toBeNull();
    const bot = [1, 2, 3, 4].flatMap((i) => [
      row("client", 10 - i, "Auto reply: busy"),
      row("ai", 10 - i),
    ]);
    bot.pop();
    expect(skipReason({ ...base, messages: bot })).toBe("loop");
    expect(skipReason({ ...base, messages: [row("client", 4 * 60)] })).toBe("stale");
  });
});

describe("her alerts", () => {
  it("names the client only when her lock-screen setting allows it", () => {
    const who = { clientId: "c1", name: "Tom" };
    expect(aiAlertNotification("new_booking", "private", who, 2).body).toBe("New booking");
    expect(aiAlertNotification("approval", "sender", who, 2).body).toBe(
      "Tom’s booking needs your OK",
    );
    expect(aiAlertNotification("hand_over", "full", who, 2)).toMatchObject({
      url: "/app/messages/c1",
      badge: 2,
    });
  });
});

describe("a client's existing booking", () => {
  // Tom's booking: Tue 12–1 pm Perth (the busy slot in BUSY).
  const theirs = {
    id: "b-tom",
    starts_at: "2026-12-15T04:00:00Z",
    ends_at: "2026-12-15T05:00:00Z",
    service_name: "Standard",
    kind: "incall",
    status: "booked",
  };
  const withBooking = (patch: Partial<AiContext> = {}) =>
    context({
      client: { nickname: "Tom", colour: "green", address: "", bookings: [theirs] },
      ...patch,
    });
  const decision = (d: Partial<Decision>): Decision => ({
    reply: "",
    action: "reply",
    booking: null,
    ...d,
  });

  it("is listed as B1, and when booked-only it says to stay quiet for anything else", () => {
    const prompt = systemPrompt(withBooking({ bookedOnly: true }));
    expect(prompt).toContain("- B1 booked: Tue 15 Dec 12pm–1pm");
    expect(prompt).toContain("This client is already booked in. Only help with their booking");
    expect(systemPrompt(withBooking())).not.toContain("already booked in");
  });

  it("moves to a free time inside her hours, keeping the length", () => {
    const plan = planReply(
      decision({
        action: "change",
        booking_ref: "B1",
        reply: "Done, 3pm it is",
        booking: { date: "2026-12-15", start: "15:00" },
      }),
      withBooking(),
      { stopsAfterBooking: true },
    );
    expect(plan).toMatchObject({
      kind: "send",
      text: "Done, 3pm it is",
      move: {
        bookingId: "b-tom",
        starts_at: "2026-12-15T07:00:00.000Z",
        ends_at: "2026-12-15T08:00:00.000Z",
      },
    });
    // Overlapping its own old time is fine.
    expect(
      planReply(
        decision({
          action: "change",
          booking_ref: "B1",
          booking: { date: "2026-12-15", start: "12:30" },
        }),
        withBooking(),
        {
          stopsAfterBooking: true,
        },
      ),
    ).toMatchObject({ move: { starts_at: "2026-12-15T04:30:00.000Z" } });
  });

  it("hands over a move outside her hours or to a booking it can't find", () => {
    const late = planReply(
      decision({
        action: "change",
        booking_ref: "B1",
        booking: { date: "2026-12-15", start: "17:30" },
      }),
      withBooking(),
      {
        stopsAfterBooking: true,
      },
    );
    expect(late).toMatchObject({ alert: "hand_over" });
    const none = planReply(decision({ action: "cancel", booking_ref: "B4" }), withBooking(), {
      stopsAfterBooking: true,
    });
    expect(none).toMatchObject({ alert: "hand_over" });
  });

  it("cancels, or stays quiet", () => {
    expect(
      planReply(decision({ action: "cancel", booking_ref: "B1" }), withBooking(), {
        stopsAfterBooking: true,
      }),
    ).toMatchObject({
      kind: "send",
      cancel: { bookingId: "b-tom" },
    });
    expect(
      planReply(decision({ action: "quiet" }), withBooking(), { stopsAfterBooking: true }),
    ).toEqual({ kind: "quiet" });
  });

  it("tells her what changed", () => {
    const from = new Date("2026-12-15T04:00:00Z");
    expect(clientChangedText("Tom", "moved", from, new Date("2026-12-15T07:00:00Z"), PERTH)).toBe(
      "Tom moved their booking from Tue 15 Dec 12pm to Tue 15 Dec 3pm. It's in your calendar.",
    );
    expect(clientChangedText("Tom", "cancelled", from, null, PERTH)).toBe(
      "Tom cancelled their booking Tue 15 Dec 12pm. That time is free again.",
    );
  });
});

describe("deposit rules on AI bookings", () => {
  it("holds a booking that needs a deposit and texts the client her PayID", () => {
    const ctx = context({
      client: { nickname: "", colour: "red", address: "", bookings: [] },
      deposit: {
        rules: [
          {
            id: "d1",
            applies: "colour",
            colour: "red",
            over_cents: 0,
            amount_type: "dollar",
            amount: 5000,
          },
        ],
        payid: "0412 345 678",
        payidName: "",
      },
    });
    const plan = planReply(
      {
        reply: "ok",
        action: "book",
        booking: { date: "2026-12-15", start: "15:00", minutes: 30, service: "S1", kind: "incall" },
      },
      ctx,
      { stopsAfterBooking: true },
    );
    expect(plan).toMatchObject({
      kind: "send",
      text: "To lock in 3pm today I just need a $50 deposit to my PayID 0412 345 678. Let me know once it's sent x",
      booking: { status: "pending", deposit_cents: 5000 },
      alert: "approval",
    });
  });
});

describe("her feedback in the prompt", () => {
  it("adds her style note and checked replies, and says they are style not facts", () => {
    const prompt = systemPrompt(
      context({
        styleNote: "Keeps it short, ends with x.",
        learned: [{ client: "Free now?", reply: "Ya till 6 x" }],
      }),
    );
    expect(prompt).toContain("likes replies written: Keeps it short, ends with x.");
    expect(prompt).toContain("Client: Free now?");
    expect(prompt).toContain("not facts");
  });

  it("adds nothing when she hasn't given feedback", () => {
    expect(systemPrompt(context())).not.toContain("has checked");
  });
});

describe("not repeating the greeting (owner's request, 20 Dec 2026)", () => {
  const now = new Date("2025-12-16T02:10:00Z");
  const convo = (mine: string[], minutesAgo = 5) => ({
    now,
    conversation: mine.flatMap((body) => [
      {
        from: "client" as const,
        body: "Hi",
        at: new Date(now.getTime() - 6 * 60_000).toISOString(),
      },
      {
        from: "me" as const,
        body,
        at: new Date(now.getTime() - minutesAgo * 60_000).toISOString(),
      },
    ]),
  });
  const first =
    "Hey honey, thanks for contacting me! How are you, how's your day? Not working tomorrow, I'm on from 7 today. Amber nights";

  it("drops a greeting she already sent today", () => {
    expect(
      withoutRepeatedOpening(
        "Honey, thanks for contacting me! How's your day? 11:30 today works. How long?",
        convo([first]),
      ),
    ).toBe("11:30 today works. How long?");
  });

  it("keeps the greeting in a first reply, or after a day", () => {
    const text = "Hey honey, thanks for contacting me! How's your day? Ya I'm on till 6.";
    expect(withoutRepeatedOpening(text, { now, conversation: [] })).toBe(text);
    expect(withoutRepeatedOpening(text, convo([first], 25 * 60))).toBe(text);
  });

  it("keeps a reply that would be left empty, and short words that happen to match", () => {
    expect(withoutRepeatedOpening("Honey, thanks for contacting me!", convo([first]))).toBe(
      "Honey, thanks for contacting me!",
    );
    expect(withoutRepeatedOpening("Ya hun. See you soon.", convo(["Ya hun. Free at 6."]))).toBe(
      "Ya hun. See you soon.",
    );
  });

  it("tells Grok to greet only once", () => {
    const fresh = systemPrompt(context());
    expect(fresh).toContain("only in your first reply");
    expect(fresh).not.toContain("already replied to this client");
    const later = systemPrompt(context({ ...convo([first]) }));
    expect(later).toContain("already replied to this client in the last day");
    expect(repliedToday(convo([first]))).toBe(true);
  });
});

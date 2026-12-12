import { describe, expect, it } from "vitest";

import type { DayHours } from "@/lib/app-types";
import { freeTimes } from "@/lib/availability";
import { creditsFor } from "@/lib/credits";
import {
  changeBlocked,
  doneText,
  groupAudience,
  isThanks,
  ownerMessages,
  ownerPrompt,
  parseOwnerDecision,
  pinHash,
  planOwner,
  readConfirmation,
  validPin,
  welcomeText,
  type OwnerChange,
  type OwnerContext,
  type OwnerDecision,
} from "@/lib/owner-assistant";

const PERTH = "Australia/Perth";
// Tuesday 15 December 2026, 9:00 am in Perth.
const NOW = new Date("2026-12-15T01:00:00Z");
const HOURS: DayHours[] = [0, 1, 2, 3, 4, 5, 6].map((day) => ({
  day,
  on: day === 2 || day === 3,
  start: "10:00",
  end: "18:00",
}));
const BOOKINGS = [
  {
    id: "b-tom",
    clientId: "c-tom",
    // Tue 12–1 pm Perth
    starts_at: "2026-12-15T04:00:00Z",
    ends_at: "2026-12-15T05:00:00Z",
    minutes: 60,
    nickname: "Tom",
    phone: "+61435581869",
    service_name: "Standard",
    kind: "incall",
    price_cents: 40000,
    status: "confirmed",
  },
  {
    id: "b-mel",
    clientId: "c-mel",
    // Wed 2–3 pm Perth
    starts_at: "2026-12-16T06:00:00Z",
    ends_at: "2026-12-16T07:00:00Z",
    minutes: 60,
    nickname: "",
    phone: "+61412345678",
    service_name: "Standard",
    kind: "incall",
    price_cents: 40000,
    status: "booked",
  },
];
const client = (
  id: string,
  phone: string,
  patch: Partial<OwnerContext["clients"][number]> = {},
) => ({
  id,
  phone,
  nickname: "",
  location: "",
  seen: 0,
  booked: 0,
  colour: "grey" as const,
  opted_out: false,
  blocked: false,
  is_spam: false,
  ...patch,
});
const CLIENTS = [
  client("c-tom", "+61435581869", { nickname: "Tom", seen: 2, booked: 2, colour: "green" }),
  client("c-mel", "+61412345678", { seen: 1, booked: 1, location: "Melbourne" }),
  client("c-amy", "+61400000001", { nickname: "Amy" }),
  client("c-bob", "+61400000002", {
    nickname: "Bob",
    seen: 3,
    booked: 3,
    location: "Perth",
    opted_out: true,
  }),
  client("c-red", "+61400000003", { seen: 1, booked: 1, colour: "red" }),
  client("c-kim", "+61400000004", { nickname: "Kim", seen: 2, booked: 2, location: "perth" }),
];

function context(patch: Partial<OwnerContext> = {}): OwnerContext {
  const busy = BOOKINGS.map((b) => ({
    starts_at: b.starts_at,
    ends_at: b.ends_at,
    status: b.status,
  }));
  return {
    now: NOW,
    zone: PERTH,
    workingName: "Samantha",
    assistantName: "Summer",
    homeCity: "Perth",
    primaryMobile: "+61417969021",
    signatureOn: false,
    days: freeTimes({
      weekly: HOURS,
      overrides: [],
      busy,
      bufferMinutes: 15,
      now: NOW,
      zone: PERTH,
      days: 7,
    }),
    bookings: BOOKINGS,
    clients: CLIENTS,
    services: [
      {
        id: "svc-standard",
        name: "Standard",
        description: "",
        incall: true,
        outcall: false,
        lengths: [
          { minutes: 30, incall_price_cents: 25000, outcall_price_cents: null },
          { minutes: 60, incall_price_cents: 40000, outcall_price_cents: null },
        ],
        included: [],
      },
    ],
    bufferMinutes: 15,
    credits: 900,
    periodEnds: new Date("2026-12-19T05:24:00Z"),
    pinSet: true,
    templates: [{ name: "Directions", text: "I'm at 12 King St, text me when you're outside x" }],
    places: ["Melbourne"],
    conversation: [{ from: "her", body: "Hey Summer what's my next booking?" }],
    ...patch,
  };
}

const decide = (patch: Partial<OwnerDecision>): OwnerDecision => {
  const d = parseOwnerDecision({ reply: "", action: "reply", ...patch });
  if (!d) throw new Error("not parsed");
  return d;
};

describe("what the assistant is told when she texts", () => {
  it("knows she's its boss, not a client, and has her calendar with refs", () => {
    const prompt = ownerPrompt(context());
    expect(prompt).toContain("You are Summer, the booking assistant for Samantha");
    expect(prompt).toContain("never treat her as a client");
    expect(prompt).toContain("Now: Tue 15 Dec, 9am (Perth time).");
    expect(prompt).toContain("- Tue 15 Dec (today): working 10am–6pm, free");
    expect(prompt).toContain(
      "- B1: Tue 15 Dec 12pm–1pm (1 hr), Tom 0435 581 869, Standard, incall, $400, confirmed",
    );
    expect(prompt).toContain("- B2: Wed 16 Dec 2pm–3pm (1 hr), 0412 345 678");
    expect(prompt).toContain("- C1: Tom, 0435 581 869, seen 2 times");
    expect(prompt).toContain("opted out of group texts");
    expect(prompt).toContain("Places: Perth, Melbourne.");
    expect(prompt).toContain('- S1 "Standard": 30 min $250 incall; 1 hr $400 incall');
    expect(prompt).toContain("Credits: 900 left");
    expect(prompt).toContain("- Directions: I'm at 12 King St, text me when you're outside x");
  });

  it("reads her texts as hers and the assistant's as its own", () => {
    const msgs = ownerMessages(
      context({
        conversation: [
          { from: "assistant", body: "0435 581 869 just booked for Tue 15 Dec 12pm." },
          { from: "her", body: "move that to 4" },
        ],
      }),
    );
    expect(msgs.map((m) => m.role)).toEqual(["system", "assistant", "user"]);
  });
});

describe("Grok's answer to her", () => {
  it("is read from the tool call, with anything missing left empty", () => {
    expect(parseOwnerDecision('{"reply":"Hi","action":"reply"}')?.reply).toBe("Hi");
    expect(parseOwnerDecision({ action: "launch_rockets" })?.action).toBe("reply");
    expect(parseOwnerDecision("not json")).toBeNull();
  });

  it("just replies when there's nothing to change", () => {
    expect(planOwner(decide({ reply: "Your next one is Tom at 12pm." }), context())).toEqual({
      kind: "reply",
      text: "Your next one is Tom at 12pm.",
    });
  });
});

describe("changes are read back and wait for her YES", () => {
  it("sets her hours for a day", () => {
    const plan = planOwner(
      decide({ action: "set_hours", date: "2026-12-16", start: "10:00", end: "18:00" }),
      context(),
    );
    expect(plan).toMatchObject({
      kind: "confirm",
      needsPin: false,
      text: "Set your hours on Wed 16 Dec to 10am–6pm? Reply YES to go ahead.",
      change: { kind: "set_hours", day: "2026-12-16", start: "10:00", end: "18:00" },
    });
  });

  it("asks again when the day or hours don't make sense", () => {
    expect(
      planOwner(
        decide({ action: "set_hours", date: "2026-12-01", start: "10:00", end: "18:00" }),
        context(),
      ).kind,
    ).toBe("refuse");
    expect(
      planOwner(
        decide({ action: "set_hours", date: "2026-12-16", start: "25:00", end: "18:00" }),
        context(),
      ).kind,
    ).toBe("refuse");
  });

  it("marks days off and says bookings on them stay", () => {
    const plan = planOwner(decide({ action: "day_off", dates: ["2026-12-16"] }), context());
    expect(plan).toMatchObject({
      kind: "confirm",
      text: "Mark Wed 16 Dec off? Your booking on that day stays in your calendar. Reply YES to go ahead.",
    });
  });

  it("moves a booking, and texts the client only when she asks", () => {
    const plan = planOwner(
      decide({ action: "move_booking", bookings: ["B1"], date: "2026-12-15", start: "16:00" }),
      context(),
    );
    expect(plan).toMatchObject({
      kind: "confirm",
      text: "Move Tom from Tue 15 Dec 12pm to 4pm? Reply YES to go ahead.",
      change: {
        kind: "move_booking",
        bookingId: "b-tom",
        starts_at: "2026-12-15T08:00:00.000Z",
        ends_at: "2026-12-15T09:00:00.000Z",
        wasConfirmed: true,
        clientText: "",
      },
    });
    const told = planOwner(
      decide({
        action: "move_booking",
        bookings: ["B1"],
        date: "2026-12-15",
        start: "16:00",
        text: "Can we do 4pm instead? x",
      }),
      context({ signatureOn: true }),
    );
    expect(told.kind === "confirm" && told.text).toBe(
      'Move Tom from Tue 15 Dec 12pm to 4pm? I\'ll text them: "Can we do 4pm instead? x Samantha" Reply YES to go ahead.',
    );
  });

  it("won't move a booking onto another one", () => {
    const plan = planOwner(
      decide({ action: "move_booking", bookings: ["B1"], date: "2026-12-16", start: "13:30" }),
      context(),
    );
    expect(plan).toEqual({
      kind: "refuse",
      text: "That clashes with 0412 345 678 at Wed 16 Dec 2pm. Want a different time?",
    });
  });

  it("needs her PIN to cancel more than one booking", () => {
    const one = planOwner(decide({ action: "cancel_bookings", bookings: ["B1"] }), context());
    expect(one).toMatchObject({
      kind: "confirm",
      needsPin: false,
      text: "Cancel Tom's booking on Tue 15 Dec 12pm? Reply YES to go ahead.",
    });
    const two = planOwner(decide({ action: "cancel_bookings", bookings: ["B1", "B2"] }), context());
    expect(two).toMatchObject({ kind: "confirm", needsPin: true });
    expect(two.kind === "confirm" && two.text).toContain("Reply YES and your PIN to go ahead.");
    expect(
      planOwner(
        decide({ action: "cancel_bookings", bookings: ["B1", "B2"] }),
        context({ pinSet: false }),
      ).kind,
    ).toBe("refuse");
  });

  it("adds a booking for a new number at her listed price", () => {
    const plan = planOwner(
      decide({
        action: "add_booking",
        client: "0499 111 222",
        date: "2026-12-16",
        start: "11:00",
        minutes: 30,
        service: "S1",
      }),
      context(),
    );
    expect(plan).toMatchObject({
      kind: "confirm",
      text: "Book 0499 111 222 for Wed 16 Dec 11am, 30 min Standard, incall, $250? Reply YES to go ahead.",
      change: {
        kind: "add_booking",
        clientId: null,
        phone: "+61499111222",
        price_cents: 25000,
        booking_kind: "incall",
      },
    });
  });

  it("won't book her own number, a missing service or a taken time", () => {
    const ctx = context();
    expect(
      planOwner(
        decide({
          action: "add_booking",
          client: "0417 969 021",
          date: "2026-12-16",
          start: "11:00",
          minutes: 30,
          service: "S1",
        }),
        ctx,
      ).kind,
    ).toBe("refuse");
    expect(
      planOwner(
        decide({
          action: "add_booking",
          client: "C1",
          date: "2026-12-16",
          start: "11:00",
          minutes: 30,
          service: "S9",
        }),
        ctx,
      ).kind,
    ).toBe("refuse");
    expect(
      planOwner(
        decide({
          action: "add_booking",
          client: "C1",
          date: "2026-12-15",
          start: "12:30",
          minutes: 30,
          service: "S1",
        }),
        ctx,
      ).kind,
    ).toBe("refuse");
  });

  it("texts one client", () => {
    const plan = planOwner(
      decide({ action: "text_client", client: "C1", text: "Running 10 min late sorry" }),
      context(),
    );
    expect(plan).toMatchObject({
      kind: "confirm",
      needsPin: false,
      text: 'Text Tom: "Running 10 min late sorry"? Reply YES to go ahead.',
    });
  });

  it("group texts clients she's seen in Perth, with the sign-off, and needs her PIN", () => {
    const plan = planOwner(
      decide({
        action: "group_text",
        who: "seen",
        where: "Perth",
        text: "Working in Perth today, text me to book.",
      }),
      context(),
    );
    expect(plan).toMatchObject({ kind: "confirm", needsPin: true });
    if (plan.kind !== "confirm" || plan.change.kind !== "group_text")
      throw new Error("no group text");
    // Tom (untagged: home is Perth) and Kim (tagged perth). Not Bob (opted out), the red client,
    // Amy (not seen) or the Melbourne client.
    expect(plan.change.clientIds).toEqual(["c-tom", "c-kim"]);
    expect(plan.change.text).toBe(
      "Working in Perth today, text me to book. Samantha. Reply STOP to opt out",
    );
    expect(plan.text).toBe(
      'Send this to 2 clients you\'ve seen before in Perth (2 credits): "Working in Perth today, text me to book. Samantha. Reply STOP to opt out"? Reply YES and your PIN to go ahead.',
    );
  });

  it("won't group text without a PIN, or a text too long for one message", () => {
    expect(
      planOwner(
        decide({ action: "group_text", who: "all", text: "Working today" }),
        context({ pinSet: false }),
      ).kind,
    ).toBe("refuse");
    expect(
      planOwner(decide({ action: "group_text", who: "all", text: "x".repeat(150) }), context()),
    ).toMatchObject({ kind: "refuse" });
  });
});

describe("who a group text goes to", () => {
  it("leaves out opted-out, blocked, spam and red clients", () => {
    expect(groupAudience(context(), "all", "").map((c) => c.id)).toEqual([
      "c-tom",
      "c-mel",
      "c-amy",
      "c-kim",
    ]);
    expect(groupAudience(context(), "not_seen", "").map((c) => c.id)).toEqual(["c-amy"]);
    expect(groupAudience(context(), "all", "Melbourne").map((c) => c.id)).toEqual(["c-mel"]);
  });
});

describe("her answer to a change read back", () => {
  it("hears YES, with or without her PIN", () => {
    expect(readConfirmation("YES")).toEqual({ answer: "yes", pin: null });
    expect(readConfirmation("Yes 1234")).toEqual({ answer: "yes", pin: "1234" });
    expect(readConfirmation("yes please x")).toEqual({ answer: "yes", pin: null });
    expect(readConfirmation("Ok do it")).toEqual({ answer: "yes", pin: null });
    expect(readConfirmation("1234")).toEqual({ answer: "pin_only", pin: "1234" });
  });

  it("hears NO", () => {
    expect(readConfirmation("no").answer).toBe("no");
    expect(readConfirmation("Nah leave it").answer).toBe("no");
    expect(readConfirmation("Don't").answer).toBe("no");
  });

  it("treats anything else as a new instruction", () => {
    expect(readConfirmation("yes but make it 5pm").answer).toBeNull();
    expect(readConfirmation("What's on tomorrow?").answer).toBeNull();
  });
});

describe("a thank-you from her", () => {
  it("is just an ok, worth no reply of its own", () => {
    expect(isThanks("Thanks babe x")).toBe(true);
    expect(isThanks("ok cool")).toBe(true);
    expect(isThanks("thanks, what's on tomorrow?")).toBe(false);
    expect(isThanks("")).toBe(false);
  });
});

describe("her PIN", () => {
  it("is 4 numbers, kept as a hash that differs for each person", async () => {
    expect(validPin("1234")).toBe(true);
    expect(validPin("12a4")).toBe(false);
    const a = await pinHash("user-a", "1234");
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(await pinHash("user-a", "1234")).toBe(a);
    expect(await pinHash("user-b", "1234")).not.toBe(a);
  });
});

describe("doing the change once she says YES", () => {
  const move: OwnerChange = {
    kind: "move_booking",
    bookingId: "b-tom",
    clientId: "c-tom",
    who: "Tom",
    starts_at: "2026-12-16T06:30:00.000Z",
    ends_at: "2026-12-16T07:30:00.000Z",
    wasConfirmed: false,
    clientText: "",
  };

  it("stops if the time has been taken or has gone since", () => {
    expect(changeBlocked(move, context())).toBe(
      "0412 345 678 has that time now (Wed 16 Dec 2pm), so I haven't changed anything.",
    );
    expect(changeBlocked(move, context({ now: new Date("2026-12-17T00:00:00Z") }))).toBe(
      "That time has gone now, so I haven't changed anything.",
    );
    expect(changeBlocked({ kind: "day_off", days: ["2026-12-16"] }, context())).toBeNull();
  });

  it("tells her it's done", () => {
    const ctx = context();
    expect(
      doneText({ kind: "set_hours", day: "2026-12-16", start: "10:00", end: "18:00" }, ctx),
    ).toBe("Done, you're working 10am–6pm on Wed 16 Dec.");
    expect(doneText({ kind: "day_off", days: ["2026-12-16", "2026-12-17"] }, ctx)).toBe(
      "Done, Wed 16 Dec and Thu 17 Dec are off.",
    );
    expect(
      doneText({ ...move, starts_at: "2026-12-15T08:00:00.000Z" }, ctx, { ok: 1, failed: 0 }),
    ).toBe("Done, Tom is now Tue 15 Dec 4pm. I've texted them.");
    expect(
      doneText({ kind: "group_text", clientIds: ["a", "b", "c"], text: "Hi" }, ctx, {
        ok: 2,
        failed: 1,
      }),
    ).toBe("Sent to 2 clients. 1 text didn't go: check Messages in Bookaah.");
  });
});

describe("the welcome text", () => {
  it("is in the owner's words, with her name and her assistant's", () => {
    const text = welcomeText("Samantha", "Jess");
    expect(text).toBe(
      "Hi Samantha, I am your virtual assistant Jess. I take care of everything when I'm turned on in your settings. You can also just message me to add bookings to your diary or ask me to change your booking times and I will do everything for you x Don't forget to save me in your phone and whenever you need anything just text me and let me know how I can help make your life easier.",
    );
    expect(creditsFor(text)).toBe(3);
    expect(welcomeText("", " ")).toMatch(/^Hi, I am your virtual assistant\. /);
  });
});

import { describe, expect, it } from "vitest";
import { creditsFor, creditWarning } from "@/lib/credits";
import { bookingNeeds, reminderDue, safetyState } from "@/lib/booking-rules";
import { bulkAudience, bulkMessage, bulkRoom } from "@/lib/bulk";
import { canChangeRating, isRegular, networkColour } from "@/lib/traffic-light";
import { normaliseAuMobile } from "@/lib/phone";
import { firstWeekEnds, FIRST_WEEK_CREDITS, orderOutcome } from "@/lib/number-order";
import { sendBlock, sendOutcome, supplierNumber } from "@/lib/sending";
import { isCodeText, isStopReply, readInbound, signatureOk } from "@/lib/replies";
import { bookingLine } from "@/lib/format";
import { stripPhoneNumbers } from "@/lib/app-types";

const base = {
  bookings: 10,
  providers: 3,
  attended: 10,
  noShows: 0,
  redProviders: 0,
  orangeRatings: 0,
  ratings: 5,
};

describe("credits", () => {
  it("charges 1 credit up to 160 characters and 2 for 161–320", () => {
    expect(creditsFor("a".repeat(160))).toBe(1);
    expect(creditsFor("a".repeat(161))).toBe(2);
    expect(creditsFor("a".repeat(320))).toBe(2);
  });
  it("drops the limit to 70 characters per credit with an emoji", () => {
    expect(creditsFor("a".repeat(68) + "😀")).toBe(1);
    expect(creditsFor("a".repeat(70) + "😀")).toBe(2);
  });
});

describe("traffic lights", () => {
  it("is grey with fewer than 3 bookings or fewer than 2 providers", () => {
    expect(networkColour({ ...base, bookings: 2 })).toBe("grey");
    expect(networkColour({ ...base, providers: 1 })).toBe("grey");
  });
  it("is green at 80%+ attended", () => {
    expect(networkColour({ ...base, attended: 8, noShows: 2 })).toBe("green");
  });
  it("is orange at 50–79% attended or mostly orange ratings", () => {
    expect(networkColour({ ...base, attended: 5, noShows: 5 })).toBe("orange");
    expect(networkColour({ ...base, orangeRatings: 3 })).toBe("orange");
  });
  it("is red under 50% attended or rated red by 2+ providers", () => {
    expect(networkColour({ ...base, attended: 4, noShows: 6 })).toBe("red");
    expect(networkColour({ ...base, redProviders: 2 })).toBe("red");
    expect(networkColour({ ...base, redProviders: 1 })).toBe("green");
  });
  it("shows the worse of the two signals", () => {
    expect(networkColour({ ...base, attended: 5, noShows: 5, redProviders: 2 })).toBe("red");
  });
  it("lets a rating change within 24 hours only", () => {
    const now = new Date("2026-12-10T12:00:00Z");
    expect(canChangeRating("2026-12-09T13:00:00Z", now)).toBe(true);
    expect(canChangeRating("2026-12-09T11:00:00Z", now)).toBe(false);
  });
  it("counts regulars from 3 bookings", () => {
    expect(isRegular(2)).toBe(false);
    expect(isRegular(3)).toBe(true);
  });
});

describe("numbers and bookings", () => {
  it("accepts Australian mobiles only", () => {
    expect(normaliseAuMobile("0412 345 678")).toBe("+61412345678");
    expect(normaliseAuMobile("+61 412 345 678")).toBe("+61412345678");
    expect(normaliseAuMobile("08 9123 4567")).toBeNull();
  });
  it("writes a booking the way the calendar shows it", () => {
    const line = bookingLine(
      {
        starts_at: new Date(2026, 11, 10, 12, 0).toISOString(),
        ends_at: new Date(2026, 11, 10, 13, 0).toISOString(),
        service_name: "Standard",
        minutes: 60,
        kind: "incall",
        price_cents: 40000,
      },
      "Tom",
    );
    expect(line).toBe("12–1 pm · Tom · Standard · 1 hr · Incall · $400");
  });
  it("strips phone numbers from pasted examples", () => {
    expect(stripPhoneNumbers("call me on 0412 345 678 ok")).toBe("call me on [number removed] ok");
  });
});

const at = (h: number, m = 0) => new Date(2026, 11, 10, h, m);
const noon = {
  status: "booked",
  attendance: "unknown",
  rating: null,
  kind: "outcall",
  starts_at: at(12).toISOString(),
  ends_at: at(13).toISOString(),
  safe_at: null,
  alert_at: null,
};

describe("booking prompts and reminders", () => {
  it("asks “did they show?” 15 minutes after the start and for a rating 15 minutes after the end", () => {
    expect(bookingNeeds(noon, at(12, 15)).showed).toBe(false);
    expect(bookingNeeds(noon, at(12, 16)).showed).toBe(true);
    const arrived = { ...noon, attendance: "arrived" };
    expect(bookingNeeds(arrived, at(13, 15)).rating).toBe(false);
    expect(bookingNeeds(arrived, at(13, 16)).rating).toBe(true);
  });
  it("sends the confirmation 1 hour before and a second reminder 30 minutes before", () => {
    expect(reminderDue(noon, at(10, 59))).toBeNull();
    expect(reminderDue(noon, at(11, 0))).toBe("confirmation");
    expect(reminderDue(noon, at(11, 30))).toBe("reminder");
  });
  it("skips reminders once the client has confirmed", () => {
    expect(reminderDue({ ...noon, status: "confirmed" }, at(11, 30))).toBeNull();
  });
});

describe("I’m Safe", () => {
  it("is due from the start of an outcall and missed after 10 minutes", () => {
    expect(safetyState(noon, at(11, 59))).toBe("none");
    expect(safetyState(noon, at(12, 10))).toBe("due");
    expect(safetyState(noon, at(12, 11))).toBe("overdue");
  });
  it("only runs on outcalls", () => {
    expect(safetyState({ ...noon, kind: "incall" }, at(12, 5))).toBe("none");
  });
  it("shows safe once tapped and alerted once the panic button is pressed", () => {
    expect(safetyState({ ...noon, safe_at: at(12, 3).toISOString() }, at(12, 30))).toBe("safe");
    expect(safetyState({ ...noon, alert_at: at(12, 3).toISOString() }, at(12, 30))).toBe("alerted");
  });
});

describe("bulk messages", () => {
  const client = { phone: "+61400000001", blocked: false, opted_out: false, is_spam: false };
  it("always ends with the sign-off and STOP wording", () => {
    expect(bulkMessage("Working today", "Sarah")).toBe(
      "Working today Sarah. Reply STOP to opt out",
    );
  });
  it("fits one 160-character message including the sign-off, 70 with an emoji", () => {
    expect(bulkRoom("a".repeat(131), "Sarah")).toBe(0);
    expect(bulkRoom("a".repeat(132), "Sarah")).toBe(-1);
    expect(bulkRoom("a".repeat(40) + "😀", "Sarah")).toBe(-1);
  });
  it("adds the profile link before the sign-off, with room for two texts", () => {
    const link = "https://www.escortsandbabes.com.au/Profile/QLD/Brisbane/Independent/Sarah/";
    expect(bulkMessage("Working today", "Sarah", link)).toBe(
      `Working today ${link} Sarah. Reply STOP to opt out`,
    );
    const used = bulkMessage("", "Sarah", link).length + 1;
    expect(bulkRoom("a".repeat(320 - used), "Sarah", link)).toBe(0);
    expect(bulkRoom("a".repeat(321 - used), "Sarah", link)).toBe(-1);
  });
  it("always leaves out opted-out and blocked numbers, and red clients unless kept in", () => {
    const list = [
      client,
      { ...client, phone: "+61400000002", opted_out: true },
      { ...client, phone: "+61400000003", blocked: true },
      { ...client, phone: "+61400000004" },
    ];
    const colour = (p: string) => (p.endsWith("4") ? "red" : "grey");
    expect(bulkAudience(list, colour, true).map((c) => c.phone)).toEqual(["+61400000001"]);
    expect(bulkAudience(list, colour, false).map((c) => c.phone)).toEqual([
      "+61400000001",
      "+61400000004",
    ]);
  });
});

describe("credit warnings", () => {
  it("warns at 100 credits left, 2 days left and 1 day left", () => {
    expect(creditWarning(101, 3)).toBeNull();
    expect(creditWarning(100, 3)).toBe("100 credits left.");
    expect(creditWarning(500, 2)).toBe("2 days left this week.");
    expect(creditWarning(500, 1)).toBe("1 day left this week.");
  });
});

describe("ordering a number", () => {
  it("a new number starts with 1,000 credits for 7 days", () => {
    expect(FIRST_WEEK_CREDITS).toBe(2000);
    expect(firstWeekEnds(new Date("2026-12-10T00:00:00Z")).toISOString()).toBe(
      "2026-12-17T00:00:00.000Z",
    );
  });
  it("stores the bought number as +614XXXXXXXX", () => {
    expect(orderOutcome(201, { number: "61485900199", renew_date: "2027-12-10" })).toEqual({
      kind: "active",
      number: "+61485900199",
      renewsOn: "2027-12-10",
    });
  });
  it("fails for good when the supplier refuses", () => {
    expect(orderOutcome(403, { code: "purchases_disabled" })).toEqual({
      kind: "failed",
      code: "purchases_disabled",
    });
    expect(orderOutcome(402, { code: "card_declined" }).kind).toBe("failed");
  });
  it("keeps the same order when the result is not known, so nobody is charged twice", () => {
    expect(orderOutcome(502, { code: "payment_error" }).kind).toBe("retry");
    expect(orderOutcome(409, { code: "purchase_in_progress" }).kind).toBe("retry");
    expect(orderOutcome(599, null).kind).toBe("retry");
    expect(orderOutcome(201, { number: "not a number" }).kind).toBe("retry");
  });
});

describe("sending a text", () => {
  const now = new Date("2026-12-10T10:00:00Z");
  const account = {
    bookaah_number: "+61400000001",
    number_status: "active",
    credits: 5,
    period_ends_at: "2026-12-12T10:00:00Z",
  };
  const client = { opted_out: false, blocked: false };

  it("sends when there is a number, credits and time left in the week", () => {
    expect(sendBlock(account, client, 1, now)).toBeNull();
  });
  it("stops outgoing texts when credits run out", () => {
    expect(sendBlock({ ...account, credits: 1 }, client, 2, now)).toBe("no_credits");
  });
  it("stops outgoing texts when the week has ended", () => {
    expect(sendBlock({ ...account, period_ends_at: "2026-12-10T09:59:00Z" }, client, 1, now)).toBe(
      "week_over",
    );
  });
  it("never texts without a working number", () => {
    expect(sendBlock({ ...account, bookaah_number: null }, client, 1, now)).toBe("no_number");
    expect(sendBlock({ ...account, number_status: "ordering" }, client, 1, now)).toBe("no_number");
  });
  it("never sends bulk messages to a client who opted out, but booking texts still go", () => {
    const out = { opted_out: true, blocked: false };
    expect(sendBlock(account, out, 1, now, true)).toBe("opted_out");
    expect(sendBlock(account, out, 1, now)).toBeNull();
  });
  it("never texts a blocked client", () => {
    expect(sendBlock(account, { opted_out: false, blocked: true }, 1, now)).toBe("blocked");
    expect(sendBlock(account, { opted_out: false, blocked: true }, 1, now, true)).toBe("blocked");
  });
  it("counts a text as sent only on a clear success from the supplier", () => {
    expect(sendOutcome(200, { results: [{ status: "success", message_id: "abc" }] })).toEqual({
      ok: true,
      supplierId: "abc",
    });
    expect(sendOutcome(200, { results: [{ status: "blocked" }] }).ok).toBe(false);
    expect(sendOutcome(200, { results: [{ status: "error", error: "Invalid sender" }] }).ok).toBe(
      false,
    );
    expect(sendOutcome(500, null).ok).toBe(false);
    expect(sendOutcome(200, {}).ok).toBe(false);
  });
  it("gives the supplier numbers without the plus", () => {
    expect(supplierNumber("+61412345678")).toBe("61412345678");
  });
});

describe("replies", () => {
  it("treats STOP or similar as opting out", () => {
    for (const t of ["STOP", "stop", " Stop. ", "STOP ALL", "Unsubscribe", "opt out"])
      expect(isStopReply(t)).toBe(true);
  });
  it("does not opt out on an ordinary reply", () => {
    for (const t of ["Don’t stop texting me", "Can you stop by at 5?", "yes", "HELLO Test"])
      expect(isStopReply(t)).toBe(false);
  });
  it("reads a reply into the stored number format and flags an opt-out", () => {
    const reply = readInbound({
      to: "61400000001",
      sender: "61412345678",
      message: "Stop",
      received_at: "2026-12-10 10:00:00",
      type: "inbound",
    });
    expect(reply).toMatchObject({
      to: "+61400000001",
      from: "+61412345678",
      body: "Stop",
      stop: true,
    });
    expect(
      readInbound({ to: "61400000001", sender: "61412345678", message: "", type: "unsubscribe" })
        ?.stop,
    ).toBe(true);
    expect(
      readInbound({ to: "61400000001", sender: "61412345678", message: "Hi" })?.automated,
    ).toBe(false);
  });
  it("keeps texts from names and short codes, marked automated, so the AI never answers them", () => {
    expect(
      readInbound({ to: "61400000001", sender: "EscortsBabe", message: "Your code is 482913" }),
    ).toMatchObject({ from: "EscortsBabe", automated: true });
    expect(readInbound({ to: "61400000001", sender: "MyBank", message: "Hi" })?.automated).toBe(
      true,
    );
    expect(readInbound({ to: "61400000001", sender: "  ", message: "Hi" })).toBeNull();
  });
  it("spots verification codes sent from a mobile", () => {
    for (const t of [
      "Your Escorts and Babes verification code is 482913",
      "482913 is your one-time passcode. Don't share it.",
      "OTP: 5521",
      "Use code 774412 to verify your number",
      "Your PIN is 9921",
    ])
      expect(isCodeText(t), t).toBe(true);
    for (const t of [
      "Hey are you free at 1400?",
      "Can I book 2pm for an hour, I'm at 12 Smith St",
      "verify you're free tomorrow?",
      "Is 1500 ok? Thanks",
    ])
      expect(isCodeText(t), t).toBe(false);
  });
  it("accepts only a correctly signed, recent notice from the supplier", async () => {
    const sig = "52344b9592722e0241d82036e0920f4286bc0d47ba4624c5a1588193490a1efb";
    const at = 1754640000 * 1000;
    expect(await signatureOk("abc123", "1754640000", '{"test":1}', sig, at)).toBe(true);
    expect(await signatureOk("wrong", "1754640000", '{"test":1}', sig, at)).toBe(false);
    expect(await signatureOk("abc123", "1754640000", '{"test":2}', sig, at)).toBe(false);
    expect(await signatureOk("abc123", "1754640000", '{"test":1}', sig, at + 6 * 60_000)).toBe(
      false,
    );
  });
});

describe("her own templates", () => {
  it("are read by name next to the set ones, blanks left out", async () => {
    const { allTemplates, parseCustomTemplates, parseTemplates } = await import("@/lib/app-types");
    const saved = {
      deposit: "PayID 0400 000 000",
      custom: [
        { id: "t1", name: "Directions", text: "12 King St, text me when outside" },
        { id: "t2", name: "", text: "" },
        { id: "t3", name: "", text: "Running late" },
        "junk",
      ],
    };
    expect(parseCustomTemplates(saved)).toHaveLength(2);
    expect(parseTemplates(saved).deposit).toBe("PayID 0400 000 000");
    expect(allTemplates(saved).map((t) => t.name)).toEqual([
      "Deposit request",
      "Directions",
      "Untitled",
    ]);
  });
});

describe("ratings from every provider", () => {
  it("shows the average, and says when it's mixed", async () => {
    const { ratingSummary } = await import("@/lib/traffic-light");
    expect(ratingSummary({ green: 0, orange: 0, red: 0, grey: 2 })).toEqual({
      total: 0,
      average: "grey",
      label: null,
    });
    expect(ratingSummary({ green: 5, orange: 5, red: 5, grey: 0 })).toEqual({
      total: 15,
      average: "orange",
      label: "Mixed ratings",
    });
    expect(ratingSummary({ green: 8, orange: 1, red: 1, grey: 3 })).toEqual({
      total: 10,
      average: "green",
      label: "Mostly green",
    });
    expect(ratingSummary({ green: 1, orange: 0, red: 1, grey: 0 }).label).toBeNull();
  });
});

describe("notifications switched off altogether", () => {
  it("reads and keeps the switch beside each kind of alert", async () => {
    const { notificationsPaused, withNotifications, parseNotifications } =
      await import("@/lib/app-types");
    expect(notificationsPaused({})).toBe(false);
    expect(notificationsPaused(null)).toBe(false);
    const off = withNotifications({ new_text: false }, { paused: true });
    expect(notificationsPaused(off)).toBe(true);
    expect(parseNotifications(off).new_text).toBe(false);
    // Changing one kind keeps the switch.
    const changed = withNotifications(off, { credits: false });
    expect(notificationsPaused(changed)).toBe(true);
    expect(parseNotifications(changed).credits).toBe(false);
    expect(notificationsPaused(withNotifications(changed, { paused: false }))).toBe(false);
  });
});

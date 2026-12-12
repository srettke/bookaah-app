import { describe, expect, it } from "vitest";

import {
  depositAskText,
  depositFor,
  depositNoticeText,
  parseDepositRules,
  readApproval,
  ruleLabel,
  saysPaid,
} from "@/lib/deposits";

const rules = parseDepositRules([
  { applies: "colour", colour: "red", amount_type: "dollar", amount: 5000 },
  { applies: "over", over_cents: 60000, amount_type: "percent", amount: 25 },
  { applies: "outcall", amount_type: "dollar", amount: 10000 },
  { applies: "nonsense", amount: 1 },
]);

describe("deposit rules", () => {
  it("keeps only real rules and reads them back", () => {
    expect(rules).toHaveLength(3);
    expect(rules.map(ruleLabel)).toEqual([
      "$50 deposit for red clients",
      "25% deposit for bookings over $600",
      "$100 deposit for outcalls",
    ]);
  });

  it("takes the largest matching rule, in whole dollars", () => {
    expect(depositFor(rules, { price_cents: 40000, kind: "incall", colour: "green" })).toBeNull();
    expect(depositFor(rules, { price_cents: 40000, kind: "incall", colour: "red" })).toBe(5000);
    expect(depositFor(rules, { price_cents: 80000, kind: "incall", colour: "red" })).toBe(20000);
    expect(depositFor(rules, { price_cents: 40000, kind: "outcall", colour: "red" })).toBe(10000);
  });

  it("texts the client her PayID, and her when they say it's paid", () => {
    expect(
      depositAskText({
        amountCents: 5000,
        payid: "0412 345 678",
        payidName: "S Smith",
        when: "1pm tomorrow",
      }),
    ).toBe(
      "To lock in 1pm tomorrow I just need a $50 deposit to my PayID 0412 345 678 (S Smith). Let me know once it's sent x",
    );
    expect(depositNoticeText("paid", "Tom", "1pm tomorrow", 5000)).toBe(
      "Tom says the $50 deposit for 1pm tomorrow is paid. Check your bank, then reply ACCEPT to lock it in, or DECLINE.",
    );
    expect(saysPaid("Just sent it now")).toBe(true);
    expect(saysPaid("How much is it?")).toBe(false);
  });

  it("reads her one-word answer", () => {
    expect(readApproval("ACCEPT")).toBe("accept");
    expect(readApproval("decline please")).toBe("decline");
    expect(readApproval("Deposit")).toBe("deposit");
    expect(readApproval("accept Tom and move Sam")).toBeNull();
  });
});

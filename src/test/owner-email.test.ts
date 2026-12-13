import { describe, expect, it } from "vitest";

import { isNewSignup, paidEmail, signupEmail } from "@/lib/owner-email";

describe("owner emails", () => {
  it("counts a code request as a new sign-up only before the number is confirmed, once", () => {
    expect(isNewSignup({ user: { id: "u1", phone: "61412345678" } })).toEqual({ userId: "u1" });
    expect(
      isNewSignup({ user: { id: "u1", phone_confirmed_at: "2026-12-13T00:00:00Z" } }),
    ).toBeNull();
    expect(isNewSignup({ user: { id: "u1", app_metadata: { signup_emailed: true } } })).toBeNull();
    expect(isNewSignup({ user: { id: "u1", app_metadata: { provider: "phone" } } })).toEqual({
      userId: "u1",
    });
    expect(isNewSignup({})).toBeNull();
    expect(isNewSignup(null)).toBeNull();
  });

  it("says who signed up, in Perth time", () => {
    const e = signupEmail("+61412345678", new Date("2026-12-13T01:05:00Z"));
    expect(e.subject).toBe("New sign-up: 0412 345 678");
    expect(e.text).toContain("Mobile: 0412 345 678");
    expect(e.text).toContain("9:05");
    expect(e.text).toContain("haven't paid yet");
  });

  it("says who paid, how much and the number", () => {
    const e = paidEmail({
      phone: "+61412345678",
      name: "Jess",
      amountCents: 20000,
      number: "+61420166231",
      at: new Date("2026-12-13T01:05:00Z"),
    });
    expect(e.subject).toBe("Paid $200: 0412 345 678 (Jess)");
    expect(e.text).toContain("Bookaah number: 0420 166 231");
    const early = paidEmail({
      phone: null,
      name: "",
      amountCents: 20000,
      number: null,
      at: new Date(),
    });
    expect(early.subject).toBe("Paid $200: not on file (no name yet)");
    expect(early.text).toContain("not issued yet");
  });
});

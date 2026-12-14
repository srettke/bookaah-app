import { describe, expect, it } from "vitest";

import {
  autoChargeParams,
  autoTopupDue,
  cardLabel,
  checkoutParams,
  formBody,
  dollars,
  paymentLine,
  returnOrigin,
  PACKS,
  PACKS_LINE,
  packOf,
  perMessage,
  PER_MESSAGE,
  SIGNUP_CENTS,
  SIGNUP_LINE,
  SIGNUP_PACK,
  stripeSignature,
  stripeSignatureOk,
} from "@/lib/payments";

describe("Checkout pages", () => {
  it("asks for the sign-up and top-up prices, in AUD, saving the card", () => {
    const signup = checkoutParams("signup", SIGNUP_PACK, "cus_1", "pay-1", "https://bookaah.com");
    expect(signup["line_items[0][price_data][unit_amount]"]).toBe(SIGNUP_CENTS);
    expect(signup["line_items[0][price_data][currency]"]).toBe("aud");
    expect(signup["payment_intent_data[setup_future_usage]"]).toBe("off_session");
    expect(signup["metadata[payment_id]"]).toBe("pay-1");
    expect(signup["managed_payments[enabled]"]).toBe("false");
    expect(signup["success_url"]).toBe("https://bookaah.com/app?paid={CHECKOUT_SESSION_ID}");
    expect(signup["cancel_url"]).toBe("https://bookaah.com/app?paid=cancelled");
    const small = checkoutParams("topup", packOf("p100"), "cus_1", "pay-2", "");
    expect(small["line_items[0][price_data][unit_amount]"]).toBe(3000);
    expect(small["line_items[0][price_data][product_data][name]"]).toBe(
      "Bookaah top-up: 100 messages",
    );
  });

  it("only sends her back to Bookaah's own addresses", () => {
    expect(returnOrigin("https://bookaah-app.sam-dc4.workers.dev")).toBe(
      "https://bookaah-app.sam-dc4.workers.dev",
    );
    expect(returnOrigin("http://localhost:5173")).toBe("http://localhost:5173");
    expect(returnOrigin("https://evil.example")).toBe("https://bookaah.com");
    expect(returnOrigin(undefined)).toBe("https://bookaah.com");
  });

  it("writes Stripe's nested form fields", () => {
    expect(formBody({ "line_items[0][quantity]": 1, a: undefined, off_session: true })).toBe(
      "line_items%5B0%5D%5Bquantity%5D=1&off_session=true",
    );
  });

  it("charges the saved card a top-up for an auto top-up", () => {
    expect(autoChargeParams(packOf("p400"), "cus_1", "pm_1", "pay-3")).toMatchObject({
      amount: 10000,
      currency: "aud",
      off_session: true,
      confirm: true,
      "metadata[kind]": "auto",
    });
  });
});

describe("packs (owner's decision, 13 Dec 2026)", () => {
  it("sells $200 for 1,000, $100 for 400 and $30 for 100", () => {
    expect(PACKS.map((p) => [p.cents, p.credits, perMessage(p)])).toEqual([
      [20000, 1000, "20c"],
      [10000, 400, "25c"],
      [3000, 100, "30c"],
    ]);
    expect(SIGNUP_CENTS).toBe(12900);
    expect(SIGNUP_LINE).toBe("$129 to start (valued at $249): your own number and 250 messages");
    expect(PER_MESSAGE).toBe("20c");
    expect(PACKS_LINE).toBe("$200 for 1,000, $100 for 400 or $30 for 100");
    expect(packOf("nonsense").id).toBe("p400");
  });
});

describe("auto top-up", () => {
  const now = new Date("2026-12-12T12:00:00Z");
  const base = {
    credits: 500,
    bookaah_number: "+61420166231",
    stripe_customer_id: "cus_1",
    stripe_payment_method: "pm_1",
    auto_topup_failed_at: null,
  };

  it("runs at 100 credits, only when switched on with a card", () => {
    expect(autoTopupDue(base, true, now)).toBe(false);
    expect(autoTopupDue({ ...base, credits: 100 }, true, now)).toBe(true);
    expect(autoTopupDue({ ...base, credits: 50 }, false, now)).toBe(false);
    expect(autoTopupDue({ ...base, credits: 50, stripe_payment_method: null }, true, now)).toBe(
      false,
    );
  });

  it("waits a day after a declined card", () => {
    const low = { ...base, credits: 10 };
    expect(autoTopupDue({ ...low, auto_topup_failed_at: "2026-12-12T01:00:00Z" }, true, now)).toBe(
      false,
    );
    expect(autoTopupDue({ ...low, auto_topup_failed_at: "2026-12-11T01:00:00Z" }, true, now)).toBe(
      true,
    );
  });
});

describe("Stripe webhook signature", () => {
  it("accepts Stripe's signature and refuses a wrong, old or missing one", async () => {
    const body = '{"id":"evt_1"}';
    const sig = await stripeSignature("whsec_test", "1765540000", body);
    const header = `t=1765540000,v1=${sig},v0=abc`;
    expect(await stripeSignatureOk("whsec_test", header, body, 1765540100)).toBe(true);
    expect(await stripeSignatureOk("whsec_other", header, body, 1765540100)).toBe(false);
    expect(await stripeSignatureOk("whsec_test", header, body + " ", 1765540100)).toBe(false);
    expect(await stripeSignatureOk("whsec_test", header, body, 1765541000)).toBe(false);
    expect(await stripeSignatureOk("whsec_test", null, body, 1765540100)).toBe(false);
    expect(await stripeSignatureOk("", header, body, 1765540100)).toBe(false);
  });

  it("matches a known HMAC-SHA256", async () => {
    // printf '1.x' | openssl dgst -sha256 -hmac k
    expect(await stripeSignature("k", "1", "x")).toBe(
      "976cb87e4f568d1c0f03f32859e90af8597cf00b978ba37c229c97d3a15b8449",
    );
  });
});

describe("words", () => {
  it("names cards, prices and payments plainly", () => {
    expect(dollars(20000)).toBe("$200");
    expect(dollars(1000)).toBe("$10");
    expect(dollars(1050)).toBe("$10.50");
    expect(cardLabel("visa", "4242")).toBe("Visa ending 4242");
    expect(cardLabel("amex", "0005")).toBe("Amex ending 0005");
    expect(cardLabel("visa", "")).toBe("");
    expect(paymentLine({ kind: "signup", amount_cents: 12900, status: "paid" })).toBe(
      "Start: 250 messages · $129",
    );
    expect(paymentLine({ kind: "auto", amount_cents: 10000, status: "failed" })).toBe(
      "Auto top-up · $100 · didn’t go through",
    );
  });
});

import { describe, expect, it } from "vitest";

import { codeDigits, codeSendError } from "@/lib/sign-in";
import { hookSignatureOk, otpSender, otpText, readSmsHook } from "@/lib/sms-hook";

const KEY = "c2VjcmV0LWtleS1mb3ItdGVzdGluZy1vbmx5LTEyMzQ1Ng=="; // base64 of a made-up key
const SECRET = `v1,whsec_${KEY}`;
const NOW = 1_800_000_000_000;
const TS = String(NOW / 1000);
const BODY = JSON.stringify({ user: { phone: "61417000111" }, sms: { otp: "123456" } });

async function sign(id: string, timestamp: string, body: string, key64 = KEY): Promise<string> {
  const raw = Uint8Array.from(atob(key64), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("raw", raw, { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
  ]);
  const mac = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(`${id}.${timestamp}.${body}`),
  );
  return `v1,${btoa(String.fromCharCode(...new Uint8Array(mac)))}`;
}

describe("Supabase's signed call", () => {
  it("accepts a call signed with the hook's secret", async () => {
    const signature = await sign("msg_1", TS, BODY);
    expect(
      await hookSignatureOk(SECRET, { id: "msg_1", timestamp: TS, signature }, BODY, NOW),
    ).toBe(true);
  });

  it("accepts the secret without its prefix, and any one of several signatures", async () => {
    const good = await sign("msg_1", TS, BODY);
    const signature = `v1,bm90LXRoaXMtb25l ${good}`;
    expect(
      await hookSignatureOk(`whsec_${KEY}`, { id: "msg_1", timestamp: TS, signature }, BODY, NOW),
    ).toBe(true);
  });

  it("refuses a changed body, another id, an old call or a wrong secret", async () => {
    const signature = await sign("msg_1", TS, BODY);
    const call = { id: "msg_1", timestamp: TS, signature };
    expect(await hookSignatureOk(SECRET, call, BODY.replace("123456", "654321"), NOW)).toBe(false);
    expect(await hookSignatureOk(SECRET, { ...call, id: "msg_2" }, BODY, NOW)).toBe(false);
    expect(await hookSignatureOk(SECRET, call, BODY, NOW + 301_000)).toBe(false);
    expect(await hookSignatureOk(`v1,whsec_${btoa("another key")}`, call, BODY, NOW)).toBe(false);
    expect(await hookSignatureOk("", call, BODY, NOW)).toBe(false);
    expect(
      await hookSignatureOk(
        SECRET,
        { ...call, signature: signature.replace("v1,", "v2,") },
        BODY,
        NOW,
      ),
    ).toBe(false);
  });
});

describe("reading the call", () => {
  it("finds the number and the code", () => {
    expect(readSmsHook(JSON.parse(BODY))).toEqual({ phone: "+61417000111", otp: "123456" });
    expect(readSmsHook({ user: { phone: "+61417000111" }, sms: { otp: "000042" } })).toEqual({
      phone: "+61417000111",
      otp: "000042",
    });
  });

  it("only texts Australian mobiles, and only real codes", () => {
    expect(readSmsHook({ user: { phone: "+1333363128" }, sms: { otp: "123456" } })).toBeNull();
    expect(readSmsHook({ user: { phone: "61417000111" }, sms: { otp: "12ab56" } })).toBeNull();
    expect(readSmsHook({ user: { phone: "61417000111" } })).toBeNull();
    expect(readSmsHook(null)).toBeNull();
  });

  it("writes a short text with the code", () => {
    expect(otpText("123456")).toBe("Your Bookaah code is 123456. Don't share it with anyone.");
    expect(otpText("123456").length).toBeLessThanOrEqual(160);
  });

  it("reads who codes come from", () => {
    expect(otpSender("0420 166 229")).toBe("61420166229");
    expect(otpSender("+61420166229")).toBe("61420166229");
    expect(otpSender("Bookaah")).toBe("Bookaah");
    expect(otpSender("")).toBeNull();
    expect(otpSender(undefined)).toBeNull();
    expect(otpSender("12345")).toBeNull();
    expect(otpSender("A name that is too long")).toBeNull();
  });
});

describe("sign-in messages", () => {
  it("says plainly why a code couldn't be sent", () => {
    expect(codeSendError({ status: 429, code: "over_sms_send_rate_limit" }, "signin")).toMatch(
      /wait a minute/,
    );
    expect(codeSendError({ status: 422, code: "otp_disabled" }, "signin")).toMatch(
      /no account for that number/,
    );
    expect(codeSendError({ message: "Signups not allowed for otp" }, "signin")).toMatch(
      /no account/,
    );
    expect(codeSendError({ code: "sms_send_failed" }, "signup")).toMatch(
      /couldn’t text that number/,
    );
    expect(
      codeSendError({ code: "validation_failed", message: "Invalid phone number" }, "signup"),
    ).toMatch(/doesn’t look right/);
    expect(codeSendError({}, "signup")).toBe("Something went wrong. Please try again.");
  });

  it("keeps only six digits of a typed code", () => {
    expect(codeDigits("123 456")).toBe("123456");
    expect(codeDigits("12-34-56-78")).toBe("123456");
  });
});

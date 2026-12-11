// @vitest-environment node
import { describe, expect, it } from "vitest";

import {
  encryptPush,
  fromB64url,
  isVapidKeys,
  newVapidKeys,
  pushEndpointOk,
  toB64url,
  vapidAuthorization,
} from "@/lib/web-push";

// RFC 8291, section 5. The expected body was also produced byte for byte by the http_ece library.
const RFC = {
  plaintext: "When I grow up, I want to be a watermelon",
  asPrivate: "yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw",
  asPublic:
    "BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8",
  uaPublic:
    "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4",
  authSecret: "BTBZMqHH6r4Tts7J_aSIgg",
  salt: "DGv6ra1nlYgDCS1FRnbzlw",
  body: "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN",
};

async function rfcSenderKeys(): Promise<CryptoKeyPair> {
  const pub = fromB64url(RFC.asPublic);
  const jwk = {
    kty: "EC",
    crv: "P-256",
    x: toB64url(pub.slice(1, 33)),
    y: toB64url(pub.slice(33)),
  };
  const curve = { name: "ECDH", namedCurve: "P-256" };
  return {
    privateKey: await crypto.subtle.importKey("jwk", { ...jwk, d: RFC.asPrivate }, curve, true, [
      "deriveBits",
    ]),
    publicKey: await crypto.subtle.importKey("jwk", jwk, curve, true, []),
  };
}

describe("push encryption", () => {
  it("matches RFC 8291's worked example", async () => {
    const body = await encryptPush(
      new TextEncoder().encode(RFC.plaintext),
      RFC.uaPublic,
      RFC.authSecret,
      { senderKeys: await rfcSenderKeys(), salt: fromB64url(RFC.salt) },
    );
    expect(toB64url(body)).toBe(RFC.body);
  });

  it("uses a new key and salt every time", async () => {
    const text = new TextEncoder().encode("New text");
    const a = await encryptPush(text, RFC.uaPublic, RFC.authSecret);
    const b = await encryptPush(text, RFC.uaPublic, RFC.authSecret);
    expect(a.length).toBe(86 + text.length + 17);
    expect(toB64url(a)).not.toBe(toB64url(b));
  });

  it("refuses a phone key that isn't a P-256 point, and text too long to send", async () => {
    const text = new TextEncoder().encode("Hi");
    await expect(encryptPush(text, toB64url(new Uint8Array(10)), RFC.authSecret)).rejects.toThrow(
      "bad_phone_key",
    );
    await expect(encryptPush(new Uint8Array(4000), RFC.uaPublic, RFC.authSecret)).rejects.toThrow(
      "too_long",
    );
  });
});

describe("VAPID signature", () => {
  it("signs a token for the push service that checks out with Bookaah's public key", async () => {
    const keys = await newVapidKeys();
    expect(isVapidKeys(keys)).toBe(true);

    const header = await vapidAuthorization(
      keys,
      "https://web.push.apple.com/QGx-abc123",
      "https://bookaah.com",
      1_800_000_000,
    );
    const match = /^vapid t=([\w-]+)\.([\w-]+)\.([\w-]+), k=([\w-]+)$/.exec(header);
    expect(match).not.toBeNull();
    const [, head, claims, sig, k] = match as unknown as string[];
    expect(k).toBe(keys.publicKey);
    expect(JSON.parse(new TextDecoder().decode(fromB64url(head!)))).toEqual({
      typ: "JWT",
      alg: "ES256",
    });
    expect(JSON.parse(new TextDecoder().decode(fromB64url(claims!)))).toEqual({
      aud: "https://web.push.apple.com",
      exp: 1_800_000_000 + 12 * 60 * 60,
      sub: "https://bookaah.com",
    });

    const pub = await crypto.subtle.importKey(
      "raw",
      fromB64url(keys.publicKey),
      { name: "ECDSA", namedCurve: "P-256" },
      false,
      ["verify"],
    );
    const ok = await crypto.subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      pub,
      fromB64url(sig!),
      new TextEncoder().encode(`${head}.${claims}`),
    );
    expect(ok).toBe(true);
  });

  it("only accepts a stored key with both halves", () => {
    expect(isVapidKeys(null)).toBe(false);
    expect(isVapidKeys({ publicKey: "abc", privateJwk: {} })).toBe(false);
    expect(isVapidKeys({ publicKey: RFC.uaPublic, privateJwk: { kty: "EC", crv: "P-256" } })).toBe(
      false,
    );
  });
});

describe("push services", () => {
  it("sends only to the phone makers' push services", () => {
    for (const ok of [
      "https://fcm.googleapis.com/fcm/send/abc",
      "https://web.push.apple.com/QGx",
      "https://api.push.apple.com/3/device/x",
      "https://updates.push.services.mozilla.com/wpush/v2/x",
      "https://wns2-sy3p.notify.windows.com/w/?token=x",
    ]) {
      expect(pushEndpointOk(ok), ok).toBe(true);
    }
    for (const bad of [
      "http://fcm.googleapis.com/fcm/send/abc",
      "https://fcm.googleapis.com:8443/fcm/send/abc",
      "https://fcm.googleapis.com.evil.example/x",
      "https://notpush.apple.com/x",
      "https://bookaah.com/api",
      "not a url",
    ]) {
      expect(pushEndpointOk(bad), bad).toBe(false);
    }
  });
});

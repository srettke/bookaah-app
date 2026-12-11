/**
 * Web Push in plain WebCrypto, so it runs in the Worker without Node libraries:
 * the VAPID signature that proves a push came from Bookaah (RFC 8292), and the encryption that
 * keeps its words between Bookaah and the phone (RFC 8291, "aes128gcm", one record).
 */

const encoder = new TextEncoder();

export function toB64url(bytes: Uint8Array): string {
  let text = "";
  for (const b of bytes) text += String.fromCharCode(b);
  return btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function fromB64url(text: string): Uint8Array<ArrayBuffer> {
  const b64 = text.trim().replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

function concat(...parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

/** Bookaah's signing key: the public half goes to phones, the private half stays on the server. */
export type VapidKeys = { publicKey: string; privateJwk: JsonWebKey };

export async function newVapidKeys(): Promise<VapidKeys> {
  const pair = (await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, [
    "sign",
    "verify",
  ])) as CryptoKeyPair;
  const raw = new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey));
  return {
    publicKey: toB64url(raw),
    privateJwk: await crypto.subtle.exportKey("jwk", pair.privateKey),
  };
}

/** True for a stored key that has both halves in the expected shape. */
export function isVapidKeys(value: unknown): value is VapidKeys {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  const jwk = v["privateJwk"] as Record<string, unknown> | undefined;
  return (
    typeof v["publicKey"] === "string" &&
    fromB64url(v["publicKey"]).length === 65 &&
    !!jwk &&
    jwk["kty"] === "EC" &&
    jwk["crv"] === "P-256" &&
    typeof jwk["d"] === "string"
  );
}

/** How long a signature lasts. Push services refuse more than 24 hours. */
const VAPID_HOURS = 12;

/** The Authorization header for one push, signed with Bookaah's key (RFC 8292). */
export async function vapidAuthorization(
  keys: VapidKeys,
  endpoint: string,
  subject: string,
  nowSeconds: number,
): Promise<string> {
  const header = toB64url(encoder.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const claims = toB64url(
    encoder.encode(
      JSON.stringify({
        aud: new URL(endpoint).origin,
        exp: nowSeconds + VAPID_HOURS * 60 * 60,
        sub: subject,
      }),
    ),
  );
  const unsigned = `${header}.${claims}`;
  const { key_ops: _ops, ext: _ext, ...jwk } = keys.privateJwk;
  const key = await crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"],
  );
  // WebCrypto signs ECDSA as r || s, which is exactly what a JWT's ES256 signature is.
  const signature = new Uint8Array(
    await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, encoder.encode(unsigned)),
  );
  return `vapid t=${unsigned}.${toB64url(signature)}, k=${keys.publicKey}`;
}

async function hkdf(
  salt: Uint8Array<ArrayBuffer>,
  ikm: Uint8Array<ArrayBuffer>,
  info: Uint8Array<ArrayBuffer>,
  bytes: number,
): Promise<Uint8Array<ArrayBuffer>> {
  const key = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(
    await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, key, bytes * 8),
  );
}

/** Size of the one encrypted record. Push services take at most 4,096 bytes in all. */
const RECORD_SIZE = 4096;

/** Fixed sender key and salt, only for checking against published examples. */
export type EncryptOptions = { senderKeys?: CryptoKeyPair; salt?: Uint8Array<ArrayBuffer> };

/**
 * Encrypts one push for one phone (RFC 8291): an ECDH secret with the phone's key, mixed with the
 * phone's auth secret, gives the AES-128-GCM key and nonce. Returns the request body.
 */
export async function encryptPush(
  plaintext: Uint8Array<ArrayBuffer>,
  phonePublicKey: string,
  phoneAuthSecret: string,
  options: EncryptOptions = {},
): Promise<Uint8Array<ArrayBuffer>> {
  const uaPublic = fromB64url(phonePublicKey);
  const authSecret = fromB64url(phoneAuthSecret);
  if (uaPublic.length !== 65 || uaPublic[0] !== 4) throw new Error("bad_phone_key");
  if (authSecret.length < 16) throw new Error("bad_auth_secret");
  if (plaintext.length > RECORD_SIZE - 17 - 86) throw new Error("too_long");

  const sender =
    options.senderKeys ??
    ((await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, [
      "deriveBits",
    ])) as CryptoKeyPair);
  const salt = options.salt ?? crypto.getRandomValues(new Uint8Array(16));
  const asPublic = new Uint8Array(await crypto.subtle.exportKey("raw", sender.publicKey));

  const phoneKey = await crypto.subtle.importKey(
    "raw",
    uaPublic,
    { name: "ECDH", namedCurve: "P-256" },
    false,
    [],
  );
  const ecdhSecret = new Uint8Array(
    await crypto.subtle.deriveBits({ name: "ECDH", public: phoneKey }, sender.privateKey, 256),
  );
  const ikm = await hkdf(
    authSecret,
    ecdhSecret,
    concat(encoder.encode("WebPush: info\0"), uaPublic, asPublic),
    32,
  );
  const cek = await hkdf(salt, ikm, encoder.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, encoder.encode("Content-Encoding: nonce\0"), 12);

  const aesKey = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  // One record, so it ends with the last-record delimiter 0x02 and no padding.
  const sealed = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: "AES-GCM", iv: nonce },
      aesKey,
      concat(plaintext, new Uint8Array([2])),
    ),
  );

  const header = new Uint8Array(16 + 4 + 1 + asPublic.length);
  header.set(salt, 0);
  new DataView(header.buffer).setUint32(16, RECORD_SIZE);
  header[20] = asPublic.length;
  header.set(asPublic, 21);
  return concat(header, sealed);
}

/** Push services Bookaah will send to. Anything else is refused, so the server can't be aimed elsewhere. */
const PUSH_HOSTS = [
  "fcm.googleapis.com",
  "updates.push.services.mozilla.com",
  "web.push.apple.com",
  ".push.apple.com",
  ".notify.windows.com",
];

export function pushEndpointOk(endpoint: string): boolean {
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || url.port !== "") return false;
  return PUSH_HOSTS.some((h) =>
    h.startsWith(".") ? url.hostname.endsWith(h) : url.hostname === h,
  );
}

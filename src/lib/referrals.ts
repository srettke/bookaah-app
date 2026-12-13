/**
 * Invite a friend (owner's request, 13 Dec 2026): each customer has a link,
 * bookaah.com/r/<code>, the code being the last 4 digits of her mobile (a letter added if taken).
 * A friend who opens it and signs up is linked to her, and when the friend pays the sign-up she
 * gets 250 free messages, once (apply_payment). Pure parts here.
 */
export const REFERRAL_CREDITS = 250;
export const REF_COOKIE = "bk_ref";
export const REF_COOKIE_MAX_AGE = 30 * 24 * 60 * 60;

export function referralLink(code: string): string {
  return `bookaah.com/r/${code}`;
}

/** A referral code as it appears in a link. */
export function readReferralCode(raw: string | null | undefined): string | null {
  const code = (raw ?? "").trim().toLowerCase();
  return /^[0-9a-f]{4}[a-z]{0,2}$/.test(code) ? code : null;
}

/** The referral code in a Cookie header or document.cookie, if there is one. */
export function referralCodeFromCookies(cookies: string): string | null {
  for (const part of cookies.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === REF_COOKIE) return readReferralCode(decodeURIComponent(v.join("=")));
  }
  return null;
}

/** What the referrer is texted when a friend she invited pays. */
export function referralPaidText(): string {
  return `Bookaah: someone you invited just joined, so we've added ${REFERRAL_CREDITS} free messages to your account. Thank you!`;
}

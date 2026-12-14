/**
 * Emails to the owner (info@bookaah.com) about sign-ups and payments: what they say and when one
 * is due. Pure, so the wording and the rules are tested; sending is owner-email.server.ts.
 */
import { money } from "./format";
import { formatPhone } from "./phone";

export const OWNER_EMAIL_TO = "info@bookaah.com";
// Sent from the mail.bookaah.com subdomain, so onboarding it in Email Sending never touches the
// root domain's Microsoft 365 records (its DMARC in particular).
export const OWNER_EMAIL_FROM = "notifications@mail.bookaah.com";

export type OwnerEmail = { subject: string; text: string };

function perthTime(at: Date): string {
  return at.toLocaleString("en-AU", {
    timeZone: "Australia/Perth",
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

/**
 * Whether a sign-in code request is someone new putting their mobile in: the number hasn't been
 * confirmed yet and this person hasn't been emailed about before (app_metadata.signup_emailed).
 */
export function isNewSignup(payload: unknown): { userId: string } | null {
  const record =
    payload != null && typeof payload === "object" ? (payload as Record<string, unknown>) : {};
  const user =
    record["user"] != null && typeof record["user"] === "object"
      ? (record["user"] as Record<string, unknown>)
      : null;
  if (!user || typeof user["id"] !== "string") return null;
  if (user["phone_confirmed_at"]) return null;
  const meta =
    user["app_metadata"] != null && typeof user["app_metadata"] === "object"
      ? (user["app_metadata"] as Record<string, unknown>)
      : {};
  if (meta["signup_emailed"] === true) return null;
  return { userId: user["id"] };
}

export function signupEmail(phone: string, at: Date): OwnerEmail {
  const mobile = formatPhone(phone);
  return {
    subject: `New sign-up: ${mobile}`,
    text: [
      "Someone has just put their mobile into Bookaah.",
      "",
      `Mobile: ${mobile}`,
      `When: ${perthTime(at)} (Perth time)`,
      "",
      "They haven't paid yet. You'll get another email if they pay the sign-up.",
    ].join("\n"),
  };
}

export function paidEmail(p: {
  phone: string | null;
  name: string | null;
  amountCents: number;
  number: string | null;
  at: Date;
}): OwnerEmail {
  const mobile = p.phone ? formatPhone(p.phone) : "not on file";
  const name = p.name?.trim() || "no name yet";
  return {
    subject: `Paid ${money(p.amountCents)}: ${mobile} (${name})`,
    text: [
      "A sign-up has just paid.",
      "",
      `Name: ${name}`,
      `Mobile: ${mobile}`,
      `Paid: ${money(p.amountCents)}`,
      `Bookaah number: ${p.number ? formatPhone(p.number) : "not issued yet"}`,
      `When: ${perthTime(p.at)} (Perth time)`,
    ].join("\n"),
  };
}

/** A customer's assistant has made her first booking (owner's request, 14 Dec 2026). */
export function firstBookingEmail(o: {
  name: string;
  mobile: string;
  number: string | null;
  when: string;
  what: string;
  priceCents: number;
}): { subject: string; text: string } {
  const who = o.name.trim() || formatPhone(o.mobile);
  return {
    subject: `First booking: ${who}'s assistant just booked a client`,
    text: [
      `${who}'s assistant has made her first booking.`,
      "",
      `Customer: ${who} (${formatPhone(o.mobile)})`,
      `Bookaah number: ${o.number ? formatPhone(o.number) : "none"}`,
      `Booking: ${o.what}, ${o.when}`,
      `Price: $${(o.priceCents / 100).toFixed(o.priceCents % 100 ? 2 : 0)}`,
    ].join("\n"),
  };
}

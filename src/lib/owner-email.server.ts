/**
 * Sends the owner's emails (owner-email.ts) through Cloudflare Email Service: the Worker's
 * OWNER_EMAIL binding (wrangler.jsonc), which can only send to info@bookaah.com. An email that
 * can't go is logged and never stops the sign-in code or the payment it's about.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";
import { OWNER_EMAIL_FROM, OWNER_EMAIL_TO, paidEmail, type OwnerEmail } from "./owner-email";

type Admin = SupabaseClient<Database>;

type EmailBinding = {
  send(message: {
    to: string;
    from: { email: string; name: string };
    subject: string;
    text: string;
  }): Promise<{ messageId: string }>;
};

/** Sends one email to the owner. True when Cloudflare took it. */
export async function emailOwner(email: OwnerEmail): Promise<boolean> {
  const binding = (globalThis as { __env__?: { OWNER_EMAIL?: EmailBinding } }).__env__?.OWNER_EMAIL;
  if (!binding) {
    console.error("Owner email not sent: the OWNER_EMAIL binding isn't there");
    return false;
  }
  try {
    await binding.send({
      to: OWNER_EMAIL_TO,
      from: { email: OWNER_EMAIL_FROM, name: "Bookaah" },
      subject: email.subject,
      text: email.text,
    });
    return true;
  } catch (e) {
    const code = e && typeof e === "object" && "code" in e ? String(e.code) : "";
    console.error("Owner email not sent", code, e instanceof Error ? e.message : e);
    return false;
  }
}

/** Remembers on the sign-in user that the owner has been told, so it's one email per person. */
export async function markSignupEmailed(admin: Admin, userId: string): Promise<void> {
  const { error } = await admin.auth.admin.updateUserById(userId, {
    app_metadata: { signup_emailed: true },
  });
  if (error) console.error("Sign-up email not remembered", error.message);
}

/** After a sign-up payment: who paid, how much, and her number if it's ready. */
export async function emailOwnerPaid(
  admin: Admin,
  paymentId: string,
  userId: string,
): Promise<void> {
  try {
    const [profile, account, payment] = await Promise.all([
      admin.from("profiles").select("working_name, primary_mobile").eq("id", userId).maybeSingle(),
      admin.from("accounts").select("bookaah_number").eq("user_id", userId).maybeSingle(),
      admin.from("payments").select("amount_cents").eq("id", paymentId).maybeSingle(),
    ]);
    await emailOwner(
      paidEmail({
        phone: profile.data?.primary_mobile ?? null,
        name: profile.data?.working_name ?? null,
        amountCents: payment.data?.amount_cents ?? 0,
        number: account.data?.bookaah_number ?? null,
        at: new Date(),
      }),
    );
  } catch (e) {
    console.error("Paid email not sent", e instanceof Error ? e.message : e);
  }
}

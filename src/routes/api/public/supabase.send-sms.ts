import { createFileRoute } from "@tanstack/react-router";

import { MOBILE_MESSAGE_API, mobileMessageAuth } from "@/lib/mobile-message.server";
import { sendOutcome } from "@/lib/sending";
import { isNewSignup, signupEmail } from "@/lib/owner-email";
import { emailOwner, markSignupEmailed } from "@/lib/owner-email.server";
import { hookSignatureOk, otpSender, otpText, readSmsHook } from "@/lib/sms-hook";

function failed(status: number, message: string) {
  return Response.json({ error: { http_code: status, message } }, { status });
}

/**
 * Supabase Auth calls this (its "Send SMS" hook) to text a sign-in code. Only calls signed with
 * the hook's secret are accepted. The code goes out through Mobile Message from OTP_SENDER.
 */
export const Route = createFileRoute("/api/public/supabase/send-sms")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env["SUPABASE_SEND_SMS_HOOK_SECRET"];
        const sender = otpSender(process.env["OTP_SENDER"]);
        const auth = mobileMessageAuth();
        if (!secret || !sender || !auth) {
          console.error(
            "Sign-in codes aren't set up: hook secret, OTP_SENDER or API login missing",
          );
          return failed(503, "Sign-in codes aren't set up yet.");
        }

        const raw = await request.text();
        const id = request.headers.get("webhook-id") ?? "";
        const ok = await hookSignatureOk(
          secret,
          {
            id,
            timestamp: request.headers.get("webhook-timestamp") ?? "",
            signature: request.headers.get("webhook-signature") ?? "",
          },
          raw,
          Date.now(),
        );
        if (!ok) return failed(401, "Invalid signature.");

        let payload: unknown = null;
        try {
          payload = JSON.parse(raw);
        } catch {
          return failed(400, "Unreadable request.");
        }
        const sms = readSmsHook(payload);
        if (!sms) return failed(400, "Codes are only texted to Australian mobiles.");

        let status = 599;
        let body: unknown = null;
        try {
          const response = await fetch(`${MOBILE_MESSAGE_API}/v1/messages`, {
            method: "POST",
            headers: {
              Authorization: auth,
              "Content-Type": "application/json",
              // Supabase repeats a call with the same id, so the code is never texted twice.
              "Idempotency-Key": id,
            },
            body: JSON.stringify({
              // Sign-in codes are never stopped by someone's STOP on Bookaah's texts.
              ignore_unsubscribes: true,
              messages: [
                {
                  to: sms.phone.slice(1),
                  message: otpText(sms.otp),
                  sender,
                  custom_ref: `code-${id}`.slice(0, 60),
                },
              ],
            }),
          });
          status = response.status;
          const text = await response.text();
          try {
            body = JSON.parse(text);
          } catch {
            body = null;
          }
        } catch (error) {
          console.error("Sign-in code: request failed", error);
        }
        const outcome = sendOutcome(status, body);
        if (!outcome.ok) {
          console.error(`Sign-in code not sent (${outcome.code})`);
          return failed(502, "The code couldn't be texted.");
        }

        // Someone new has put their mobile in: the owner gets one email about them. Capped at 2
        // seconds, so Supabase never waits long for the code.
        const fresh = isNewSignup(payload);
        if (fresh) {
          // Remembered before the email goes, so a second code request a moment later (a resend,
          // or going back and re-entering the number) never sends a second email.
          const tell = async () => {
            const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
            await markSignupEmailed(supabaseAdmin, fresh.userId);
            await emailOwner(signupEmail(sms.phone, new Date()));
          };
          await Promise.race([
            tell().catch((e) => console.error("Sign-up email failed", e)),
            new Promise((done) => setTimeout(done, 2000)),
          ]);
        }
        return Response.json({});
      },
    },
  },
});

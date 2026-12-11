/** Signing in with a mobile number and a texted code: plain words for what went wrong. */

export type SignInMode = "signin" | "signup";

/** Seconds before another code can be asked for. */
export const RESEND_SECONDS = 30;

/** What to tell the person when a code can't be sent, from Supabase's error. */
export function codeSendError(
  error: { code?: string | undefined; status?: number | undefined; message?: string | undefined },
  mode: SignInMode,
): string {
  const code = error.code ?? "";
  const message = (error.message ?? "").toLowerCase();
  if (error.status === 429 || code.startsWith("over_") || message.includes("rate limit")) {
    return "Please wait a minute before asking for another code.";
  }
  if (
    mode === "signin" &&
    (code === "otp_disabled" ||
      code === "signup_disabled" ||
      message.includes("signups not allowed"))
  ) {
    return "There’s no account for that number yet. Check it, or create an account.";
  }
  if (code === "phone_provider_disabled" || code === "sms_send_failed" || message.includes("sms")) {
    return "We couldn’t text that number just now. Please try again in a minute.";
  }
  if (code === "validation_failed" || message.includes("phone")) {
    return "That number doesn’t look right. Use your Australian mobile, like 0412 345 678.";
  }
  return "Something went wrong. Please try again.";
}

/** Only the digits of what was typed, at most six. */
export function codeDigits(typed: string): string {
  return typed.replace(/\D/g, "").slice(0, 6);
}

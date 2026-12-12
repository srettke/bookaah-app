import { useEffect, useState } from "react";
import { toast } from "sonner";

import { SignUpAgreement } from "@/components/app/legal-links";
import { Btn, Field, inputCls } from "@/components/app/ui";
import { supabase } from "@/integrations/supabase/client";
import { formatPhone, normaliseAuMobile } from "@/lib/phone";
import { codeDigits, codeSendError, RESEND_SECONDS, type SignInMode } from "@/lib/sign-in";

const SIGN_UP_HINT =
  "Your own phone. You sign in with it, and we keep it so you can text your Bookaah number from it any time and tell your assistant what to do, like “Move my 1pm to 3pm and text me when it’s done.” Booking alerts and credit warnings come here too.";

/**
 * Signing up and signing in with a mobile number: a 6-digit code is texted to it, and the code is
 * the sign-in. There are no passwords, so nothing to reset.
 */
export function PhoneSignIn({
  mode,
  onModeChange,
  onSignedIn,
}: {
  mode: SignInMode;
  onModeChange: (mode: SignInMode) => void;
  onSignedIn: () => void;
}) {
  const [mobile, setMobile] = useState("");
  const [phone, setPhone] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  async function sendCode(to: string) {
    setBusy(true);
    const { error } = await supabase.auth.signInWithOtp({
      phone: to,
      options: { shouldCreateUser: mode === "signup" },
    });
    setBusy(false);
    if (error) return void toast.error(codeSendError(error, mode));
    setPhone(to);
    setCode("");
    setWait(RESEND_SECONDS);
  }

  async function submitNumber() {
    const to = normaliseAuMobile(mobile);
    if (!to) return void toast.error("Enter your Australian mobile number, like 0412 345 678.");
    await sendCode(to);
  }

  async function submitCode() {
    if (!phone) return;
    const token = codeDigits(code);
    if (token.length !== 6) return void toast.error("Enter the 6-digit code from the text.");
    setBusy(true);
    const { error } = await supabase.auth.verifyOtp({ phone, token, type: "sms" });
    setBusy(false);
    if (error) {
      return void toast.error(
        "That code isn’t right, or it has run out. Check it, or text yourself a new one.",
      );
    }
    onSignedIn();
  }

  if (phone) {
    return (
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void submitCode();
        }}
      >
        <h1 className="text-[28px] leading-tight font-black text-(--bk-plum)">Check your texts</h1>
        <p className="text-[17px] leading-snug text-(--bk-text)">
          We texted a 6-digit code to{" "}
          <span className="font-extrabold text-(--bk-plum)">{formatPhone(phone)}</span>.
        </p>
        <Field label="Code from the text">
          <input
            className={`${inputCls} text-center text-[24px] tracking-[0.4em]`}
            aria-label="Code from the text"
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            maxLength={7}
            placeholder="••••••"
            value={code}
            onChange={(e) => setCode(codeDigits(e.target.value))}
          />
        </Field>
        <Btn type="submit" disabled={busy}>
          {busy ? "Checking…" : mode === "signup" ? "Create account" : "Sign in"}
        </Btn>
        <button
          type="button"
          disabled={busy || wait > 0}
          className="text-[16px] font-bold text-(--bk-pink-deep) disabled:text-(--bk-muted)"
          onClick={() => void sendCode(phone)}
        >
          {wait > 0 ? `Text me a new code in ${wait}s` : "Text me a new code"}
        </button>
        <button
          type="button"
          className="text-[16px] font-bold text-(--bk-plum)"
          onClick={() => {
            setPhone(null);
            setCode("");
          }}
        >
          Use a different number
        </button>
      </form>
    );
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        void submitNumber();
      }}
    >
      <h1 className="text-[28px] leading-tight font-black text-(--bk-plum)">
        {mode === "signup" ? "Create your account" : "Welcome back"}
      </h1>
      <Field
        label="Your mobile"
        hint={mode === "signup" ? SIGN_UP_HINT : "We’ll text you a code. No password needed."}
      >
        <input
          className={inputCls}
          aria-label="Your mobile"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="04xx xxx xxx"
          value={mobile}
          onChange={(e) => setMobile(e.target.value)}
        />
      </Field>
      <Btn type="submit" disabled={busy}>
        {busy ? "Sending…" : "Text me a code"}
      </Btn>
      {mode === "signup" && <SignUpAgreement />}
      <button
        type="button"
        className="text-[16px] font-bold text-(--bk-plum)"
        onClick={() => onModeChange(mode === "signup" ? "signin" : "signup")}
      >
        {mode === "signup" ? "Already have an account? Sign in" : "New here? Create an account"}
      </button>
    </form>
  );
}

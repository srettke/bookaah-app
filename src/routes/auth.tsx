import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import bookaahLogo from "@/assets/bookaah-logo.png";
import { Btn, Field, inputCls } from "@/components/app/ui";
import { supabase } from "@/integrations/supabase/client";
import { normaliseAuMobile } from "@/lib/phone";

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): { mode?: "signup" } =>
    s["mode"] === "signup" ? { mode: "signup" } : {},
  head: () => ({
    meta: [
      { title: "Sign in — Bookaah" },
      {
        name: "description",
        content: "Sign in to Bookaah or create your account to get your work number.",
      },
      { property: "og:title", content: "Sign in — Bookaah" },
      {
        property: "og:description",
        content: "Sign in to Bookaah or create your account to get your work number.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup" | "forgot">(search.mode ?? "signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mobile, setMobile] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<"confirm" | "reset" | null>(null);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ to: "/app", replace: true });
    });
  }, [navigate]);

  async function submit() {
    const mail = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(mail)) return void toast.error("Enter your email address.");
    setBusy(true);
    if (mode === "forgot") {
      const { error } = await supabase.auth.resetPasswordForEmail(mail, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      setBusy(false);
      if (error) return void toast.error("We couldn’t send that email. Please try again.");
      return setSent("reset");
    }
    if (mode === "signup") {
      const phone = normaliseAuMobile(mobile);
      if (!phone) {
        setBusy(false);
        return void toast.error("Enter your Australian mobile number, like 0412 345 678.");
      }
      if (password.length < 8) {
        setBusy(false);
        return void toast.error("Use a password of at least 8 characters.");
      }
      const { data, error } = await supabase.auth.signUp({
        email: mail,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth`,
          data: { primary_mobile: phone },
        },
      });
      setBusy(false);
      if (error) return void toast.error(error.message);
      if (data.session) return void navigate({ to: "/app", replace: true });
      return setSent("confirm");
    }
    const { error } = await supabase.auth.signInWithPassword({ email: mail, password });
    setBusy(false);
    if (error)
      return void toast.error(
        "That email and password don’t match. If you just signed up, confirm your email first.",
      );
    void navigate({ to: "/app", replace: true });
  }

  return (
    <main className="min-h-dvh bg-(--bk-tint) px-5 py-8 font-nunito text-(--bk-ink)">
      <div className="mx-auto flex w-full max-w-md flex-col gap-6">
        <Link to="/" aria-label="Bookaah home" className="self-center">
          <img src={bookaahLogo} alt="Bookaah" className="h-10 w-44 object-contain" />
        </Link>
        <div className="flex flex-col gap-5 rounded-3xl border border-(--bk-border) bg-(--bk-white) p-6">
          {sent ? (
            <>
              <h1 className="text-[28px] leading-tight font-black text-(--bk-plum)">
                Check your email
              </h1>
              <p className="text-[17px] leading-snug text-(--bk-text)">
                {sent === "confirm"
                  ? `We sent a link to ${email.trim()}. Tap it to confirm your email, then sign in to finish setting up.`
                  : `If ${email.trim()} has an account, a link to set a new password is on its way.`}
              </p>
              <Btn
                variant="outline"
                onClick={() => {
                  setSent(null);
                  setMode("signin");
                }}
              >
                Back to sign in
              </Btn>
            </>
          ) : (
            <form
              className="flex flex-col gap-4"
              onSubmit={(e) => {
                e.preventDefault();
                void submit();
              }}
            >
              <h1 className="text-[28px] leading-tight font-black text-(--bk-plum)">
                {mode === "signup"
                  ? "Create your account"
                  : mode === "forgot"
                    ? "Forgot your password?"
                    : "Welcome back"}
              </h1>
              <Field label="Email">
                <input
                  className={inputCls}
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </Field>
              {mode !== "forgot" ? (
                <Field
                  label="Password"
                  {...(mode === "signup" ? { hint: "At least 8 characters." } : {})}
                >
                  <input
                    className={inputCls}
                    type="password"
                    autoComplete={mode === "signup" ? "new-password" : "current-password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </Field>
              ) : null}
              {mode === "signup" ? (
                <Field
                  label="Your mobile"
                  hint="Your own phone. We keep it so you can text your Bookaah number from it any time and tell your assistant what to do, like “Move my 1pm to 3pm and text me when it’s done.” Booking alerts and credit warnings come here too."
                >
                  <input
                    className={inputCls}
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="04xx xxx xxx"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                  />
                </Field>
              ) : null}
              <Btn type="submit" disabled={busy}>
                {mode === "signup"
                  ? "Create account"
                  : mode === "forgot"
                    ? "Email me a link"
                    : "Sign in"}
              </Btn>
              {mode === "signin" ? (
                <button
                  type="button"
                  className="text-[16px] font-bold text-(--bk-pink-deep)"
                  onClick={() => setMode("forgot")}
                >
                  Forgot your password?
                </button>
              ) : null}
              <button
                type="button"
                className="text-[16px] font-bold text-(--bk-plum)"
                onClick={() => setMode(mode === "signup" ? "signin" : "signup")}
              >
                {mode === "signup"
                  ? "Already have an account? Sign in"
                  : "New here? Create an account"}
              </button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}

import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import bookaahLogo from "@/assets/bookaah-logo.png";
import { PhoneSignIn } from "@/components/app/phone-sign-in";
import { supabase } from "@/integrations/supabase/client";
import type { SignInMode } from "@/lib/sign-in";

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): { mode?: "signup" } =>
    s["mode"] === "signup" ? { mode: "signup" } : {},
  head: () => ({
    meta: [
      { title: "Sign in — Bookaah" },
      {
        name: "description",
        content:
          "Sign in to Bookaah with your mobile, or create your account to get your work number.",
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
  const [mode, setMode] = useState<SignInMode>(search.mode ?? "signin");

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ to: "/app", replace: true });
    });
  }, [navigate]);

  return (
    <main className="min-h-dvh bg-(--bk-tint) px-5 pt-[calc(2rem+env(safe-area-inset-top))] pb-[calc(2rem+env(safe-area-inset-bottom))] font-nunito text-(--bk-ink)">
      <div className="mx-auto flex w-full max-w-md flex-col gap-6">
        <Link to="/" aria-label="Bookaah home" className="self-center">
          <img src={bookaahLogo} alt="Bookaah" className="h-10 w-44 object-contain" />
        </Link>
        <div className="flex flex-col gap-5 rounded-3xl border border-(--bk-border) bg-(--bk-white) p-6">
          <PhoneSignIn
            mode={mode}
            onModeChange={setMode}
            onSignedIn={() => void navigate({ to: "/app", replace: true })}
          />
        </div>
      </div>
    </main>
  );
}

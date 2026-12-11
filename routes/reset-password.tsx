import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";

import { Btn, Field, inputCls } from "@/components/app/ui";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Set a new password — Bookaah" },
      { name: "description", content: "Choose a new password for your Bookaah account." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Set a new password — Bookaah" },
      { property: "og:description", content: "Choose a new password for your Bookaah account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (password.length < 8) return void toast.error("Use a password of at least 8 characters.");
    setBusy(true);
    const { data } = await supabase.auth.getSession();
    if (!data.session) {
      setBusy(false);
      return void toast.error("This link has expired. Ask for a new one from the sign-in page.");
    }
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) return void toast.error(error.message);
    toast.success("Password changed");
    void navigate({ to: "/app", replace: true });
  }

  return (
    <main className="min-h-dvh bg-(--bk-tint) px-5 py-10 font-nunito text-(--bk-ink)">
      <form
        className="mx-auto flex w-full max-w-md flex-col gap-4 rounded-3xl border border-(--bk-border) bg-(--bk-white) p-6"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <h1 className="text-[28px] leading-tight font-black text-(--bk-plum)">
          Set a new password
        </h1>
        <Field label="New password" hint="At least 8 characters.">
          <input
            className={inputCls}
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
        <Btn type="submit" disabled={busy}>
          Save password
        </Btn>
      </form>
    </main>
  );
}

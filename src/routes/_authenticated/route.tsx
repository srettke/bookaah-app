import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect } from "react";

import { supabase } from "@/integrations/supabase/client";
import { LEAD_COOKIE, leadCodeFromCookies } from "@/lib/sales";
import { claimLeadCode } from "@/lib/sales.functions";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  // Runs before every screen change, so it reads the session kept on the phone instead of asking
  // Supabase each time (getUser is a round trip to Sydney). The database still checks every
  // request against the signed-in user, so this only decides which screen to show.
  beforeLoad: async () => {
    const { data } = await supabase.auth.getSession();
    const user = data.session?.user;
    if (!user) throw redirect({ to: "/auth" });
    return { userId: user.id };
  },
  head: () => ({ meta: [{ name: "robots", content: "noindex" }] }),
  component: SignedIn,
});

function SignedIn() {
  // A personal link from a sales text left its code on this phone: the account is linked to that
  // text once, then the code is cleared.
  const claim = useServerFn(claimLeadCode);
  useEffect(() => {
    const code = leadCodeFromCookies(document.cookie);
    if (!code) return;
    claim({ data: { code } })
      .catch(() => undefined)
      .finally(() => {
        document.cookie = `${LEAD_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax; Secure`;
      });
  }, [claim]);
  return <Outlet />;
}

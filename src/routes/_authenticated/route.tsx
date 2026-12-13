import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect } from "react";

import { supabase } from "@/integrations/supabase/client";
import { LEAD_COOKIE, leadCodeFromCookies } from "@/lib/sales";
import { claimLeadCode } from "@/lib/sales.functions";
import { REF_COOKIE, referralCodeFromCookies } from "@/lib/referrals";
import { claimReferral } from "@/lib/referrals.functions";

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
  // Someone's invite link (bookaah.com/r/<code>): her account is linked to them, once.
  const claimRef = useServerFn(claimReferral);
  useEffect(() => {
    const code = referralCodeFromCookies(document.cookie);
    if (!code) return;
    claimRef({ data: { code } })
      .catch(() => undefined)
      .finally(() => {
        document.cookie = `${REF_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax; Secure`;
      });
  }, [claimRef]);
  // When she last opened Bookaah, for the "you haven't opened Bookaah" text (at most hourly).
  useEffect(() => {
    void (async () => {
      const { data } = await supabase.auth.getSession();
      const id = data.session?.user.id;
      if (!id) return;
      const hourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
      await supabase
        .from("profiles")
        .update({ last_seen_at: new Date().toISOString() })
        .eq("id", id)
        .or(`last_seen_at.is.null,last_seen_at.lt.${hourAgo}`);
    })().catch(() => undefined);
  }, []);
  return <Outlet />;
}

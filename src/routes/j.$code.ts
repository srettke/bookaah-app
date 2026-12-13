import { createFileRoute } from "@tanstack/react-router";

import { LEAD_COOKIE, LEAD_COOKIE_MAX_AGE, readLeadCode } from "@/lib/sales";

/**
 * A personal link from a sales text: bookaah.com/j/<code>, the code being the last 4 digits of
 * the mobile we texted. Records the tap, leaves the code on her phone for 30 days so the account
 * she makes is linked to that text (whatever number she signs up with), and opens the home page.
 */
async function open(request: Request, raw: string) {
  const code = readLeadCode(raw);
  const home = new URL("/", request.url).toString();
  if (!code) return Response.redirect(home, 302);
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin
      .from("sales_leads")
      .update({ clicked_at: new Date().toISOString() })
      .eq("code", code)
      .is("clicked_at", null);
  } catch (e) {
    console.error("Link tap not recorded", e instanceof Error ? e.message : e);
  }
  return new Response(null, {
    status: 302,
    headers: {
      Location: home,
      "Set-Cookie": `${LEAD_COOKIE}=${code}; Path=/; Max-Age=${LEAD_COOKIE_MAX_AGE}; SameSite=Lax; Secure`,
      "Cache-Control": "no-store",
    },
  });
}

export const Route = createFileRoute("/j/$code")({
  server: {
    handlers: {
      GET: ({ request, params }) => open(request, params.code),
    },
  },
});

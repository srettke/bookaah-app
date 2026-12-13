import { createFileRoute } from "@tanstack/react-router";

import { LEAD_COOKIE, LEAD_COOKIE_MAX_AGE, readLeadCode } from "@/lib/sales";

/**
 * A personal video link from a sales text: bookaah.com/v/<code>. Like /j/<code>, it records the
 * tap and leaves the code on her phone for 30 days, then opens the video page.
 */
async function open(request: Request, raw: string) {
  const code = readLeadCode(raw);
  const watch = new URL("/watch", request.url).toString();
  if (!code) return Response.redirect(watch, 302);
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const now = new Date().toISOString();
    await supabaseAdmin
      .from("sales_leads")
      .update({ video_clicked_at: now })
      .eq("code", code)
      .is("video_clicked_at", null);
    await supabaseAdmin
      .from("sales_leads")
      .update({ clicked_at: now })
      .eq("code", code)
      .is("clicked_at", null);
  } catch (e) {
    console.error("Video link tap not recorded", e instanceof Error ? e.message : e);
  }
  return new Response(null, {
    status: 302,
    headers: {
      Location: watch,
      "Set-Cookie": `${LEAD_COOKIE}=${code}; Path=/; Max-Age=${LEAD_COOKIE_MAX_AGE}; SameSite=Lax; Secure`,
      "Cache-Control": "no-store",
    },
  });
}

export const Route = createFileRoute("/v/$code")({
  server: {
    handlers: {
      GET: ({ request, params }) => open(request, params.code),
    },
  },
});

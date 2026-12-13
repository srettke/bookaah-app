import { createFileRoute } from "@tanstack/react-router";

import { readReferralCode, REF_COOKIE, REF_COOKIE_MAX_AGE } from "@/lib/referrals";

/**
 * A customer's invite link, bookaah.com/r/<code>: leaves the code on the friend's phone for 30
 * days, so the account she makes is linked to whoever invited her, and opens the home page.
 */
function open(request: Request, raw: string) {
  const code = readReferralCode(raw);
  const home = new URL("/", request.url).toString();
  if (!code) return Response.redirect(home, 302);
  return new Response(null, {
    status: 302,
    headers: {
      Location: home,
      "Set-Cookie": `${REF_COOKIE}=${code}; Path=/; Max-Age=${REF_COOKIE_MAX_AGE}; SameSite=Lax; Secure`,
      "Cache-Control": "no-store",
    },
  });
}

export const Route = createFileRoute("/r/$code")({
  server: {
    handlers: {
      GET: ({ request, params }) => open(request, params.code),
    },
  },
});

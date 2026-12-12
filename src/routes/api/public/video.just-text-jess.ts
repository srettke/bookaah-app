import { createFileRoute } from "@tanstack/react-router";

import { siteVideoBytes, videoResponse } from "@/lib/site-video.server";

async function serve(request: Request) {
  const bytes = await siteVideoBytes(request.url);
  if (!bytes) return new Response("Video not found", { status: 404 });
  return videoResponse(bytes, request.headers.get("range"), request.method);
}

/**
 * The website's "Just text Jess" video. Cloudflare's static files don't answer byte ranges,
 * and iPhones won't play a video without them, so the file is served from here.
 */
export const Route = createFileRoute("/api/public/video/just-text-jess")({
  server: {
    handlers: {
      GET: ({ request }) => serve(request),
      HEAD: ({ request }) => serve(request),
    },
  },
});

import { readRange } from "@/lib/byte-range";
import { SITE_VIDEO_FILE } from "@/lib/site-video";

type Assets = { fetch: (req: Request) => Promise<Response> };

let cached: ArrayBuffer | null = null;

/**
 * The video's bytes, read once per Worker instance. On Cloudflare they come from the static
 * files binding (nitro keeps the Worker's env on globalThis.__env__); elsewhere (local dev)
 * from the site itself.
 */
export async function siteVideoBytes(requestUrl: string): Promise<ArrayBuffer | null> {
  if (cached) return cached;
  const url = new URL(SITE_VIDEO_FILE, requestUrl);
  const env = (globalThis as { __env__?: { ASSETS?: Assets } }).__env__;
  const res = env?.ASSETS ? await env.ASSETS.fetch(new Request(url)) : await fetch(url);
  if (!res.ok) return null;
  cached = await res.arrayBuffer();
  return cached;
}

/** The answer to one request for the video: 206 for a range, 200 for all of it, 416 if outside. */
export function videoResponse(bytes: ArrayBuffer, range: string | null, method: string): Response {
  const size = bytes.byteLength;
  const headers = new Headers({
    "content-type": "video/mp4",
    "accept-ranges": "bytes",
    "cache-control": "public, max-age=86400",
  });
  const r = readRange(range, size);
  if (r === "unsatisfiable") {
    headers.set("content-range", `bytes */${size}`);
    return new Response(null, { status: 416, headers });
  }
  const start = r?.start ?? 0;
  const end = r?.end ?? size - 1;
  headers.set("content-length", String(end - start + 1));
  if (r) headers.set("content-range", `bytes ${start}-${end}/${size}`);
  const body = method === "HEAD" ? null : bytes.slice(start, end + 1);
  return new Response(body, { status: r ? 206 : 200, headers });
}

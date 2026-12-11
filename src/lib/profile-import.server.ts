import {
  foundAnything,
  profileSite,
  readEscortsAndBabes,
  type ProfileReading,
} from "./profile-import";

const MAX_BYTES = 3_000_000;

/**
 * Fetches a profile page and reads what it can. Only links on sites Bookaah can read are fetched,
 * and a redirect must stay on that site, so this can't be pointed anywhere else.
 */
export async function readProfile(link: string): Promise<ProfileReading> {
  const site = profileSite(link);
  if (!site) return { status: "unsupported" };
  try {
    const res = await fetch(link.trim(), {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; Bookaah/1.0; +https://bookaah.com)",
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "en-AU,en;q=0.9",
      },
      redirect: "follow",
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok || profileSite(res.url || link) !== site) {
      console.error(`Profile read refused [${res.status}]`);
      return { status: "unreadable" };
    }
    if (!(res.headers.get("content-type") ?? "").includes("text/html")) {
      return { status: "unreadable" };
    }
    const body = await res.arrayBuffer();
    if (body.byteLength > MAX_BYTES) return { status: "unreadable" };
    const found = readEscortsAndBabes(new TextDecoder().decode(body));
    return foundAnything(found) ? { status: "found", found } : { status: "nothing" };
  } catch (error) {
    console.error("Profile read failed", error);
    return { status: "unreadable" };
  }
}

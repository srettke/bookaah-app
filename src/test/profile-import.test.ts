import { afterEach, describe, expect, it, vi } from "vitest";

import {
  itemForLabel,
  lengthMinutes,
  priceCents,
  profileSite,
  readEscortsAndBabes,
} from "@/lib/profile-import";
import { readProfile } from "@/lib/profile-import.server";

// Made up, laid out the way an Escorts and Babes profile page is.
const PAGE = `<html><body><div class="advertiser-profile__main-column">
<div id="display-about_me"> <div class="info-block info-block-container advertiser-profile-text">
<h3 class="info-block__heading"> About Me </h3> <div class="info-block__content">
<p class="lead-highlighted">Sweet, fun and all natural.</p><p>No natural sex</p><p>&#10024; Extras</p>
<p>CIM $100</p><p>BBBJ + $100</p><p>Anal $300</p><p>COB $50</p><p>VIDEO CALL 5 MINS - $55</p>
<p>30 minutes &mdash; $300</p><p>&bull; A $100 deposit is required to confirm your booking.</p>
<p>Greek &amp; DFK $200</p><p>I speak Spanish</p>
</div></div></div>
<div class="info-block info-block-container advertiser-profile-text" id="form-about_me"><p>CIMWS $999</p></div>
<div class="info-block "> <h3 class="info-block__heading"> Things I Prefer In Private </h3>
<div class="info-block__content"> <div class="advertiser-preferred-list"> <ul>
<li>BBBJ</li> <li>DFK</li> <li>Fire and ice &ndash; hot and cold BJ</li> <li>Rimming - On me</li>
<li>Sex toys</li> <li>Overnight stays</li> <li>DT</li> <li>GFE</li> <li>Latex / Leather Worshship</li>
<li>B &amp; D</li> </ul> </div> </div> </div>
<div class="info-block" id="display-rates"> <h3 class="info-block__heading"> Rates From </h3>
<div class="info-block__content"> <div class="advertiser-rates">
<div class="advertiser-rates__row"> <span class="time-block-header">&nbsp;</span> <span class="rate-incall-header">In-calls</span> <span class="rate-outcall-header">Outcalls</span> </div>
<div class="advertiser-rates__row"> <span class="time-block">15min</span> <span class="rate-incall">$200</span> </div>
<div class="advertiser-rates__row"> <span class="time-block">45min</span> <span class="rate-incall">$350</span> </div>
<div class="advertiser-rates__row"> <span class="time-block">1hr</span> <span class="rate-incall">$400</span> <span class="rate-outcall">$1,500</span> </div>
<div class="advertiser-rates__row"> <span class="time-block">1.5hrs</span> <span class="rate-incall">$1000</span> <span class="rate-outcall">$1100</span> </div>
</div></div></div></div></body></html>`;

const LINK = "https://www.escortsandbabes.com.au/Profile/QLD/Brisbane/Independent/Sample/";

describe("which profile links can be read", () => {
  it("reads Escorts and Babes profiles, and nothing else", () => {
    expect(profileSite(LINK)).toBe("escortsandbabes");
    expect(profileSite("http://escortsandbabes.com.au/Profile/QLD/x/")).toBe("escortsandbabes");
    for (const link of [
      "https://www.escortsandbabes.com.au/Directory/QLD/Brisbane/",
      "https://example.com/Profile/QLD/x/",
      "https://www.escortsandbabes.com.au.example.com/Profile/x/",
      "https://me:pw@www.escortsandbabes.com.au/Profile/x/",
      "https://www.escortsandbabes.com.au:8443/Profile/x/",
      "javascript:alert(1)",
      "not a link",
    ]) {
      expect(profileSite(link)).toBeNull();
    }
  });
});

describe("reading an Escorts and Babes profile", () => {
  it("ticks what Things I Prefer In Private lists, in the list's order", () => {
    expect(readEscortsAndBabes(PAGE).items).toEqual([
      "deep_french_kissing",
      "fire_and_ice",
      "rimming_receive",
      "toys",
      "bondage",
      "overnight",
    ]);
  });
  it("takes every length's prices from Rates From", () => {
    expect(readEscortsAndBabes(PAGE).prices).toEqual([
      { minutes: 15, incall_cents: 20000, outcall_cents: null },
      { minutes: 45, incall_cents: 35000, outcall_cents: null },
      { minutes: 60, incall_cents: 40000, outcall_cents: 150000 },
      { minutes: 90, incall_cents: 100000, outcall_cents: 110000 },
    ]);
  });
  it("takes extras written as an item and a price, and leaves out everything else", () => {
    expect(readEscortsAndBabes(PAGE).extras).toEqual([
      { key: "oral_without_protection", price_cents: 10000 },
      { key: "oral_to_completion", price_cents: 10000 },
      { key: "finish_on_body", price_cents: 5000 },
      { key: "greek", price_cents: 30000 },
    ]);
  });
  it("reads an extra on About Me's very first line", () => {
    const page = '<div id="display-about_me"><p>CIM $100</p></div><div id="form-about_me"></div>';
    expect(readEscortsAndBabes(page).extras).toEqual([
      { key: "oral_to_completion", price_cents: 10000 },
    ]);
  });
  it("finds nothing on a page that isn't a profile", () => {
    expect(readEscortsAndBabes("<html><body><p>Hello</p></body></html>")).toEqual({
      items: [],
      prices: [],
      extras: [],
    });
  });
  it("reads the site's labels, lengths and prices", () => {
    expect(itemForLabel("GS – On you")).toBe("gs_on_you");
    expect(itemForLabel("Strap on - on you")).toBe("strap_on");
    expect(itemForLabel("Slave / Sub play")).toBe("submission");
    expect(itemForLabel("Needle Play")).toBeNull();
    expect(lengthMinutes("1hr")).toBe(60);
    expect(lengthMinutes("1.5hrs")).toBe(90);
    expect(lengthMinutes("30min")).toBe(30);
    expect(lengthMinutes("POA")).toBeNull();
    expect(priceCents("$1,300")).toBe(130000);
    expect(priceCents("$12.50")).toBe(1250);
    expect(priceCents("$100 or $200")).toBeNull();
  });
});

describe("fetching a profile", () => {
  afterEach(() => vi.unstubAllGlobals());
  const page = (body: string, init: { status?: number; url?: string; type?: string } = {}) =>
    Object.defineProperty(
      new Response(body, {
        status: init.status ?? 200,
        headers: { "content-type": init.type ?? "text/html; charset=utf-8" },
      }),
      "url",
      { value: init.url ?? LINK },
    );

  it("never fetches a link it can't read", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    expect(await readProfile("https://example.com/Profile/x/")).toEqual({ status: "unsupported" });
    expect(fetch).not.toHaveBeenCalled();
  });
  it("reads the page when it's there", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => page(PAGE)),
    );
    const r = await readProfile(LINK);
    expect(r.status).toBe("found");
  });
  it("gives up when the site refuses, sends elsewhere or has nothing", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => page("blocked", { status: 403 })),
    );
    expect(await readProfile(LINK)).toEqual({ status: "unreadable" });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => page(PAGE, { url: "https://example.com/" })),
    );
    expect(await readProfile(LINK)).toEqual({ status: "unreadable" });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => page("{}", { type: "application/json" })),
    );
    expect(await readProfile(LINK)).toEqual({ status: "unreadable" });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => page("<p>Hello</p>")),
    );
    expect(await readProfile(LINK)).toEqual({ status: "nothing" });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("timed out");
      }),
    );
    expect(await readProfile(LINK)).toEqual({ status: "unreadable" });
  });
});

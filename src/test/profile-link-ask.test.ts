import { describe, expect, it } from "vitest";

import { creditsFor } from "@/lib/credits";
import { asksForPhotos, linkAskText, photosAskedText } from "@/lib/profile-link-ask";

describe("asking her for her profile link", () => {
  it("spots a client asking for photos or more info", () => {
    for (const t of [
      "can u send pics",
      "Any photos?",
      "got a selfie?",
      "Do you have a website or your profile?",
      "more info pls",
      "What do you look like",
      "send me a link",
    ])
      expect(asksForPhotos(t), t).toBe(true);
    for (const t of ["Are you free at 3pm?", "How much for an hour", "Picking up tomorrow?"])
      expect(asksForPhotos(t), t).toBe(false);
  });

  it("is one text from her assistant", () => {
    expect(linkAskText("Amber nights", "Jess")).toBe(
      "Hi Amber, Jess here x Can you add your profile link in Bookaah (Settings > Profile link)? Then I can send it to clients who ask for more info or photos.",
    );
    expect(creditsFor(linkAskText("Amber nights", "Jess"))).toBe(1);
    expect(creditsFor(photosAskedText("Amber", "Jess"))).toBeLessThanOrEqual(2);
  });
});

describe("reading a link she texts", () => {
  it("takes a full link or a bare one with a path, and nothing else", async () => {
    const { readProfileLink } = await import("@/lib/profile-link-ask");
    expect(readProfileLink("here it is https://escortsandbabes.com.au/amber-nights.")).toBe(
      "https://escortsandbabes.com.au/amber-nights",
    );
    expect(readProfileLink("escortsandbabes.com.au/profile/123 thanks")).toBe(
      "https://escortsandbabes.com.au/profile/123",
    );
    expect(readProfileLink("Escort and babes Amber nights")).toBeNull();
    expect(readProfileLink("move my 12pm to 3pm")).toBeNull();
  });
});

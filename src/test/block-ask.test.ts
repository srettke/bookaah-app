import { describe, expect, it } from "vitest";

import { blockAskText, blockedText, readBlockReply } from "@/lib/block-ask";
import { creditsFor } from "@/lib/credits";

describe("offering to block explicit clients", () => {
  it("asks her in one text, naming the number's last digits", () => {
    const ask = blockAskText({
      workingName: "Amber nights",
      assistantName: "Jess",
      phone: "+61412345089",
    });
    expect(ask).toBe(
      "Hi Amber, Jess here x I'm always learning, and it looks like 0412 345 089 is bothering you. Should I block them and give them a red rating? Reply BLOCK 089",
    );
    expect(creditsFor(ask)).toBe(1);
    expect(blockedText("+61412345089")).toMatch(/^Done, 0412 345 089 is blocked and rated red/);
  });

  it("reads her reply", () => {
    expect(readBlockReply("BLOCK 089")).toEqual({ digits: "089", word: "block" });
    expect(readBlockReply("Block")).toEqual({ digits: null, word: "block" });
    expect(readBlockReply("yes please")).toEqual({ digits: null, word: "yes" });
    expect(readBlockReply("yes 1234")).toBeNull();
    expect(readBlockReply("block out Saturday afternoon")).toBeNull();
  });
});

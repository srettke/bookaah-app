import { describe, expect, it } from "vitest";

import {
  isChange,
  learnedExamples,
  MAX_LEARNED,
  pickForReview,
  readStyleNote,
  styleNotePrompt,
  unsigned,
  type FeedbackRow,
  type ReviewMessage,
} from "@/lib/reply-review";

const NOW = new Date("2026-12-20T12:00:00Z");
const hoursAgo = (h: number) => new Date(NOW.getTime() - h * 3_600_000).toISOString();
let n = 0;
function msg(patch: Partial<ReviewMessage>): ReviewMessage {
  n += 1;
  return {
    id: `m${n}`,
    client_id: "c1",
    direction: "out",
    sender: "ai",
    from_grok: true,
    body: "Ya until 6pm",
    booking_id: null,
    created_at: hoursAgo(20),
    ...patch,
  };
}
const ask = (client: string, h: number) =>
  msg({
    client_id: client,
    direction: "in",
    sender: "client",
    from_grok: false,
    body: "Working today?",
    created_at: hoursAgo(h),
  });

describe("picking replies to check", () => {
  it("puts replies she jumped in on first, then hand-overs, then quiet ones", () => {
    const quiet = msg({ client_id: "c1", created_at: hoursAgo(20) });
    const jumped = msg({ client_id: "c2", created_at: hoursAgo(30) });
    const handOver = msg({
      client_id: "c3",
      body: "I’ll get back to you shortly.",
      created_at: hoursAgo(40),
    });
    const picked = pickForReview(
      [
        ask("c1", 21),
        quiet,
        ask("c2", 31),
        jumped,
        msg({
          client_id: "c2",
          sender: "user",
          from_grok: false,
          body: "Hey hun",
          created_at: hoursAgo(29),
        }),
        ask("c3", 41),
        handOver,
      ],
      new Set(),
      NOW,
    );
    expect(picked.map((p) => p.why)).toEqual(["jumped_in", "hand_over", "quiet"]);
    expect(picked[0]?.clientText).toBe("Working today?");
  });

  it("leaves out set texts, checked replies, old ones and ones the client answered", () => {
    const setText = msg({ client_id: "c1", from_grok: false });
    const checked = msg({ client_id: "c2" });
    const old = msg({ client_id: "c3", created_at: hoursAgo(24 * 8) });
    const answered = msg({ client_id: "c4", created_at: hoursAgo(20) });
    const picked = pickForReview(
      [
        ask("c1", 21),
        setText,
        ask("c2", 21),
        checked,
        ask("c3", 24 * 8 + 1),
        old,
        ask("c4", 21),
        answered,
        ask("c4", 19),
      ],
      new Set([checked.id]),
      NOW,
    );
    expect(picked).toEqual([]);
  });

  it("waits 12 hours before a reply counts as quiet", () => {
    const recent = msg({ created_at: hoursAgo(2) });
    expect(pickForReview([ask("c1", 3), recent], new Set(), NOW)).toEqual([]);
  });

  it("takes one per client, three at most, and only one that booked", () => {
    const list: ReviewMessage[] = [];
    for (const c of ["a", "b", "c", "d"])
      list.push(ask(c, 30), msg({ client_id: c, booking_id: `b-${c}` }));
    list.push(ask("a", 25), msg({ client_id: "a", created_at: hoursAgo(20) }));
    const picked = pickForReview(list, new Set(), NOW);
    expect(picked.filter((p) => p.why === "booked")).toHaveLength(1);
    expect(new Set(picked.map((p) => p.clientId)).size).toBe(picked.length);
    expect(picked.length).toBeLessThanOrEqual(3);
  });
});

describe("her feedback as examples", () => {
  const row = (i: number, verdict: string): FeedbackRow => ({
    client_text: `q${i}`,
    ai_text: `ai${i}`,
    her_text: `her${i}`,
    verdict,
    created_at: new Date(2026, 11, 1, i).toISOString(),
  });

  it("uses her words for corrections and the reply for approvals, newest first, capped", () => {
    const rows = Array.from({ length: 12 }, (_, i) => row(i, i % 2 ? "edited" : "good"));
    const ex = learnedExamples(rows);
    expect(ex).toHaveLength(MAX_LEARNED);
    expect(ex[0]).toEqual({ client: "q11", reply: "her11" });
    expect(ex[1]).toEqual({ client: "q10", reply: "ai10" });
  });

  it("takes her signature off before she edits", () => {
    expect(unsigned("Ya until 6 Amber", "Amber", true)).toBe("Ya until 6");
    expect(unsigned("Ya until 6 Amber", "Amber", false)).toBe("Ya until 6 Amber");
  });

  it("only counts a real change as a correction", () => {
    expect(isChange("Ya until 6", "  Ya   until 6 ")).toBe(false);
    expect(isChange("Ya until 6", "Yes till 6 x")).toBe(true);
  });

  it("asks Grok for style only and tidies its note", () => {
    const prompt = styleNotePrompt([row(1, "edited")], "Short texts.", "Amber");
    expect(prompt).toContain("Amber would say: her1");
    expect(prompt).toContain("never include prices");
    expect(prompt).toContain("Short texts.");
    expect(readStyleNote({ note: "  Keeps it short.\n Ends with x. " })).toBe(
      "Keeps it short. Ends with x.",
    );
    expect(readStyleNote({})).toBeNull();
  });
});

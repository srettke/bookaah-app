import { describe, expect, it } from "vitest";

import { GUARANTEE_LINE } from "@/components/site/GuaranteeSeal";
import {
  inlineParts,
  LEGAL_ABN,
  LEGAL_DOCS,
  LEGAL_EMAIL,
  legalDoc,
  legalTexts,
  numberedClauses,
  typographic,
} from "@/lib/legal";

const LINK_MARK = /\[([^\]]+)\]\(([^)\s]+)\)/g;

/** The ATO's ABN check: take 1 from the first digit, weight the digits, and the sum divides by 89. */
function abnValid(abn: string): boolean {
  const digits = abn.replace(/\s/g, "").split("").map(Number);
  if (digits.length !== 11 || digits.some(Number.isNaN)) return false;
  digits[0] = (digits[0] ?? 0) - 1;
  const weights = [10, 1, 3, 5, 7, 9, 11, 13, 15, 17, 19];
  return digits.reduce((sum, d, i) => sum + d * (weights[i] ?? 0), 0) % 89 === 0;
}

describe("the policies", () => {
  it("has the three pages, each with its own path and title", () => {
    expect(LEGAL_DOCS.map((d) => d.path)).toEqual(["/terms", "/privacy", "/guarantee-terms"]);
    expect(new Set(LEGAL_DOCS.map((d) => d.title)).size).toBe(3);
    for (const doc of LEGAL_DOCS) expect(doc.sections.length).toBeGreaterThan(0);
  });

  it("has no blanks left to fill in", () => {
    for (const doc of LEGAL_DOCS) {
      for (const text of legalTexts(doc)) {
        // With the links taken out, no square brackets should be left: [ABN], [[email]] and so on.
        expect(text.replace(LINK_MARK, "$1"), text).not.toMatch(/[[\]]/);
      }
    }
  });

  it("names the company with a valid ABN and the contact email", () => {
    expect(abnValid(LEGAL_ABN)).toBe(true);
    expect(abnValid("83 651 397 797")).toBe(false);
    for (const doc of LEGAL_DOCS) {
      const all = legalTexts(doc)
        .join("\n")
        .replace(/\u00A0/g, " ");
      expect(all).toContain("Swimthru Nominees Pty Ltd (ABN 83 651 397 796) trading as Bookaah");
      expect(all).toContain(`[${LEGAL_EMAIL}](mailto:${LEGAL_EMAIL})`);
    }
  });

  it("only links to the policies, its own sections, the contact email or https pages", () => {
    const pages = new Set(LEGAL_DOCS.map((d) => d.path));
    for (const doc of LEGAL_DOCS) {
      for (const text of legalTexts(doc)) {
        for (const [, label, href = ""] of text.matchAll(LINK_MARK)) {
          const section = /^#section-(\d+)$/.exec(href);
          if (section) {
            const n = Number(section[1]);
            expect(n, href).toBeGreaterThanOrEqual(1);
            expect(n, href).toBeLessThanOrEqual(doc.sections.length);
            expect(label).toBe(`section ${n}`);
          } else if (href.startsWith("mailto:")) {
            expect(href).toBe(`mailto:${LEGAL_EMAIL}`);
          } else if (!href.startsWith("https://")) {
            expect(pages.has(href as never), href).toBe(true);
          }
        }
      }
    }
  });

  it("links every mention of a section number to that section", () => {
    for (const doc of LEGAL_DOCS) {
      for (const text of legalTexts(doc)) {
        expect(text.replace(LINK_MARK, ""), text).not.toMatch(/\bsection \d/);
      }
    }
  });

  it("keeps the sections that the text refers to by number in place", () => {
    const privacy = legalDoc("/privacy").sections;
    expect(privacy[5]?.heading).toBe("The traffic-light network");
    expect(privacy[10]?.heading).toBe("Access, correction and client reviews");
    expect(legalDoc("/guarantee-terms").sections[2]?.heading).toBe("Conditions you must meet");
  });

  it("states the guarantee in the same words as the website", () => {
    expect(legalDoc("/guarantee-terms").sections[0]?.clauses[0]).toBe(`**${GUARANTEE_LINE}**`);
  });
});

describe("text marks", () => {
  it("splits out bold words and links, with curly quotes", () => {
    expect(
      inlineParts('See our [Privacy Policy](/privacy), the "Service". **Don\'t** wait.'),
    ).toEqual([
      { text: "See our " },
      { text: "Privacy Policy", href: "/privacy" },
      { text: ", the “Service”. " },
      { text: "Don’t", bold: true },
      { text: " wait." },
    ]);
    expect(typographic("it's")).toBe("it’s");
  });

  it("numbers clauses but not the lists under them", () => {
    const numbered = numberedClauses(
      { heading: "x", clauses: ["a", { bullets: ["b", "c"] }, "d"] },
      4,
    );
    expect(numbered).toEqual([
      { kind: "clause", number: "4.1", text: "a" },
      { kind: "bullets", items: ["b", "c"] },
      { kind: "clause", number: "4.2", text: "d" },
    ]);
  });
});

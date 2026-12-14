import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { LegalArticle } from "@/components/site/LegalPage";
import { legalDoc } from "@/lib/legal";

describe("a policy page", () => {
  it("shows the title, the company, the date and numbered sections", () => {
    render(<LegalArticle doc={legalDoc("/privacy")} />);

    expect(screen.getByRole("heading", { level: 1, name: "Privacy Policy" })).toBeInTheDocument();
    expect(
      screen.getAllByText(/^Swimthru Nominees Pty Ltd \(ABN 83 651 397 796\)/)[0],
    ).toBeInTheDocument();
    expect(screen.getByText("Last updated: 14 December 2026")).toBeInTheDocument();
    const network = screen.getByRole("region", { name: "6. The traffic-light network" });
    expect(network).toHaveAttribute("id", "section-6");
    expect(within(network).getByText("6.1")).toBeInTheDocument();
  });

  it("links the email, other policies and sections it mentions", () => {
    render(<LegalArticle doc={legalDoc("/privacy")} />);

    const emails = screen.getAllByRole("link", { name: "info@bookaah.com" });
    for (const a of emails) expect(a).toHaveAttribute("href", "mailto:info@bookaah.com");
    expect(screen.getAllByRole("link", { name: "section 6" })[0]).toHaveAttribute(
      "href",
      "#section-6",
    );
    expect(screen.getByRole("link", { name: "oaic.gov.au" })).toHaveAttribute(
      "href",
      "https://www.oaic.gov.au",
    );
    const policies = within(screen.getByRole("navigation", { name: "Policies" }));
    expect(policies.getByRole("link", { name: "Privacy" })).toHaveAttribute("aria-current", "page");
    expect(policies.getByRole("link", { name: "Terms" })).toHaveAttribute("href", "/terms");
  });

  it("shows the guarantee in bold, with lists under their clauses", () => {
    render(<LegalArticle doc={legalDoc("/guarantee-terms")} />);

    expect(
      screen.getByText(
        "If Bookaah doesn’t make you $1,000 in your first week, we’ll give you $1,000.",
      ),
    ).toHaveProperty("tagName", "STRONG");
    const conditions = screen.getByRole("region", { name: "3. Conditions you must meet" });
    expect(within(conditions).getAllByRole("listitem")).toHaveLength(5);
  });
});

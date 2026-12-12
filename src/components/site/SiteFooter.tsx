import { Link } from "@tanstack/react-router";

import bookaahLogo from "@/assets/bookaah-logo.png";
import { LEGAL_DOCS, LEGAL_EMAIL } from "@/lib/legal";

const linkStyle = { color: "var(--bk-plum)", padding: "10px 0" } as const;

/** linkBase "/" sends the FAQ link back to the home page, for use on other pages. */
export function SiteFooter({ linkBase = "" }: { linkBase?: string } = {}) {
  return (
    <footer style={{ padding: "40px 24px", borderTop: "1px solid var(--bk-hairline)" }}>
      <div
        style={{
          maxWidth: "1160px",
          margin: "0 auto",
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "20px",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
          <img
            src={bookaahLogo}
            alt="Bookaah"
            style={{
              height: "34px",
              width: "150px",
              objectFit: "contain",
              objectPosition: "left center",
            }}
          />
          <span style={{ fontSize: "14px", color: "var(--bk-muted)" }}>
            The AI booking agent for service professionals.
          </span>
        </div>
        <nav
          aria-label="Footer"
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "8px 22px",
            fontSize: "15px",
            fontWeight: "700",
          }}
        >
          {LEGAL_DOCS.map((doc) => (
            <Link key={doc.path} to={doc.path} style={linkStyle}>
              {doc.linkLabel}
            </Link>
          ))}
          <a href={`mailto:${LEGAL_EMAIL}`} style={linkStyle}>
            Contact
          </a>
          <a href={`${linkBase}#faq`} style={linkStyle}>
            FAQ
          </a>
        </nav>
        <span style={{ fontSize: "14px", color: "var(--bk-muted)" }}>© 2026 Bookaah</span>
      </div>
    </footer>
  );
}

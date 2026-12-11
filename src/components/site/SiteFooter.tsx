import bookaahLogo from "@/assets/bookaah-logo.png";

export function SiteFooter() {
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
          <a href="#" style={{ color: "var(--bk-plum)", padding: "10px 0" }}>
            Privacy
          </a>
          <a href="#" style={{ color: "var(--bk-plum)", padding: "10px 0" }}>
            Terms
          </a>
          <a href="#" style={{ color: "var(--bk-plum)", padding: "10px 0" }}>
            Contact
          </a>
          <a href="#faq" style={{ color: "var(--bk-plum)", padding: "10px 0" }}>
            FAQ
          </a>
        </nav>
        <span style={{ fontSize: "14px", color: "var(--bk-muted)" }}>© 2026 Bookaah</span>
      </div>
    </footer>
  );
}

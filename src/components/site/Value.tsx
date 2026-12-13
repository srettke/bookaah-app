import { count, dollars, PACKS, PER_MESSAGE } from "@/lib/payments";

export function Value() {
  return (
    <section
      id="value"
      style={{ padding: "72px 24px", background: "var(--bk-ink)", color: "var(--bk-white)" }}
    >
      <div
        style={{
          maxWidth: "1160px",
          margin: "0 auto",
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: "48px",
        }}
      >
        <div
          style={{
            flex: "1 1 460px",
            minWidth: "0",
            display: "flex",
            flexDirection: "column",
            gap: "20px",
          }}
        >
          <span style={{ fontSize: "16px", fontWeight: "800", color: "var(--bk-pink-bright)" }}>
            No splits. No percentages.
          </span>
          <h2
            style={{
              margin: "0",
              fontSize: "clamp(34px, 4.4vw, 56px)",
              lineHeight: "1.06",
              fontWeight: "900",
              letterSpacing: "-0.01em",
            }}
          >
            It doesn't cost you money. It makes you money.
          </h2>
          <p
            style={{ margin: "0", fontSize: "19px", lineHeight: "1.55", color: "var(--bk-on-ink)" }}
          >
            From just {PER_MESSAGE} a message, and they never expire. One booking taken while you're
            asleep or busy pays for a {dollars(PACKS[1]!.cents)} pack of {count(PACKS[1]!.credits)}.
            Every booking after that is yours, in full.
          </p>
          <p style={{ margin: "8px 0 0", fontSize: "24px", lineHeight: "1.35", fontWeight: "800" }}>
            {"Time is the one thing you can't buy. "}
            <span style={{ color: "var(--bk-pink-bright)" }}>Bookaah gives it back.</span>
          </p>
        </div>
        <div
          style={{
            flex: "1 1 420px",
            minWidth: "0",
            display: "flex",
            flexDirection: "column",
            gap: "16px",
          }}
        >
          <div
            style={{
              padding: "24px 26px",
              borderRadius: "22px",
              background: "rgba(255,255,255,0.06)",
              border: "1px solid rgba(255,255,255,0.16)",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
            }}
          >
            <h3
              style={{
                margin: "0",
                fontSize: "19px",
                fontWeight: "800",
                color: "var(--bk-on-ink)",
              }}
            >
              A booker or receptionist
            </h3>
            <ul
              style={{
                listStyle: "none",
                margin: "0",
                padding: "0",
                display: "flex",
                flexDirection: "column",
                gap: "8px",
                fontSize: "17px",
                color: "var(--bk-on-ink)",
              }}
            >
              <li style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  aria-hidden="true"
                  style={{ stroke: "var(--bk-rose)" }}
                >
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
                Takes a cut of every booking
              </li>
              <li style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  aria-hidden="true"
                  style={{ stroke: "var(--bk-rose)" }}
                >
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
                Works their hours, not yours
              </li>
              <li style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  aria-hidden="true"
                  style={{ stroke: "var(--bk-rose)" }}
                >
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
                Another person in your business
              </li>
            </ul>
          </div>
          <div
            style={{
              padding: "24px 26px",
              borderRadius: "22px",
              background: "var(--bk-white)",
              color: "var(--bk-ink)",
              border: "3px solid var(--bk-pink-bright)",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
            }}
          >
            <h3
              style={{ margin: "0", fontSize: "19px", fontWeight: "900", color: "var(--bk-pink)" }}
            >
              Bookaah
            </h3>
            <ul
              style={{
                listStyle: "none",
                margin: "0",
                padding: "0",
                display: "flex",
                flexDirection: "column",
                gap: "8px",
                fontSize: "17px",
                fontWeight: "700",
              }}
            >
              <li style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  style={{ stroke: "var(--bk-green)" }}
                >
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
                From {PER_MESSAGE} a message, 0% of your bookings
              </li>
              <li style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  style={{ stroke: "var(--bk-green)" }}
                >
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
                Works 24/7, never calls in sick
              </li>
              <li style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  style={{ stroke: "var(--bk-green)" }}
                >
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
                Just you and the phone you already have
              </li>
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

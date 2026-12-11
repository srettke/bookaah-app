export function TrafficLights() {
  return (
    <section style={{ padding: "72px 24px" }}>
      <div
        style={{
          maxWidth: "1160px",
          margin: "0 auto",
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: "56px",
        }}
      >
        <div
          style={{
            flex: "1 1 460px",
            minWidth: "0",
            display: "flex",
            flexDirection: "column",
            gap: "18px",
          }}
        >
          <span style={{ fontSize: "16px", fontWeight: "800", color: "var(--bk-pink)" }}>
            Shared traffic lights
          </span>
          <h2
            style={{
              margin: "0",
              fontSize: "clamp(32px, 4.2vw, 52px)",
              lineHeight: "1.08",
              fontWeight: "900",
              letterSpacing: "-0.01em",
              color: "var(--bk-plum)",
            }}
          >
            Know who's genuine before you reply.
          </h2>
          <p style={{ margin: "0", fontSize: "19px", lineHeight: "1.55", color: "var(--bk-text)" }}>
            Every number gets a colour from real booking history, shared live between every Bookaah
            user, so you see who's reliable in real time. Genuine clients come first. Time-wasters
            get filtered out.
          </p>
          <p
            style={{
              margin: "0",
              fontSize: "16px",
              lineHeight: "1.5",
              fontWeight: "700",
              color: "var(--bk-muted)",
            }}
          >
            Colours only. No names, no comments, nothing personal shared.
          </p>
        </div>
        <div
          style={{
            flex: "1 1 420px",
            minWidth: "0",
            padding: "10px 22px",
            borderRadius: "24px",
            border: "1px solid var(--bk-border)",
            boxShadow: "0 20px 50px rgba(42,8,56,0.08)",
            display: "flex",
            flexDirection: "column",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "14px",
              padding: "16px 0",
              borderBottom: "1px solid var(--bk-hairline)",
            }}
          >
            <span
              aria-hidden="true"
              style={{
                flex: "none",
                width: "40px",
                height: "40px",
                borderRadius: "20px",
                background: "var(--bk-green)",
                color: "var(--bk-white)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
            </span>
            <span style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
              <span style={{ fontSize: "18px", fontWeight: "900", color: "var(--bk-green-deep)" }}>
                Green
              </span>
              <span style={{ fontSize: "16px", color: "var(--bk-text)" }}>
                Turns up. Book away.
              </span>
            </span>
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "14px",
              padding: "16px 0",
              borderBottom: "1px solid var(--bk-hairline)",
            }}
          >
            <span
              aria-hidden="true"
              style={{
                flex: "none",
                width: "40px",
                height: "40px",
                borderRadius: "20px",
                background: "var(--bk-orange)",
                color: "var(--bk-white)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "22px",
                fontWeight: "900",
              }}
            >
              –
            </span>
            <span style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
              <span style={{ fontSize: "18px", fontWeight: "900", color: "var(--bk-orange-deep)" }}>
                Orange
              </span>
              <span style={{ fontSize: "16px", color: "var(--bk-text)" }}>
                Hit and miss. Your call.
              </span>
            </span>
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "14px",
              padding: "16px 0",
              borderBottom: "1px solid var(--bk-hairline)",
            }}
          >
            <span
              aria-hidden="true"
              style={{
                flex: "none",
                width: "40px",
                height: "40px",
                borderRadius: "20px",
                background: "var(--bk-red)",
                color: "var(--bk-white)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "20px",
                fontWeight: "900",
              }}
            >
              !
            </span>
            <span style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
              <span style={{ fontSize: "18px", fontWeight: "900", color: "var(--bk-red-deep)" }}>
                Red
              </span>
              <span style={{ fontSize: "16px", color: "var(--bk-text)" }}>
                Never booked without your OK.
              </span>
              <span
                style={{
                  alignSelf: "flex-start",
                  marginTop: "6px",
                  padding: "5px 10px",
                  borderRadius: "999px",
                  background: "var(--bk-red-soft)",
                  border: "1px solid var(--bk-red-border)",
                  color: "var(--bk-red-deep)",
                  fontSize: "13px",
                  fontWeight: "800",
                }}
              >
                Deposit requested first
              </span>
            </span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "14px", padding: "16px 0" }}>
            <span
              aria-hidden="true"
              style={{
                flex: "none",
                width: "40px",
                height: "40px",
                borderRadius: "20px",
                background: "var(--bk-grey)",
                color: "var(--bk-white)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "20px",
                fontWeight: "900",
              }}
            >
              ?
            </span>
            <span style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
              <span style={{ fontSize: "18px", fontWeight: "900", color: "var(--bk-muted)" }}>
                Grey
              </span>
              <span style={{ fontSize: "16px", color: "var(--bk-text)" }}>
                New number. Not enough history yet.
              </span>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

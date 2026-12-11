import bookaahMark from "@/assets/bookaah-mark.png";

export function WorkNumber() {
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
          aria-label="Before: a personal phone and a work phone. After: one phone with Bookaah."
          role="img"
          style={{
            flex: "1 1 420px",
            minWidth: "0",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "center",
            gap: "20px",
          }}
        >
          <div
            style={{
              padding: "24px",
              borderRadius: "24px",
              background: "var(--bk-grey-soft)",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "14px",
            }}
          >
            <span style={{ fontSize: "14px", fontWeight: "800", color: "var(--bk-muted)" }}>
              BEFORE
            </span>
            <div style={{ display: "flex", gap: "12px" }}>
              <span
                style={{
                  width: "64px",
                  height: "120px",
                  boxSizing: "border-box",
                  border: "4px solid var(--bk-muted-soft)",
                  borderRadius: "16px",
                }}
              />
              <span
                style={{
                  width: "64px",
                  height: "120px",
                  boxSizing: "border-box",
                  border: "4px solid var(--bk-muted-soft)",
                  borderRadius: "16px",
                  position: "relative",
                }}
              >
                <span
                  style={{
                    position: "absolute",
                    left: "10px",
                    right: "10px",
                    top: "50px",
                    height: "4px",
                    background: "var(--bk-red)",
                    transform: "rotate(-35deg)",
                  }}
                />
              </span>
            </div>
            <span
              style={{
                fontSize: "14px",
                fontWeight: "700",
                color: "var(--bk-text)",
                textAlign: "center",
              }}
            >
              2 phones, 2 chargers,
              <br />2 SIM cards
            </span>
          </div>
          <svg
            width="36"
            height="36"
            viewBox="0 0 24 24"
            fill="none"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            style={{ stroke: "var(--bk-pink)" }}
          >
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
          <div
            style={{
              padding: "24px",
              borderRadius: "24px",
              background: "var(--bk-pink-soft)",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "14px",
            }}
          >
            <span style={{ fontSize: "14px", fontWeight: "800", color: "var(--bk-pink-deep)" }}>
              AFTER
            </span>
            <span
              style={{
                width: "76px",
                height: "140px",
                boxSizing: "border-box",
                border: "4px solid var(--bk-pink)",
                borderRadius: "18px",
                background: "var(--bk-white)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <img
                src={bookaahMark}
                alt=""
                style={{ width: "50px", height: "40px", objectFit: "contain" }}
              />
            </span>
            <span
              style={{
                fontSize: "14px",
                fontWeight: "700",
                color: "var(--bk-text)",
                textAlign: "center",
              }}
            >
              1 phone. Work lives
              <br />
              in Bookaah.
            </span>
          </div>
        </div>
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
            One phone. One number. One app.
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
            No second phone. No SIM. No hassle.
          </h2>
          <p style={{ margin: "0", fontSize: "19px", lineHeight: "1.55", color: "var(--bk-text)" }}>
            Get a dedicated Australian mobile number for work. It's virtual, so it lives in the
            Bookaah app on the phone you already carry.
          </p>
          <ul
            style={{
              listStyle: "none",
              margin: "0",
              padding: "0",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
              fontSize: "17px",
              lineHeight: "1.45",
            }}
          >
            <li style={{ display: "flex", gap: "12px" }}>
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                style={{ stroke: "var(--bk-pink)", flex: "none", marginTop: "1px" }}
              >
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
              <span>
                Clients only ever see your Bookaah number. Your personal number stays private.
              </span>
            </li>
            <li style={{ display: "flex", gap: "12px" }}>
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                style={{ stroke: "var(--bk-pink)", flex: "none", marginTop: "1px" }}
              >
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
              <span>
                Texts, bookings, calendar and clients in one app, installed straight from your
                browser.
              </span>
            </li>
            <li style={{ display: "flex", gap: "12px" }}>
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                style={{ stroke: "var(--bk-pink)", flex: "none", marginTop: "1px" }}
              >
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
              <span>
                Your whole client database, kept for you: every number with its history and notes,
                and a block button when you need it.
              </span>
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}

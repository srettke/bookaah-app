export function AlwaysOn() {
  return (
    <section style={{ padding: "64px 24px", background: "var(--bk-tint)" }}>
      <div
        style={{
          maxWidth: "1160px",
          margin: "0 auto",
          display: "flex",
          flexDirection: "column",
          gap: "32px",
        }}
      >
        <div
          style={{
            textAlign: "center",
            display: "flex",
            flexDirection: "column",
            gap: "12px",
            alignItems: "center",
          }}
        >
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
            Never sleeps. Works for you 24/7.
          </h2>
          <p
            style={{
              margin: "0",
              maxWidth: "620px",
              fontSize: "19px",
              lineHeight: "1.5",
              color: "var(--bk-text)",
            }}
          >
            You can't text back when you're in a booking, asleep or switched off. Bookaah can, and
            every enquiry gets a reply.
          </p>
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
            gap: "20px",
          }}
        >
          <div
            style={{
              padding: "28px",
              borderRadius: "24px",
              background: "var(--bk-white)",
              border: "1px solid var(--bk-card-border)",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
            }}
          >
            <span
              aria-hidden="true"
              style={{
                width: "52px",
                height: "52px",
                borderRadius: "16px",
                background: "var(--bk-pink)",
                color: "var(--bk-white)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <svg
                width="26"
                height="26"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2" />
              </svg>
            </span>
            <h3
              style={{ margin: "0", fontSize: "22px", fontWeight: "900", color: "var(--bk-plum)" }}
            >
              In a booking
            </h3>
            <p
              style={{ margin: "0", fontSize: "17px", lineHeight: "1.5", color: "var(--bk-text)" }}
            >
              Bookaah replies, quotes your prices and books the next one. You don't touch your
              phone.
            </p>
          </div>
          <div
            style={{
              padding: "28px",
              borderRadius: "24px",
              background: "var(--bk-white)",
              border: "1px solid var(--bk-card-border)",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
            }}
          >
            <span
              aria-hidden="true"
              style={{
                width: "52px",
                height: "52px",
                borderRadius: "16px",
                background: "var(--bk-plum)",
                color: "var(--bk-white)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <svg
                width="26"
                height="26"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />
              </svg>
            </span>
            <h3
              style={{ margin: "0", fontSize: "22px", fontWeight: "900", color: "var(--bk-plum)" }}
            >
              Asleep
            </h3>
            <p
              style={{ margin: "0", fontSize: "17px", lineHeight: "1.5", color: "var(--bk-text)" }}
            >
              Tomorrow fills up overnight. Wake up to bookings, not 40 unread texts.
            </p>
          </div>
          <div
            style={{
              padding: "28px",
              borderRadius: "24px",
              background: "var(--bk-white)",
              border: "1px solid var(--bk-card-border)",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
            }}
          >
            <span
              aria-hidden="true"
              style={{
                width: "52px",
                height: "52px",
                borderRadius: "16px",
                background: "var(--bk-pink-deep)",
                color: "var(--bk-white)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <svg
                width="26"
                height="26"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M4 8h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 9h1.5a2.5 2.5 0 0 1 0 5H17M8 2v3M12 2v3" />
              </svg>
            </span>
            <h3
              style={{ margin: "0", fontSize: "22px", fontWeight: "900", color: "var(--bk-plum)" }}
            >
              On your day off
            </h3>
            <p
              style={{ margin: "0", fontSize: "17px", lineHeight: "1.5", color: "var(--bk-text)" }}
            >
              It tells clients when you're back and books them in for then. Your day off stays off.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

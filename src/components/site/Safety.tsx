export function Safety() {
  return (
    <section
      id="safety"
      style={{ padding: "72px 24px", background: "var(--bk-plum)", color: "var(--bk-white)" }}
    >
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
            }}
          >
            Safety first. Always.
          </h2>
          <p
            style={{
              margin: "0",
              maxWidth: "620px",
              fontSize: "19px",
              lineHeight: "1.5",
              color: "var(--bk-on-plum)",
            }}
          >
            Add an emergency contact once. Bookaah has your back on every outcall.
          </p>
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
            gap: "20px",
          }}
        >
          <div
            style={{
              padding: "28px",
              borderRadius: "22px",
              background: "rgba(255,255,255,0.08)",
              border: "1px solid rgba(255,255,255,0.18)",
              display: "flex",
              flexDirection: "column",
              gap: "10px",
            }}
          >
            <span
              aria-hidden="true"
              style={{
                width: "48px",
                height: "48px",
                borderRadius: "24px",
                background: "var(--bk-green)",
                color: "var(--bk-white)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
            </span>
            <h3 style={{ margin: "0", fontSize: "21px", fontWeight: "900" }}>
              “I'm Safe” check-ins
            </h3>
            <p
              style={{
                margin: "0",
                fontSize: "17px",
                lineHeight: "1.5",
                color: "var(--bk-on-plum)",
              }}
            >
              At an outcall, tap I'm Safe and that's it. Don't tap, and your emergency contact gets
              the booking time, address and client number.
            </p>
            <span
              style={{
                alignSelf: "flex-start",
                marginTop: "4px",
                padding: "8px 14px",
                borderRadius: "999px",
                background: "var(--bk-white)",
                color: "var(--bk-green-deep)",
                fontSize: "14px",
                fontWeight: "800",
                display: "flex",
                alignItems: "center",
                gap: "6px",
              }}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                style={{ stroke: "var(--bk-green)" }}
              >
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
              I'm Safe · check-in done
            </span>
          </div>
          <div
            style={{
              padding: "28px",
              borderRadius: "22px",
              background: "rgba(255,255,255,0.08)",
              border: "1px solid rgba(255,255,255,0.18)",
              display: "flex",
              flexDirection: "column",
              gap: "10px",
            }}
          >
            <span
              aria-hidden="true"
              style={{
                width: "48px",
                height: "48px",
                borderRadius: "24px",
                background: "var(--bk-red)",
                color: "var(--bk-white)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 8v5M12 16.5h.01M10.3 3.9L2.5 17.5A2 2 0 0 0 4.2 20.5h15.6a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
              </svg>
            </span>
            <h3 style={{ margin: "0", fontSize: "21px", fontWeight: "900" }}>Panic button</h3>
            <p
              style={{
                margin: "0",
                fontSize: "17px",
                lineHeight: "1.5",
                color: "var(--bk-on-plum)",
              }}
            >
              One tap sends those same details to your emergency contact straight away.
            </p>
          </div>
          <div
            style={{
              padding: "28px",
              borderRadius: "22px",
              background: "rgba(255,255,255,0.08)",
              border: "1px solid rgba(255,255,255,0.18)",
              display: "flex",
              flexDirection: "column",
              gap: "10px",
            }}
          >
            <span
              aria-hidden="true"
              style={{
                width: "48px",
                height: "48px",
                borderRadius: "24px",
                background: "var(--bk-pink)",
                color: "var(--bk-white)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3" />
              </svg>
            </span>
            <h3 style={{ margin: "0", fontSize: "21px", fontWeight: "900" }}>Privacy built in</h3>
            <p
              style={{
                margin: "0",
                fontSize: "17px",
                lineHeight: "1.5",
                color: "var(--bk-on-plum)",
              }}
            >
              Clients only ever see your Bookaah number. Your personal number stays personal.
            </p>
          </div>
        </div>
        <p
          style={{ margin: "0", textAlign: "center", fontSize: "15px", color: "var(--bk-on-plum)" }}
        >
          Bookaah's safety tools don't replace calling 000 in an emergency.
        </p>
      </div>
    </section>
  );
}

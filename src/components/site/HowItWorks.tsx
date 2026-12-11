export function HowItWorks() {
  return (
    <section id="how" style={{ padding: "72px 24px", background: "var(--bk-tint)" }}>
      <div
        style={{
          maxWidth: "1160px",
          margin: "0 auto",
          display: "flex",
          flexDirection: "column",
          gap: "32px",
        }}
      >
        <h2
          style={{
            margin: "0",
            textAlign: "center",
            fontSize: "clamp(32px, 4.2vw, 52px)",
            lineHeight: "1.08",
            fontWeight: "900",
            letterSpacing: "-0.01em",
            color: "var(--bk-plum)",
          }}
        >
          Up and running in about 5 minutes.
        </h2>
        <ol
          style={{
            listStyle: "none",
            margin: "0",
            padding: "0",
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
            gap: "20px",
          }}
        >
          <li
            style={{
              padding: "28px",
              borderRadius: "22px",
              background: "var(--bk-white)",
              border: "1px solid var(--bk-card-border)",
              display: "flex",
              flexDirection: "column",
              gap: "10px",
            }}
          >
            <span
              style={{
                fontSize: "44px",
                lineHeight: "1",
                fontWeight: "900",
                color: "var(--bk-pink)",
              }}
            >
              1
            </span>
            <h3
              style={{ margin: "0", fontSize: "22px", fontWeight: "900", color: "var(--bk-plum)" }}
            >
              Get your number
            </h3>
            <p
              style={{ margin: "0", fontSize: "17px", lineHeight: "1.5", color: "var(--bk-text)" }}
            >
              Pick your new work number. No SIM, nothing in the post.
            </p>
          </li>
          <li
            style={{
              padding: "28px",
              borderRadius: "22px",
              background: "var(--bk-white)",
              border: "1px solid var(--bk-card-border)",
              display: "flex",
              flexDirection: "column",
              gap: "10px",
            }}
          >
            <span
              style={{
                fontSize: "44px",
                lineHeight: "1",
                fontWeight: "900",
                color: "var(--bk-pink)",
              }}
            >
              2
            </span>
            <h3
              style={{ margin: "0", fontSize: "22px", fontWeight: "900", color: "var(--bk-plum)" }}
            >
              Show it how you work
            </h3>
            <p
              style={{ margin: "0", fontSize: "17px", lineHeight: "1.5", color: "var(--bk-text)" }}
            >
              Add your services, prices and hours. Paste a few texts so it learns how you talk.
            </p>
          </li>
          <li
            style={{
              padding: "28px",
              borderRadius: "22px",
              background: "var(--bk-white)",
              border: "1px solid var(--bk-card-border)",
              display: "flex",
              flexDirection: "column",
              gap: "10px",
            }}
          >
            <span
              style={{
                fontSize: "44px",
                lineHeight: "1",
                fontWeight: "900",
                color: "var(--bk-pink)",
              }}
            >
              3
            </span>
            <h3
              style={{ margin: "0", fontSize: "22px", fontWeight: "900", color: "var(--bk-plum)" }}
            >
              Aah.
            </h3>
            <p
              style={{ margin: "0", fontSize: "17px", lineHeight: "1.5", color: "var(--bk-text)" }}
            >
              Share your number and get on with your day. Bookaah takes it from there, without you
              lifting a finger.
            </p>
          </li>
        </ol>
      </div>
    </section>
  );
}

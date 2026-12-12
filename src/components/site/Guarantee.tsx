import { Link } from "@tanstack/react-router";

import { GUARANTEE_LINE, GuaranteeSeal } from "./GuaranteeSeal";

/** The $1,000 first-week guarantee, straight after the hero. */
export function Guarantee() {
  return (
    <section
      id="guarantee"
      style={{ background: "var(--bk-plum)", padding: "clamp(52px, 7vw, 72px) 24px" }}
    >
      <div
        style={{
          maxWidth: "1160px",
          margin: "0 auto",
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: "clamp(28px, 5vw, 56px)",
        }}
      >
        <div style={{ flex: "0 0 auto", margin: "0 auto" }}>
          <GuaranteeSeal variant="seal" size="clamp(170px, 22vw, 260px)" />
        </div>
        <div
          style={{
            flex: "1 1 520px",
            minWidth: "0",
            display: "flex",
            flexDirection: "column",
            gap: "20px",
          }}
        >
          <span
            style={{
              fontSize: "15px",
              fontWeight: "900",
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: "var(--bk-pink-bright)",
            }}
          >
            $1,000 first-week guarantee
          </span>
          <h2
            style={{
              margin: "0",
              fontSize: "clamp(34px, 4.4vw, 56px)",
              lineHeight: "1.06",
              fontWeight: "900",
              letterSpacing: "-0.01em",
              color: "var(--bk-white)",
            }}
          >
            {GUARANTEE_LINE}
          </h2>
          <p
            style={{
              margin: "0",
              maxWidth: "620px",
              fontSize: "18px",
              lineHeight: "1.5",
              color: "var(--bk-on-ink)",
            }}
          >
            Advertise your Bookaah number, and switch on your assistant&rsquo;s replies to clients
            while you&rsquo;re not working, for at least 24 hours that week.
          </p>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              gap: "14px 20px",
              marginTop: "6px",
            }}
          >
            <Link
              to="/auth"
              search={{ mode: "signup" }}
              style={{
                height: "56px",
                padding: "0 28px",
                borderRadius: "16px",
                background: "var(--bk-pink)",
                color: "var(--bk-white)",
                display: "flex",
                alignItems: "center",
                fontSize: "18px",
                fontWeight: "800",
              }}
            >
              Get your number
            </Link>
            <Link
              to="/guarantee-terms"
              style={{
                fontSize: "15px",
                color: "var(--bk-on-ink)",
                textDecoration: "underline",
                textUnderlineOffset: "3px",
              }}
            >
              Conditions apply.
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

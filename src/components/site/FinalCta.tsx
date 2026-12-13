import { Link } from "@tanstack/react-router";
import { PER_MESSAGE } from "@/lib/payments";
export function FinalCta() {
  return (
    <section
      style={{ padding: "72px 24px", background: "var(--bk-pink)", color: "var(--bk-white)" }}
    >
      <div
        style={{
          maxWidth: "900px",
          margin: "0 auto",
          textAlign: "center",
          display: "flex",
          flexDirection: "column",
          gap: "18px",
          alignItems: "center",
        }}
      >
        <h2
          style={{
            margin: "0",
            fontSize: "clamp(38px, 5.4vw, 68px)",
            lineHeight: "1.04",
            fontWeight: "900",
            letterSpacing: "-0.02em",
          }}
        >
          Aah, bookings taken care of.
        </h2>
        <p style={{ margin: "0", fontSize: "22px", fontWeight: "700" }}>
          Without lifting a finger.
        </p>
        <Link
          to="/auth"
          search={{ mode: "signup" }}
          style={{
            marginTop: "8px",
            height: "60px",
            padding: "0 34px",
            borderRadius: "18px",
            background: "var(--bk-white)",
            color: "var(--bk-pink-deep)",
            display: "flex",
            alignItems: "center",
            fontSize: "20px",
            fontWeight: "900",
          }}
        >
          Get your number
        </Link>
        <p style={{ margin: "0", fontSize: "16px", fontWeight: "700" }}>
          From {PER_MESSAGE} a message · never expires · 0% commission · $1,000 first-week guarantee
        </p>
      </div>
    </section>
  );
}

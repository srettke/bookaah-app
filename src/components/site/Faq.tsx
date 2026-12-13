import { PACKS_LINE } from "@/lib/payments";

export function Faq() {
  return (
    <section id="faq" style={{ padding: "72px 24px", background: "var(--bk-tint)" }}>
      <div
        style={{
          maxWidth: "820px",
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
          Questions? Answered.
        </h2>
        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          <details
            style={{
              padding: "0 22px",
              borderRadius: "18px",
              background: "var(--bk-white)",
              border: "1px solid var(--bk-card-border)",
            }}
          >
            <summary
              style={{
                minHeight: "58px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "16px",
                fontSize: "18px",
                fontWeight: "800",
                color: "var(--bk-plum)",
              }}
            >
              Will clients know it's AI?
              <span
                className="plus"
                aria-hidden="true"
                style={{
                  flex: "none",
                  fontSize: "26px",
                  fontWeight: "700",
                  color: "var(--bk-pink)",
                }}
              >
                +
              </span>
            </summary>
            <p
              style={{
                margin: "0 0 20px",
                fontSize: "17px",
                lineHeight: "1.55",
                color: "var(--bk-text)",
              }}
            >
              Bookaah writes as you, in your tone. It only mentions a booking assistant if a client
              asks whether you have one. If someone sincerely asks whether they're talking to AI, it
              tells the truth and offers to get you.
            </p>
          </details>
          <details
            style={{
              padding: "0 22px",
              borderRadius: "18px",
              background: "var(--bk-white)",
              border: "1px solid var(--bk-card-border)",
            }}
          >
            <summary
              style={{
                minHeight: "58px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "16px",
                fontSize: "18px",
                fontWeight: "800",
                color: "var(--bk-plum)",
              }}
            >
              Do I need a second phone or SIM?
              <span
                className="plus"
                aria-hidden="true"
                style={{
                  flex: "none",
                  fontSize: "26px",
                  fontWeight: "700",
                  color: "var(--bk-pink)",
                }}
              >
                +
              </span>
            </summary>
            <p
              style={{
                margin: "0 0 20px",
                fontSize: "17px",
                lineHeight: "1.55",
                color: "var(--bk-text)",
              }}
            >
              No. Your Bookaah number is virtual. It lives in the app on the phone you already have,
              so there's no SIM and no second phone to carry or charge.
            </p>
          </details>
          <details
            style={{
              padding: "0 22px",
              borderRadius: "18px",
              background: "var(--bk-white)",
              border: "1px solid var(--bk-card-border)",
            }}
          >
            <summary
              style={{
                minHeight: "58px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "16px",
                fontSize: "18px",
                fontWeight: "800",
                color: "var(--bk-plum)",
              }}
            >
              Is there an app to download?
              <span
                className="plus"
                aria-hidden="true"
                style={{
                  flex: "none",
                  fontSize: "26px",
                  fontWeight: "700",
                  color: "var(--bk-pink)",
                }}
              >
                +
              </span>
            </summary>
            <p
              style={{
                margin: "0 0 20px",
                fontSize: "17px",
                lineHeight: "1.55",
                color: "var(--bk-text)",
              }}
            >
              No app store needed. Open Bookaah in your browser and add it to your home screen.
              Works on iPhone and Android.
            </p>
          </details>
          <details
            style={{
              padding: "0 22px",
              borderRadius: "18px",
              background: "var(--bk-white)",
              border: "1px solid var(--bk-card-border)",
            }}
          >
            <summary
              style={{
                minHeight: "58px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "16px",
                fontSize: "18px",
                fontWeight: "800",
                color: "var(--bk-plum)",
              }}
            >
              What if I run out of messages?
              <span
                className="plus"
                aria-hidden="true"
                style={{
                  flex: "none",
                  fontSize: "26px",
                  fontWeight: "700",
                  color: "var(--bk-pink)",
                }}
              >
                +
              </span>
            </summary>
            <p
              style={{
                margin: "0 0 20px",
                fontSize: "17px",
                lineHeight: "1.55",
                color: "var(--bk-text)",
              }}
            >
              We'll warn you at 100 messages left. Top up any time: {PACKS_LINE}, and your messages
              never expire. Reminders for confirmed bookings still go out, and come off your next
              top-up.
            </p>
          </details>
          <details
            style={{
              padding: "0 22px",
              borderRadius: "18px",
              background: "var(--bk-white)",
              border: "1px solid var(--bk-card-border)",
            }}
          >
            <summary
              style={{
                minHeight: "58px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "16px",
                fontSize: "18px",
                fontWeight: "800",
                color: "var(--bk-plum)",
              }}
            >
              Who can see my clients?
              <span
                className="plus"
                aria-hidden="true"
                style={{
                  flex: "none",
                  fontSize: "26px",
                  fontWeight: "700",
                  color: "var(--bk-pink)",
                }}
              >
                +
              </span>
            </summary>
            <p
              style={{
                margin: "0 0 20px",
                fontSize: "17px",
                lineHeight: "1.55",
                color: "var(--bk-text)",
              }}
            >
              Only you. Other Bookaah users only ever see a colour next to a number. Never names,
              messages or notes.
            </p>
          </details>
          <details
            style={{
              padding: "0 22px",
              borderRadius: "18px",
              background: "var(--bk-white)",
              border: "1px solid var(--bk-card-border)",
            }}
          >
            <summary
              style={{
                minHeight: "58px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "16px",
                fontSize: "18px",
                fontWeight: "800",
                color: "var(--bk-plum)",
              }}
            >
              Can I turn the AI off?
              <span
                className="plus"
                aria-hidden="true"
                style={{
                  flex: "none",
                  fontSize: "26px",
                  fontWeight: "700",
                  color: "var(--bk-pink)",
                }}
              >
                +
              </span>
            </summary>
            <p
              style={{
                margin: "0 0 20px",
                fontSize: "17px",
                lineHeight: "1.55",
                color: "var(--bk-text)",
              }}
            >
              Any time, for everyone or just one client. Lots of people run it only when they're off
              or in a booking, and reply themselves the rest of the time.
            </p>
          </details>
        </div>
      </div>
    </section>
  );
}

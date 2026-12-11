export function Features() {
  return (
    <section id="features" style={{ padding: "72px 24px", background: "var(--bk-tint)" }}>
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
            The assistant you've always dreamed of. Without costing an arm and a leg.
          </h2>
          <p
            style={{
              margin: "0",
              maxWidth: "640px",
              fontSize: "19px",
              lineHeight: "1.5",
              color: "var(--bk-text)",
            }}
          >
            Fully customisable. Switch on what you want, switch off what you don't.
          </p>
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
            gap: "20px",
          }}
        >
          <div
            style={{
              padding: "22px",
              borderRadius: "22px",
              background: "var(--bk-white)",
              border: "1px solid var(--bk-card-border)",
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
                borderRadius: "14px",
                background: "var(--bk-pink-soft)",
                color: "var(--bk-pink)",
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
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.6A8 8 0 1 1 21 12zM9 11h.01M12 11h.01M15 11h.01" />
              </svg>
            </span>
            <h3
              style={{ margin: "0", fontSize: "20px", fontWeight: "900", color: "var(--bk-plum)" }}
            >
              Texts like you
            </h3>
            <p
              style={{ margin: "0", fontSize: "16px", lineHeight: "1.5", color: "var(--bk-text)" }}
            >
              It learns your tone from a few of your real texts. Your words, your style.
            </p>
          </div>
          <div
            style={{
              padding: "22px",
              borderRadius: "22px",
              background: "var(--bk-white)",
              border: "1px solid var(--bk-card-border)",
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
                borderRadius: "14px",
                background: "var(--bk-pink-soft)",
                color: "var(--bk-pink)",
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
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM8 2v4M16 2v4M4 10h16M9 15l2 2 4-4" />
              </svg>
            </span>
            <h3
              style={{ margin: "0", fontSize: "20px", fontWeight: "900", color: "var(--bk-plum)" }}
            >
              Your calendar, handled
            </h3>
            <p
              style={{ margin: "0", fontSize: "16px", lineHeight: "1.5", color: "var(--bk-text)" }}
            >
              Set when you work, say Sunday 12 pm to 5 am, and Bookaah books days ahead, with breaks
              between your bookings as you set them.
            </p>
          </div>
          <div
            style={{
              padding: "22px",
              borderRadius: "22px",
              background: "var(--bk-white)",
              border: "1px solid var(--bk-card-border)",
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
                borderRadius: "14px",
                background: "var(--bk-pink-soft)",
                color: "var(--bk-pink)",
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
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0" />
              </svg>
            </span>
            <h3
              style={{ margin: "0", fontSize: "20px", fontWeight: "900", color: "var(--bk-plum)" }}
            >
              Reminders that stop no-shows
            </h3>
            <p
              style={{ margin: "0", fontSize: "16px", lineHeight: "1.5", color: "var(--bk-text)" }}
            >
              Clients get a reminder an hour before, and a nudge at 30 minutes if they haven't
              confirmed.
            </p>
          </div>
          <div
            style={{
              padding: "22px",
              borderRadius: "22px",
              background: "var(--bk-white)",
              border: "1px solid var(--bk-card-border)",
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
                borderRadius: "14px",
                background: "var(--bk-pink-soft)",
                color: "var(--bk-pink)",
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
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M7 2h10a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1zM11 18h2M9 7h6M9 10h4" />
              </svg>
            </span>
            <h3
              style={{ margin: "0", fontSize: "20px", fontWeight: "900", color: "var(--bk-plum)" }}
            >
              A PA in your pocket
            </h3>
            <p
              style={{ margin: "0", fontSize: "16px", lineHeight: "1.5", color: "var(--bk-text)" }}
            >
              Text it like a real assistant: “move my 1pm to 3pm” or “cancel Friday”. It sorts it
              all out with your clients automatically and updates your calendar itself.
            </p>
          </div>
          <div
            style={{
              padding: "22px",
              borderRadius: "22px",
              background: "var(--bk-white)",
              border: "1px solid var(--bk-card-border)",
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
                borderRadius: "14px",
                background: "var(--bk-pink-soft)",
                color: "var(--bk-pink)",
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
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M3 5h18l-7 8v6l-4 2v-8z" />
              </svg>
            </span>
            <h3
              style={{ margin: "0", fontSize: "20px", fontWeight: "900", color: "var(--bk-plum)" }}
            >
              Time-wasters filtered
            </h3>
            <p
              style={{ margin: "0", fontSize: "16px", lineHeight: "1.5", color: "var(--bk-text)" }}
            >
              Live traffic lights, shared by every Bookaah user, show who's genuine in real time.
              Red clients are never booked without your OK, or a deposit if you choose to take them.
            </p>
          </div>
          <div
            style={{
              padding: "22px",
              borderRadius: "22px",
              background: "var(--bk-white)",
              border: "1px solid var(--bk-card-border)",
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
                borderRadius: "14px",
                background: "var(--bk-pink-soft)",
                color: "var(--bk-pink)",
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
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM8.5 12l2.5 2.5 4.5-5" />
              </svg>
            </span>
            <h3
              style={{ margin: "0", fontSize: "20px", fontWeight: "900", color: "var(--bk-plum)" }}
            >
              Spam and blocking sorted
            </h3>
            <p
              style={{ margin: "0", fontSize: "16px", lineHeight: "1.5", color: "var(--bk-text)" }}
            >
              Bookaah spots junk and spam and stops replying, so your messages go to real clients.
              Block any number in one tap, just like on your phone.
            </p>
          </div>
          <div
            style={{
              padding: "22px",
              borderRadius: "22px",
              background: "var(--bk-white)",
              border: "1px solid var(--bk-card-border)",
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
                borderRadius: "14px",
                background: "var(--bk-pink-soft)",
                color: "var(--bk-pink)",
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
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M3 11v2a1 1 0 0 0 1 1h3l5 4V6L7 10H4a1 1 0 0 0-1 1zM16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12" />
              </svg>
            </span>
            <h3
              style={{ margin: "0", fontSize: "20px", fontWeight: "900", color: "var(--bk-plum)" }}
            >
              Bulk texts, done right
            </h3>
            <p
              style={{ margin: "0", fontSize: "16px", lineHeight: "1.5", color: "var(--bk-text)" }}
            >
              Starting a shift or need a boost? Text all your clients in one tap. Opt-out is added
              automatically, to help keep you on the right side of Australia's spam laws.
            </p>
          </div>
          <div
            style={{
              padding: "22px",
              borderRadius: "22px",
              background: "var(--bk-white)",
              border: "1px solid var(--bk-card-border)",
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
                borderRadius: "14px",
                background: "var(--bk-pink-soft)",
                color: "var(--bk-pink)",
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
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z" />
              </svg>
            </span>
            <h3
              style={{ margin: "0", fontSize: "20px", fontWeight: "900", color: "var(--bk-plum)" }}
            >
              Made for touring
            </h3>
            <p
              style={{ margin: "0", fontSize: "16px", lineHeight: "1.5", color: "var(--bk-text)" }}
            >
              Mark where you're working in your calendar, like Melbourne next week and Perth the
              week after. Enquiries are saved by state, so next tour you can filter and text just
              those clients.
            </p>
          </div>
          <div
            style={{
              padding: "22px",
              borderRadius: "22px",
              background: "var(--bk-white)",
              border: "1px solid var(--bk-card-border)",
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
                borderRadius: "14px",
                background: "var(--bk-pink-soft)",
                color: "var(--bk-pink)",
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
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1M15 4v4M9 10v4M17 16v4" />
              </svg>
            </span>
            <h3
              style={{ margin: "0", fontSize: "20px", fontWeight: "900", color: "var(--bk-plum)" }}
            >
              You're always in control
            </h3>
            <p
              style={{ margin: "0", fontSize: "16px", lineHeight: "1.5", color: "var(--bk-text)" }}
            >
              AI on for everyone, some clients or no one. Run it only when you're off and reply
              yourself when you're working, or let the AI get you the booking and handle it from
              there. The choice is entirely yours.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

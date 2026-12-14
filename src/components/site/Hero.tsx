import { Link } from "@tanstack/react-router";
import { PER_MESSAGE } from "@/lib/payments";

import { GUARANTEE_LINE, GuaranteeSeal } from "./GuaranteeSeal";
export function Hero() {
  return (
    <section id="top" style={{ padding: "48px 24px 56px" }}>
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
            flex: "1 1 480px",
            minWidth: "0",
            display: "flex",
            flexDirection: "column",
            gap: "22px",
          }}
        >
          <span
            style={{
              alignSelf: "flex-start",
              padding: "8px 16px",
              borderRadius: "999px",
              background: "var(--bk-pink-soft)",
              color: "var(--bk-pink-deep)",
              fontSize: "16px",
              fontWeight: "800",
            }}
          >
            Aah, bookings taken care of.
          </span>
          <h1
            style={{
              margin: "0",
              fontSize: "clamp(46px, 6.5vw, 84px)",
              lineHeight: "1.02",
              fontWeight: "900",
              letterSpacing: "-0.02em",
              color: "var(--bk-plum)",
            }}
          >
            Ditch the second phone.
          </h1>
          <p
            style={{
              margin: "0",
              maxWidth: "560px",
              fontSize: "clamp(18px, 1.6vw, 21px)",
              lineHeight: "1.5",
              color: "var(--bk-text)",
            }}
          >
            Bookaah gives you a dedicated work number and an AI assistant that texts like you, books
            like you and never sleeps. In a booking, asleep or on your day off, every enquiry gets
            handled from {PER_MESSAGE}.
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "12px" }}>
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
            <a
              href="#watch"
              style={{
                height: "56px",
                padding: "0 26px",
                borderRadius: "16px",
                border: "2px solid var(--bk-border-strong)",
                color: "var(--bk-plum)",
                display: "flex",
                alignItems: "center",
                fontSize: "18px",
                fontWeight: "800",
                boxSizing: "border-box",
              }}
            >
              Watch the video
            </a>
          </div>
          <a
            href="#guarantee"
            style={{
              alignSelf: "flex-start",
              display: "flex",
              alignItems: "center",
              gap: "14px",
              padding: "10px 20px 10px 10px",
              borderRadius: "22px",
              background: "var(--bk-pink-soft)",
              border: "2px solid var(--bk-pink)",
            }}
          >
            <GuaranteeSeal variant="badge" size={56} />
            <span style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
              <span style={{ fontSize: "18px", fontWeight: "900", color: "var(--bk-plum)" }}>
                $1,000 first-week guarantee
              </span>
              <span
                style={{
                  fontSize: "15.5px",
                  fontWeight: "700",
                  lineHeight: "1.35",
                  color: "var(--bk-text)",
                }}
              >
                {GUARANTEE_LINE}
              </span>
            </span>
          </a>
          <ul
            style={{
              listStyle: "none",
              margin: "0",
              padding: "0",
              display: "flex",
              flexWrap: "wrap",
              gap: "8px 22px",
              fontSize: "16px",
              fontWeight: "800",
              color: "var(--bk-plum)",
            }}
          >
            <li style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                style={{ stroke: "var(--bk-pink)" }}
              >
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
              No SIM
            </li>
            <li style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                style={{ stroke: "var(--bk-pink)" }}
              >
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
              No commission
            </li>
            <li style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                style={{ stroke: "var(--bk-pink)" }}
              >
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
              Works 24/7
            </li>
          </ul>
        </div>
        <div style={{ flex: "0 1 400px", minWidth: "0", position: "relative", height: "610px" }}>
          <div
            aria-hidden="true"
            style={{
              position: "absolute",
              top: "70px",
              left: "calc(50% - 180px)",
              width: "360px",
              height: "360px",
              borderRadius: "50%",
              background: "var(--bk-pink-soft)",
            }}
          />
          <div
            style={{
              position: "relative",
              zIndex: "1",
              width: "300px",
              height: "590px",
              margin: "10px auto 0",
              boxSizing: "border-box",
              padding: "10px",
              background: "var(--bk-device)",
              borderRadius: "48px",
              boxShadow: "0 30px 60px rgba(78,8,102,0.2)",
            }}
          >
            <div
              style={{
                position: "relative",
                height: "100%",
                background: "var(--bk-white)",
                borderRadius: "38px",
                overflow: "hidden",
                display: "flex",
                flexDirection: "column",
                fontSize: "13px",
                lineHeight: "18px",
              }}
            >
              <div
                aria-hidden="true"
                style={{
                  position: "absolute",
                  top: "9px",
                  left: "92px",
                  width: "96px",
                  height: "28px",
                  borderRadius: "16px",
                  background: "var(--bk-device)",
                }}
              />
              <div
                style={{
                  padding: "48px 14px 10px",
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  borderBottom: "1px solid var(--bk-hairline)",
                }}
              >
                <span
                  style={{
                    position: "relative",
                    width: "34px",
                    height: "34px",
                    borderRadius: "17px",
                    background: "var(--bk-lilac)",
                    color: "var(--bk-plum)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontWeight: "800",
                    fontSize: "15px",
                  }}
                >
                  T
                  <span
                    style={{
                      position: "absolute",
                      right: "-1px",
                      bottom: "-1px",
                      width: "11px",
                      height: "11px",
                      borderRadius: "6px",
                      background: "var(--bk-green)",
                      border: "2px solid var(--bk-white)",
                    }}
                  />
                </span>
                <span style={{ display: "flex", flexDirection: "column" }}>
                  <span style={{ fontWeight: "800", fontSize: "15px", color: "var(--bk-plum)" }}>
                    Tom
                  </span>
                  <span style={{ fontSize: "11px", color: "var(--bk-muted)" }}>
                    Network green · seen 4×
                  </span>
                </span>
              </div>
              <div
                style={{
                  margin: "10px 12px 0",
                  padding: "7px 10px",
                  borderRadius: "10px",
                  background: "var(--bk-pink-soft)",
                  color: "var(--bk-pink-deep)",
                  fontSize: "11px",
                  fontWeight: "800",
                }}
              >
                You're in a booking · Bookaah is replying
              </div>
              <div
                style={{
                  flex: "1",
                  padding: "12px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "8px",
                }}
              >
                <div
                  style={{
                    alignSelf: "flex-start",
                    maxWidth: "200px",
                    padding: "8px 11px",
                    borderRadius: "16px 16px 16px 5px",
                    background: "var(--bk-lilac)",
                  }}
                >
                  Hey, you free tonight?
                </div>
                <div
                  style={{
                    alignSelf: "flex-end",
                    maxWidth: "210px",
                    padding: "8px 11px",
                    borderRadius: "16px 16px 5px 16px",
                    background: "var(--bk-pink)",
                    color: "var(--bk-white)",
                  }}
                >
                  Hey Tom! Free from 8 tonight. What time suits? x
                </div>
                <div
                  style={{
                    alignSelf: "flex-start",
                    maxWidth: "200px",
                    padding: "8px 11px",
                    borderRadius: "16px 16px 16px 5px",
                    background: "var(--bk-lilac)",
                  }}
                >
                  9pm for an hour?
                </div>
                <div
                  style={{
                    alignSelf: "flex-end",
                    maxWidth: "210px",
                    padding: "8px 11px",
                    borderRadius: "16px 16px 5px 16px",
                    background: "var(--bk-pink)",
                    color: "var(--bk-white)",
                  }}
                >
                  Perfect, 9pm is yours. I'll text you an hour before x
                </div>
                <div
                  style={{
                    alignSelf: "center",
                    marginTop: "4px",
                    padding: "8px 12px",
                    borderRadius: "12px",
                    border: "1.5px solid var(--bk-green-border)",
                    background: "var(--bk-green-soft)",
                    color: "var(--bk-green-deep)",
                    fontSize: "12px",
                    fontWeight: "800",
                  }}
                >
                  New booking · Tonight 9:00 pm
                </div>
              </div>
              <div style={{ padding: "8px 12px 22px", borderTop: "1px solid var(--bk-hairline)" }}>
                <div
                  style={{
                    height: "34px",
                    borderRadius: "17px",
                    background: "var(--bk-field)",
                    border: "1px solid var(--bk-border)",
                    display: "flex",
                    alignItems: "center",
                    padding: "0 12px",
                    color: "var(--bk-muted)",
                    fontSize: "12px",
                  }}
                >
                  Message
                </div>
              </div>
            </div>
          </div>
          <div
            style={{
              position: "absolute",
              zIndex: "2",
              top: "0",
              right: "0",
              padding: "12px 14px",
              borderRadius: "16px",
              background: "var(--bk-white)",
              border: "1px solid var(--bk-border)",
              boxShadow: "0 12px 30px rgba(42,8,56,0.14)",
              display: "flex",
              alignItems: "center",
              gap: "10px",
            }}
          >
            <span
              aria-hidden="true"
              style={{
                width: "34px",
                height: "34px",
                borderRadius: "10px",
                background: "var(--bk-pink-soft)",
                color: "var(--bk-pink)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM8 2v4M16 2v4M4 10h16" />
              </svg>
            </span>
            <span style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "14px", fontWeight: "800", color: "var(--bk-plum)" }}>
                Booked while you were busy
              </span>
              <span style={{ fontSize: "12px", color: "var(--bk-muted)" }}>
                Tonight 9:00 pm · Tom
              </span>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

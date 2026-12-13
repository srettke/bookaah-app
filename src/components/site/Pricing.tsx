import { Link } from "@tanstack/react-router";
import {
  count,
  dollars,
  PACKS_LINE,
  PER_MESSAGE,
  SIGNUP_CENTS,
  SIGNUP_CREDITS,
} from "@/lib/payments";

import { GUARANTEE_LINE, GuaranteeSeal } from "./GuaranteeSeal";
export function Pricing() {
  return (
    <section id="pricing" style={{ padding: "72px 24px" }}>
      <div
        style={{
          maxWidth: "1160px",
          margin: "0 auto",
          display: "flex",
          flexDirection: "column",
          gap: "36px",
          alignItems: "center",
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
            One booking pays for your messages.
          </h2>
          <p style={{ margin: "0", fontSize: "19px", lineHeight: "1.5", color: "var(--bk-text)" }}>
            No commission. No percentages. No surprises.
          </p>
        </div>
        <div
          style={{
            position: "relative",
            width: "100%",
            maxWidth: "540px",
            boxSizing: "border-box",
            padding: "30px",
            borderRadius: "28px",
            border: "3px solid var(--bk-pink)",
            boxShadow: "0 24px 60px rgba(214,0,138,0.12)",
            display: "flex",
            flexDirection: "column",
            gap: "22px",
          }}
        >
          <GuaranteeSeal
            variant="stamp"
            size="clamp(92px, 20vw, 116px)"
            style={{
              position: "absolute",
              top: "-40px",
              right: "-14px",
              transform: "rotate(10deg)",
            }}
          />
          <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
            <span style={{ fontSize: "18px", fontWeight: "900", color: "var(--bk-pink)" }}>
              Bookaah
            </span>
            <span
              style={{
                display: "flex",
                alignItems: "baseline",
                gap: "6px",
                color: "var(--bk-plum)",
              }}
            >
              <span style={{ fontSize: "22px", fontWeight: "800" }}>from</span>
              <span
                style={{
                  fontSize: "72px",
                  lineHeight: "1",
                  fontWeight: "900",
                  letterSpacing: "-0.02em",
                }}
              >
                {PER_MESSAGE}
              </span>
              <span style={{ fontSize: "22px", fontWeight: "800" }}>per message</span>
            </span>
            <span style={{ fontSize: "18px", fontWeight: "800", color: "var(--bk-text)" }}>
              {dollars(SIGNUP_CENTS)} to start: {count(SIGNUP_CREDITS)} messages and your number
              free. Top up any time: {PACKS_LINE}. Your messages never expire.
            </span>
          </div>
          <ul
            style={{
              listStyle: "none",
              margin: "0",
              padding: "0",
              display: "flex",
              flexDirection: "column",
              gap: "10px",
              fontSize: "17px",
              lineHeight: "1.4",
            }}
          >
            <li style={{ display: "flex", gap: "10px" }}>
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                style={{ stroke: "var(--bk-pink)", flex: "none", marginTop: "1px" }}
              >
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
              Your own Australian work number
            </li>
            <li style={{ display: "flex", gap: "10px" }}>
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                style={{ stroke: "var(--bk-pink)", flex: "none", marginTop: "1px" }}
              >
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
              AI assistant that texts like you
            </li>
            <li style={{ display: "flex", gap: "10px" }}>
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                style={{ stroke: "var(--bk-pink)", flex: "none", marginTop: "1px" }}
              >
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
              Calendar, reminders and client records
            </li>
            <li style={{ display: "flex", gap: "10px" }}>
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                style={{ stroke: "var(--bk-pink)", flex: "none", marginTop: "1px" }}
              >
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
              Shared traffic lights and deposit rules
            </li>
            <li style={{ display: "flex", gap: "10px" }}>
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                style={{ stroke: "var(--bk-pink)", flex: "none", marginTop: "1px" }}
              >
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
              Bulk texts with automatic opt-out
            </li>
            <li style={{ display: "flex", gap: "10px" }}>
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                style={{ stroke: "var(--bk-pink)", flex: "none", marginTop: "1px" }}
              >
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
              I'm Safe check-ins and panic button
            </li>
            <li
              style={{ display: "flex", gap: "10px", fontWeight: "800", color: "var(--bk-plum)" }}
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                style={{ stroke: "var(--bk-pink)", flex: "none", marginTop: "1px" }}
              >
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
              0% of your bookings. Ever.
            </li>
          </ul>
          <a
            href="#guarantee"
            style={{
              padding: "14px 16px",
              borderRadius: "14px",
              background: "var(--bk-pink-soft)",
              display: "flex",
              flexDirection: "column",
              gap: "2px",
            }}
          >
            <span style={{ fontSize: "17px", fontWeight: "900", color: "var(--bk-plum)" }}>
              $1,000 first-week guarantee
            </span>
            <span style={{ fontSize: "16px", lineHeight: "1.45", color: "var(--bk-ink)" }}>
              {GUARANTEE_LINE}
            </span>
          </a>
          <Link
            to="/auth"
            search={{ mode: "signup" }}
            style={{
              height: "58px",
              borderRadius: "16px",
              background: "var(--bk-pink)",
              color: "var(--bk-white)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "19px",
              fontWeight: "900",
            }}
          >
            Get your number
          </Link>
          <p style={{ margin: "0", fontSize: "14px", lineHeight: "1.5", color: "var(--bk-muted)" }}>
            <Link
              to="/terms"
              style={{
                color: "var(--bk-plum)",
                fontWeight: "700",
                textDecoration: "underline",
                textUnderlineOffset: "3px",
              }}
            >
              Terms and conditions apply.
            </Link>{" "}
            <Link
              to="/guarantee-terms"
              style={{
                color: "var(--bk-plum)",
                fontWeight: "700",
                textDecoration: "underline",
                textUnderlineOffset: "3px",
              }}
            >
              Guarantee conditions.
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}

import { Link } from "@tanstack/react-router";

import { count, dollars, PACKS_LINE, SIGNUP_CREDITS } from "@/lib/payments";
import { REFERRAL_CREDITS } from "@/lib/referrals";

import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";

type Step = { title: string; body: string[]; where?: string };

/** The steps, in the order that gets her booking soonest (owner's request, 13 Dec 2026). */
export const START_STEPS: readonly Step[] = [
  {
    title: "Get your number",
    where: "Bookaah › Home",
    body: [
      "Open bookaah.com/app on your phone and sign in with your mobile. Your Bookaah number is set up as soon as you've paid, and shows on Home as “Your number”.",
      "If it says “Getting your number…”, give it a minute and tap Check. Not there after 10 minutes? Reply to our text and we'll sort it out.",
      `Your first ${count(SIGNUP_CREDITS)} messages are already in your account, and they never expire.`,
    ],
  },
  {
    title: "Put your number on your ads",
    body: [
      "Swap your old number for your Bookaah number on every ad and profile, so clients text your assistant.",
      "Do it within 24 hours of signing up, and keep a screenshot showing the number, your services and the date: you need it for the $1,000 first-week guarantee.",
    ],
  },
  {
    title: "Add Bookaah to your Home Screen",
    where: "Bookaah shows you how, for your phone",
    body: [
      "Notifications and the red number on the Bookaah icon only work from the Home Screen. Open Bookaah from the icon and turn notifications on, so you hear about every client text and booking.",
    ],
  },
  {
    title: "Get your menu, hours and calendar ready",
    where: "Bookaah › Services and Calendar",
    body: [
      "Services: add what you offer, how long, your prices and the extras for each, so your assistant quotes and books exactly as you would.",
      "Calendar › Weekly hours: the hours your assistant can book. Calendar › Locations: where you're working, including tours, so times are right wherever you are.",
      "Add anything already booked, and days off, so she never double-books you.",
    ],
  },
  {
    title: "Switch your assistant on",
    where: "Bookaah › Home › Your assistant",
    body: [
      "Once your number is on your ads and your menu is ready, switch her on while you're not working. She replies to clients in your tone, answers questions from your menu and books them into your hours.",
      "Bookings from clients rated orange or red, or outside your hours, wait for your OK: reply ACCEPT, DECLINE or DEPOSIT to the text she sends you.",
      "Want to try her first? Settings › Try your assistant shows her reply without texting anyone.",
    ],
  },
  {
    title: "Arrival instructions and deposits",
    where: "Settings › Message templates and Settings › Deposits",
    body: [
      "Write your Arrival template (where to go, where to park, which buzzer). It's texted to clients as soon as they confirm.",
      "Add your PayID and when you want a deposit: every booking, outcalls, over a price, or clients of a colour. Bookaah never touches the money.",
    ],
  },
  {
    title: "Rate your clients",
    where: "In each conversation and booking",
    body: [
      "Rate every client green, orange or red after you see them. The colours are shared across Bookaah workers, colour only, so everyone can see who's safe before they book.",
    ],
  },
  {
    title: "Text your assistant from your phone",
    where: "Settings › Text your assistant",
    body: [
      'Text your Bookaah number from your own mobile: "what have I got tomorrow?", "move my 12pm to 3pm", "I\'m off Saturday". Reply UNDO within 15 minutes to change your mind.',
      "Set a 4-digit PIN for group texts and cancelling several bookings at once.",
    ],
  },
  {
    title: "Keep your messages topped up",
    where: "Settings › Billing",
    body: [
      `Top up any time: ${PACKS_LINE}. The bigger the pack, the cheaper each message, and they never expire.`,
      "Turn on auto top-up so your assistant never stops mid-conversation.",
      `Know someone who'd love an assistant? Share your invite link and get ${REFERRAL_CREDITS} free messages when she joins.`,
    ],
  },
];

/** bookaah.com/start: what to do after paying, step by step. Linked from the text she gets. */
export function StartPage() {
  return (
    <div
      className="bookaah"
      style={{
        minWidth: "0",
        background: "var(--bk-white)",
        color: "var(--bk-ink)",
        fontFamily: "var(--font-nunito)",
      }}
    >
      <SiteHeader />
      <main style={{ padding: "48px 24px 64px" }}>
        <div style={{ maxWidth: "760px", margin: "0 auto" }}>
          <h1
            style={{
              margin: "0 0 12px",
              fontSize: "clamp(32px, 5vw, 48px)",
              lineHeight: "1.08",
              fontWeight: "900",
              color: "var(--bk-plum)",
            }}
          >
            Welcome to Bookaah. Here's how to start taking bookings.
          </h1>
          <p style={{ margin: "0 0 32px", fontSize: "19px", lineHeight: "1.5" }}>
            Nine steps, most of them a minute or two. Do the first two today: the $1,000 first-week
            guarantee needs your number on your ads within 24 hours.
          </p>
          <ol
            style={{
              listStyle: "none",
              margin: "0",
              padding: "0",
              display: "flex",
              flexDirection: "column",
              gap: "16px",
            }}
          >
            {START_STEPS.map((step, i) => (
              <li
                key={step.title}
                style={{
                  display: "grid",
                  gridTemplateColumns: "44px minmax(0, 1fr)",
                  gap: "14px",
                  padding: "20px",
                  borderRadius: "22px",
                  background: "var(--bk-tint)",
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    width: "44px",
                    height: "44px",
                    borderRadius: "50%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    background: "var(--bk-pink)",
                    color: "var(--bk-white)",
                    fontSize: "20px",
                    fontWeight: "900",
                  }}
                >
                  {i + 1}
                </span>
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  <h2
                    style={{
                      margin: "0",
                      fontSize: "22px",
                      fontWeight: "900",
                      color: "var(--bk-plum)",
                    }}
                  >
                    {step.title}
                  </h2>
                  {step.where ? (
                    <p
                      style={{
                        margin: "0",
                        fontSize: "15px",
                        fontWeight: "800",
                        color: "var(--bk-pink-deep)",
                      }}
                    >
                      {step.where}
                    </p>
                  ) : null}
                  {step.body.map((line) => (
                    <p key={line} style={{ margin: "0", fontSize: "17px", lineHeight: "1.55" }}>
                      {line}
                    </p>
                  ))}
                </div>
              </li>
            ))}
          </ol>
          <div
            style={{
              marginTop: "32px",
              display: "flex",
              flexWrap: "wrap",
              gap: "12px",
              alignItems: "center",
            }}
          >
            <a
              href="/app"
              style={{
                display: "inline-flex",
                alignItems: "center",
                height: "56px",
                padding: "0 28px",
                borderRadius: "18px",
                background: "var(--bk-pink)",
                color: "var(--bk-white)",
                fontSize: "18px",
                fontWeight: "900",
                textDecoration: "none",
              }}
            >
              Open Bookaah
            </a>
            <Link
              to="/guarantee-terms"
              style={{ color: "var(--bk-plum)", fontSize: "16px", fontWeight: "800" }}
            >
              The {dollars(100000)} guarantee conditions
            </Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

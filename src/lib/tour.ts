/**
 * The welcome tour: a short look around the app, shown once when setup is finished. Each step
 * explains one tab of the tab bar, with that tab lit up and its screen behind the card.
 */

export type TourTab =
  "/app" | "/app/messages" | "/app/calendar" | "/app/services" | "/app/clients" | "/app/settings";

export interface TourStep {
  /** The tab it explains. Steps without one show no tab. */
  tab: TourTab | null;
  title: string;
  body: string;
  /** Something they must not miss, in a box of its own. */
  rule?: { title: string; body: string };
  /** The main button's words, when "Next" isn't right. */
  next?: string;
}

export const TOUR_STEPS: readonly TourStep[] = [
  {
    tab: null,
    title: "Welcome to Bookaah",
    body: "Here’s a quick look around. It takes about a minute.",
    next: "Show me",
  },
  {
    tab: "/app",
    title: "Home",
    body: "Switch your assistant on when you’re not working, and notifications off if you don’t want them. See today’s bookings, keep an eye on your credits, and text lots of clients at once.",
  },
  {
    tab: null,
    title: "Just text your assistant",
    body: "Text your Bookaah number from your own mobile, like texting a real assistant: “Move my 12pm to 3pm”, “I’m off Friday”, “Tell my Melbourne clients I’m there Thursday”. She does it and texts you back. Group texts wait for your YES and PIN.",
  },
  {
    tab: "/app/messages",
    title: "Messages",
    body: "Every conversation with your clients. Read what your assistant has said, reply yourself, add names, and search for anyone.",
  },
  {
    tab: "/app/calendar",
    title: "Calendar",
    body: "Your bookings and the hours you work. Your assistant only offers times that are free here.",
    rule: {
      title: "Put every booking in your calendar",
      body: "Even ones you make yourself, by phone, on another app or in person. If a booking isn’t here, your assistant doesn’t know about it and may double-book you.",
    },
    next: "I’ll add every booking",
  },
  {
    tab: "/app/services",
    title: "Services",
    body: "What you offer and what you charge. Your assistant answers questions about services and prices from here and from your profile link.",
  },
  {
    tab: "/app/clients",
    title: "Clients",
    body: "Everyone who has texted you. See each client’s rating and who has booked before, and block anyone you don’t want to hear from or see.",
  },
  {
    tab: "/app/settings",
    title: "Settings",
    body: "Your names, how your assistant sounds, your alerts, set texts, I’m Safe and billing. Change anything, any time.",
  },
  {
    tab: null,
    title: "The more you add, the better it does",
    body: "Your assistant can only use what you give it. Fill in your services, prices, hours and tone, and add your profile link, so it answers and books the way you would.",
    next: "Start using Bookaah",
  },
];

/** The calendar rule's step. Skipping the tour still shows it. */
export const RULE_STEP = TOUR_STEPS.findIndex((s) => s.rule);

/**
 * Bookaah's three policies. The pages /terms, /privacy and /guarantee-terms show them, and the
 * Word and PDF copies given to the owner are made from this file too, so they never differ.
 *
 * Marks inside the text: **bold**, and [label](href) for a link, where href is a page on
 * bookaah.com ("/terms"), a section of the same document ("#section-6"), a mailto: or an https:
 * address. A clause is a string, or { bullets } for a list that belongs to the clause before it.
 * Section references in the text ("see section 6") count sections from 1, so keep their order.
 */

export const LEGAL_ENTITY = "Swimthru Nominees Pty Ltd";
export const LEGAL_ABN = "83 651 397 796";
export const LEGAL_ADDRESS = "197 St Georges Terrace, Perth WA 6000";
export const LEGAL_EMAIL = "info@bookaah.com";
/** Change it whenever the text changes. */
export const LEGAL_UPDATED = "13 December 2026";

// Non-breaking spaces keep the ABN on one line.
const ENTITY = `${LEGAL_ENTITY} (ABN\u00A0${LEGAL_ABN.replace(/ /g, "\u00A0")}) trading as Bookaah`;
const ADDRESS = LEGAL_ADDRESS;
const EMAIL = `[${LEGAL_EMAIL}](mailto:${LEGAL_EMAIL})`;

export type LegalClause = string | { readonly bullets: readonly string[] };
export type LegalSection = { readonly heading: string; readonly clauses: readonly LegalClause[] };
export type LegalPath = "/terms" | "/privacy" | "/guarantee-terms";
export type LegalDoc = {
  readonly path: LegalPath;
  readonly title: string;
  /** The short name used for links in the footer and in Settings. */
  readonly linkLabel: string;
  /** Shown in search results. */
  readonly description: string;
  /** The Word and PDF file name. */
  readonly file: string;
  readonly sections: readonly LegalSection[];
};

/** The lines under each document's title: who we are, how to reach us, and the date. */
export function legalIntro(): string[] {
  return [ENTITY, `${ADDRESS} · ${EMAIL} · bookaah.com`, `Last updated: ${LEGAL_UPDATED}`];
}

const TERMS: LegalDoc = {
  path: "/terms",
  title: "Terms and Conditions",
  linkLabel: "Terms",
  description:
    "The terms for using Bookaah: your work number, credits and payments, the AI booking assistant and the client network.",
  file: "Bookaah Terms and Conditions",
  sections: [
    {
      heading: "About these terms",
      clauses: [
        `These terms are an agreement between you and ${ENTITY} ("Bookaah", "we", "us"). They apply when you create a Bookaah account or use the Bookaah app, your Bookaah number or bookaah.com (together, the "Service").`,
        "By creating an account or paying for the Service, you agree to these terms and to our [Privacy Policy](/privacy). If you claim our $1,000 first-week guarantee, our [Guarantee Terms](/guarantee-terms) also apply. If you don't agree, don't use the Service.",
        "Nothing in these terms excludes, restricts or changes any right or remedy you have under the Australian Consumer Law, or any other law, that can't lawfully be excluded, restricted or changed.",
      ],
    },
    {
      heading: "Who can use Bookaah",
      clauses: [
        "Bookaah is built for independent sex workers in Australia. To use it, you must:",
        {
          bullets: [
            "be 18 or older;",
            "work as an independent provider, lawfully under the laws of the state or territory where you work;",
            "give us accurate details, including a mobile number you control; and",
            "have only one account, unless we agree otherwise.",
          ],
        },
        "You're responsible for knowing and following the laws that apply to your work, including laws about where and how services can be offered, advertising, and safe-sex practices. Bookaah doesn't give legal advice.",
        "You must not use Bookaah if anyone is forcing you to work or taking your earnings, or for any service involving a person under 18. We report suspected child exploitation and trafficking to the authorities.",
        "We may ask you to confirm your identity or your mobile number before or after we open your account.",
      ],
    },
    {
      heading: "Your account and signing in",
      clauses: [
        "You sign in with your mobile number and a code we text to it. Keep your phone secure: anyone who can read your texts may be able to sign in to your account.",
        "You're responsible for what's done through your account, including texts the AI assistant sends from your Bookaah number while you have it switched on. Tell us straight away if you think someone else has used your account.",
        "Texts from your registered mobile to your Bookaah number are treated as instructions to your assistant. The assistant repeats each instruction back and waits for YES before acting, and bulk sends or cancelling more than one booking also need your PIN. Keep your PIN private.",
      ],
    },
    {
      heading: "Your Bookaah number",
      clauses: [
        "After your first payment, we give you a dedicated Australian mobile number for texting clients (your \"Bookaah number\"). It's supplied through our SMS provider and its carrier, and you can use it with the Service while your account is open. You don't own the number.",
        "Your Bookaah number can't be ported (transferred) to another provider, and an existing number can't be ported into Bookaah.",
        "Your Bookaah number is for text messages. Voice calls and picture messages (MMS) aren't supported.",
        "If your account is closed, or stays without credits for a long time, we may withdraw your Bookaah number after giving you at least 14 days' notice by text. A withdrawn number may later be given to someone else.",
      ],
    },
    {
      heading: "Prices, credits and payment",
      clauses: [
        "Prices are in Australian dollars and include GST. Current prices are shown on bookaah.com and in the app before you pay. When these terms were written they were:",
        {
          bullets: [
            "$200 to start, for 1,000 credits (20c a message), with your Bookaah number included at no extra charge; and",
            "top-ups at any time of 1,000 credits for $200 (20c a message), 400 credits for $100 (25c a message) or 100 credits for $30 (30c a message).",
          ],
        },
        "One credit sends one outgoing text of up to 160 characters. A text of 161 to 320 characters uses 2 credits, and so on. A text with an emoji in it fits 70 characters per credit. Texts you receive are free.",
        "Credits are used by every text sent from your Bookaah number, including replies written by the AI assistant, texts you write yourself, bulk messages and reminders, and by the system texts we send to your registered mobile, such as booking alerts, credit warnings and I'm Safe prompts.",
        "Credits don't expire. When you top up, the credits in the pack are added to your balance, and they stay until they're used. Credits aren't refunded, except where the law requires.",
        "When your credits run out, texts to your Bookaah number are still received and shown in the app, but the AI assistant and your outgoing texts stop. Reminders and confirmation texts for bookings already in your calendar still send, and the credits they use are taken from your next top-up, so your balance can go below zero.",
        "We warn you in the app and by text when you have 100 credits left and when they run out.",
        "If you switch on auto top-up, you authorise us to charge your saved payment method for the pack you've chosen in Settings each time your credits fall to 100 or fewer. You can switch it off at any time in Settings, and it stops before the next charge.",
        "Your Bookaah number stays yours while you use Bookaah. If your account has no top-up and no texts sent or received for 90 days in a row, we may release the number. We'll text you at least 14 days before we do. Any credits you have stay on your account.",
        "If someone you invite with your invite link signs up and pays to start, we add 250 free credits to your account, once for each person. Free credits can't be exchanged for money. We may change or end the invite offer at any time; credits already added stay yours.",
        "Payments are processed by Stripe, our payment provider. Your card details go to Stripe, not to us, and we never see your full card number. When you pay, your card is saved with Stripe so you can top up; it's only charged again when you tap Top up or have auto top-up switched on.",
        "Payments and credits aren't refundable if you change your mind. You may be entitled to a refund or other remedy under the Australian Consumer Law, for example if the Service has a major failure, and you may be able to claim under our [Guarantee Terms](/guarantee-terms).",
        "We may change our prices. A new price applies only to purchases made after we've shown it to you, and doesn't change a pack you've already bought.",
      ],
    },
    {
      heading: "The AI assistant",
      clauses: [
        "When you switch the assistant on, it reads texts sent to your Bookaah number and replies as you, using your working name, tone, services, prices and calendar. It can offer times, take bookings, send reminders and answer arrival texts.",
        "The assistant is software and can make mistakes. Check your conversations and calendar regularly. You can switch the assistant off and take over any conversation at any time.",
        "If a client sincerely asks whether they're talking to an AI, the assistant tells them it's your AI assistant and offers to have you message them directly. You must not set it up, or instruct it, to deny being an AI.",
        "The assistant doesn't book clients with an orange or red network colour by itself. It tells them you'll confirm shortly and asks you to accept, decline or request a deposit.",
        "Put every booking in your Bookaah calendar, including bookings made outside Bookaah. The assistant only knows about bookings in your calendar, and otherwise may double-book you.",
        "When the assistant is switched on, message content and your settings are sent to our AI provider to write replies, as our [Privacy Policy](/privacy) explains.",
        "We don't promise any number of enquiries, bookings or earnings, except as set out in our [Guarantee Terms](/guarantee-terms).",
      ],
    },
    {
      heading: "Texts you send",
      clauses: [
        "You're responsible for the texts sent from your Bookaah number, whether you write them or the assistant writes them for you.",
        'Bulk messages are commercial electronic messages under the Spam Act 2003 (Cth). Only send them to clients who have agreed to hear from you. Bookaah adds your name and an opt-out ("Reply STOP to opt out") to every bulk message, leaves out anyone who has opted out, and only opts a client back in if they reply YES. You must not try to get around these protections.',
        "You can import client numbers from your phone (a contacts file, a text history backup or screenshots). Only import people you have dealt with, and the rule above still applies before you send them a bulk message.",
        "Booking replies, reminders and confirmations still go to clients who have opted out of bulk messages, because they relate to a booking the client asked for. Clients you block receive nothing from your Bookaah number.",
        "Delivery depends on our SMS provider and mobile networks. We can't guarantee that every text arrives, or arrives on time.",
      ],
    },
    {
      heading: "Traffic-light client history",
      clauses: [
        "Bookaah shows a shared, colour-only history for client numbers across the Bookaah network: green, orange, red, or grey when there isn't enough history. It's based on whether clients attend their bookings and on providers' ratings. Other providers see only the colour, never your notes, messages, names or counts.",
        "Only rate clients you've actually booked, and rate honestly and fairly. You must not use ratings to punish, harass or get back at anyone, or share a client's colour or details outside Bookaah.",
        "Ratings count for 12 months. We may review, change or remove a rating, including when a client asks us to review their record, and we check unusual rating patterns.",
        "We may suspend your access to the network, or your account, if we reasonably believe you've misused it.",
      ],
    },
    {
      heading: "Safety features",
      clauses: [
        "I'm Safe and the panic button text your emergency contact with the booking time, address and client number. They rely on your phone, your internet connection, our systems and mobile networks all working. They are not an emergency service. In an emergency, call 000.",
        "You must have your emergency contact's permission before giving us their details. We send them a one-time text explaining what the alerts mean.",
      ],
    },
    {
      heading: "Payments between you and your clients",
      clauses: [
        "Bookaah never handles money between you and your clients. A deposit request texts your own PayID details, and clients pay you directly.",
      ],
    },
    {
      heading: "Things you must not do",
      clauses: [
        "You must not use the Service to:",
        {
          bullets: [
            "offer or arrange any service involving a person under 18, or anyone who isn't working by their own free choice;",
            "break any law, including laws about sex work, advertising, spam, privacy and harassment;",
            "threaten, harass, defame or deceive anyone;",
            "send marketing to people who haven't agreed to it, or to anyone who has asked you to stop;",
            "offer a service that is an offence where the booking takes place (Bookaah switches off services without protection for bookings in places where they're an offence);",
            "collect, publish or misuse other people's personal information; or",
            "interfere with the Service, try to get into other users' data, or copy, resell or reverse-engineer the Service.",
          ],
        },
        "We cooperate with police and regulators where the law requires it.",
      ],
    },
    {
      heading: "Your content and ours",
      clauses: [
        "You own what you put into Bookaah, such as your services, templates and messages. You let us store, process and send it, and share it with our service providers, only as needed to run the Service and as our [Privacy Policy](/privacy) describes.",
        "We own the Bookaah app, website, name, logo and software. You may use them only to use the Service.",
      ],
    },
    {
      heading: "Suspending or closing an account",
      clauses: [
        "You can stop using Bookaah at any time and ask us to close your account. Unused credits aren't refunded, except where the law requires.",
        "We may suspend or close your account, or limit features, if we reasonably believe you've breached these terms, if your use puts clients, other users or Bookaah at risk, or if the law or our suppliers require it. Where it's reasonable to do so, we'll tell you first and give you a chance to fix the problem.",
        "If we stop offering the Service, we'll give you at least 30 days' notice and refund the unused part of any pack you've paid for.",
      ],
    },
    {
      heading: "Our responsibility to you",
      clauses: [
        "Our services come with guarantees that can't be excluded under the Australian Consumer Law. Where the law allows us to limit our liability for failing to meet a consumer guarantee, our liability is limited to supplying the services again or paying the cost of having them supplied again.",
        "As far as the law allows, we're not liable for lost income, lost bookings or indirect loss, or for loss caused by texts that are delayed or not delivered, outages at our suppliers or mobile networks, the actions of clients or other users, or your breach of these terms.",
        "Nothing in these terms limits our liability for fraud, or for death or personal injury caused by our negligence.",
      ],
    },
    {
      heading: "Changes to these terms",
      clauses: [
        "We may update these terms. We'll tell you about any significant change in the app or by text at least 14 days before it applies. If you don't agree with the change, you can close your account before it applies and we'll refund the unused part of your current pack.",
      ],
    },
    {
      heading: "Contact and complaints",
      clauses: [
        `Contact us at ${EMAIL} or ${ADDRESS}. We aim to reply within 5 business days.`,
        "These terms are governed by the laws of Western Australia, and you and we submit to the courts of Western Australia.",
      ],
    },
  ],
};

const PRIVACY: LegalDoc = {
  path: "/privacy",
  title: "Privacy Policy",
  linkLabel: "Privacy",
  description:
    "How Bookaah collects, uses, shares and protects personal information, including the client network and the AI booking assistant.",
  file: "Bookaah Privacy Policy",
  sections: [
    {
      heading: "About this policy",
      clauses: [
        `This policy explains how ${ENTITY} ("Bookaah", "we", "us") collects, uses, shares and protects personal information. We handle personal information in line with the Privacy Act 1988 (Cth) and the Australian Privacy Principles.`,
        "It covers:",
        {
          bullets: [
            'people who use Bookaah to manage their bookings ("providers");',
            'people who text a Bookaah number ("clients");',
            "providers' emergency contacts; and",
            "visitors to bookaah.com.",
          ],
        },
        "If you're a client: the provider you're texting uses Bookaah to manage their bookings. The provider decides what to record about you, and Bookaah stores and processes it for them as this policy describes.",
      ],
    },
    {
      heading: "What we collect",
      clauses: [
        "About providers:",
        {
          bullets: [
            "your mobile number, your working name and, if you give it, your real name;",
            "your profile: services, prices, extras, locations, working hours, calendar, message templates, profile link and tone settings;",
            "your texts with clients, and the instructions you text to your assistant;",
            "your emergency contact's name and mobile number, and outcall addresses when you use I'm Safe;",
            "payment records, such as amounts, dates, a payment reference and your card's type and last four digits (Stripe, our payment provider, holds your card details)",
            "if you joined from someone's invite link, who invited you, so we can add their free credits; and",
            "technical information, such as your device and browser type, IP address, sign-in records, notification settings and app activity logs.",
          ],
        },
        "About clients:",
        {
          bullets: [
            "your mobile number, and the texts you send to and receive from a Bookaah number;",
            "details a provider records about you, such as a nickname, notes, an address for an outcall, your bookings, whether you attended, the provider's rating and whether you've opted out of bulk messages; and",
            "your network colour, worked out from attendance and ratings across Bookaah (see [section 6](#section-6)).",
          ],
        },
        "About emergency contacts: your name and mobile number, and the alerts sent to you.",
        "About website visitors: basic technical information, such as IP address, browser type and the pages visited, which our hosting provider processes to deliver and protect the site.",
      ],
    },
    {
      heading: "Sensitive information",
      clauses: [
        "Some information in Bookaah may be sensitive information under the Privacy Act. For example, a provider's services menu, or texts about the services a client is asking for, can reveal information about sexual practices.",
        "We collect and use sensitive information only with consent, and only to provide the Service. By entering it into Bookaah, or by texting a Bookaah number, you consent to us handling it as this policy describes.",
      ],
    },
    {
      heading: "How we collect it",
      clauses: [
        "We collect information from providers through the app and through texts to their Bookaah number; from clients when they text a Bookaah number; from providers about their clients and emergency contacts; and automatically when you use the app or website.",
        "Providers can use a working name instead of their real name. We need a mobile number to open an account.",
      ],
    },
    {
      heading: "How we use it",
      clauses: [
        "We use personal information to:",
        {
          bullets: [
            "run each provider's account, Bookaah number, calendar and messages;",
            "let the AI assistant reply to clients when a provider switches it on;",
            "work out and show network colours;",
            "send reminders, notifications, credit warnings and safety alerts;",
            "take payments and keep financial records;",
            "give support and handle complaints;",
            "detect and prevent fraud, misuse, harassment and unlawful activity, and keep the Service secure;",
            "meet our legal obligations; and",
            "improve Bookaah, using information that doesn't identify anyone wherever we can.",
          ],
        },
        "We don't sell personal information, and we don't use it for advertising.",
        "We send providers service messages, such as alerts and warnings. We send marketing only if you agree to it, and you can opt out at any time.",
      ],
    },
    {
      heading: "The traffic-light network",
      clauses: [
        "Each client number has one network colour: green, orange, red, or grey when there isn't enough history. It's worked out from attendance (bookings, and whether the client showed up) and from providers' ratings, and the colour shown is the worse of the two.",
        "Other providers see only the colour. They never see a client's name, notes or messages, or how many bookings or ratings the client has. Nobody outside Bookaah sees network colours.",
        "Ratings count for 12 months.",
        "Clients can ask us to review their record (see [section 11](#section-11)). We correct or remove information that's inaccurate, and we check unusual rating patterns.",
      ],
    },
    {
      heading: "Automated decisions",
      clauses: [
        "Bookaah uses computer programs to make, or help make, some decisions using personal information.",
        "**The AI assistant.** When a provider switches it on, it uses the client's texts, the client's network colour, and the provider's services, prices, working hours and calendar to reply to clients, offer times and confirm bookings for the provider. Decisions it can make by itself: replying, offering times, and confirming bookings for clients with a green or grey colour. It doesn't book clients with an orange or red colour by itself: those requests go to the provider to accept, decline or ask for a deposit. Providers can switch the assistant off and take over any conversation, and a client can ask to deal with the provider directly.",
        "**Network colours.** A program works out each colour from attendance records and ratings, using fixed rules. For example, red means fewer than half of bookings attended, or a red rating from two or more different providers. The colour helps providers decide whether to accept a booking or ask for a deposit. That decision is the provider's.",
        "If you think an automated decision about you is wrong, contact us and a person will review it.",
      ],
    },
    {
      heading: "Who we share it with",
      clauses: [
        "Other Bookaah providers see only network colours, as [section 6](#section-6) describes.",
        "Service providers who help us run Bookaah, under agreements that limit how they can use it:",
        {
          bullets: [
            "Supabase: our database and sign-in service. Our database is hosted in Sydney, Australia.",
            "Cloudflare: hosts the app and website and protects them from attacks. Its network may process information outside Australia.",
            "Mobile Message and mobile network carriers: send and receive texts.",
            "Stripe (our payment provider): processes payments and keeps your saved card.",
            "Grok, from xAI (our AI provider): writes the assistant's replies when a provider switches it on, and reads the phone numbers off screenshots a provider uploads to import clients. Screenshots aren't kept.",
            "Apple, Google, Mozilla and Microsoft: deliver push notifications to your phone. Notification content is encrypted so they can't read it.",
            "Microsoft: our email.",
            "Google Fonts: supplies the fonts on our website, so your browser sends your IP address to Google.",
          ],
        },
        "A provider's emergency contact receives I'm Safe and panic alerts, which include the booking time, address and client number.",
        "We share information with police, courts and regulators when the law requires or allows it, including to lessen a serious threat to someone's life, health or safety, and with our professional advisers.",
        "If Bookaah's business is sold, personal information may pass to the new owner, who must handle it in line with this policy.",
      ],
    },
    {
      heading: "Information sent overseas",
      clauses: [
        "Our main database is in Australia. Some of our service providers may process information overseas, including Cloudflare (worldwide), the push notification services (including in the United States), Grok, our AI provider (in the United States and other countries), and Stripe, our payment provider (in the United States and other countries). We take reasonable steps to make sure they protect it.",
      ],
    },
    {
      heading: "Security and how long we keep it",
      clauses: [
        "We protect information with encryption in transit and at rest, access controls that let each provider see only their own records, sign-in by texted code, and limited staff access.",
        "If a data breach is likely to cause serious harm, we'll notify the people affected and the Office of the Australian Information Commissioner, as the Notifiable Data Breaches scheme requires.",
        "We keep information while an account is open, and for as long as we need it for the purposes in this policy. When a provider closes their account, we delete or de-identify their information within 90 days, unless we need to keep it longer for legal, tax or dispute reasons. Ratings they gave can keep counting towards network colours, without identifying them, until the ratings expire after 12 months.",
      ],
    },
    {
      heading: "Access, correction and client reviews",
      clauses: [
        "You can ask for the personal information we hold about you, or ask us to correct it, by contacting us. We'll reply within 30 days. We may first need to confirm who you are, for example by texting a code to your number.",
        "Clients can ask us to review their network colour, or the information a provider holds about them. To protect clients, a request about a number must come from that number.",
        "We may refuse access where the law allows it, for example where it would reveal someone else's personal information. If we do, we'll explain why.",
      ],
    },
    {
      heading: "Cookies and browser storage",
      clauses: [
        "The app keeps you signed in and remembers your settings using your browser's storage. We don't use advertising cookies or sell browsing data. Cloudflare may set cookies it needs for security.",
      ],
    },
    {
      heading: "Children",
      clauses: [
        "Bookaah is for adults only. We don't knowingly collect information about anyone under 18, and we'll delete it if we find out we have.",
      ],
    },
    {
      heading: "Complaints",
      clauses: [
        "If you have a privacy complaint, contact us first and we'll reply within 30 days. If you're not satisfied with our response, you can complain to the Office of the Australian Information Commissioner at [oaic.gov.au](https://www.oaic.gov.au) or on 1300 363 992.",
      ],
    },
    {
      heading: "Changes and contact",
      clauses: [
        "We may update this policy. We'll post the new version on bookaah.com with its date, and tell providers about significant changes in the app.",
        `Privacy contact: ${EMAIL} · ${ADDRESS}.`,
      ],
    },
  ],
};

const GUARANTEE: LegalDoc = {
  path: "/guarantee-terms",
  title: "$1,000 First-Week Guarantee Terms",
  linkLabel: "Guarantee terms",
  description:
    "The conditions of Bookaah's $1,000 first-week guarantee: if Bookaah doesn't make you $1,000 in your first week, we'll give you $1,000.",
  file: "Bookaah Guarantee Terms",
  sections: [
    {
      heading: "The guarantee",
      clauses: [
        "**If Bookaah doesn't make you $1,000 in your first week, we'll give you $1,000.**",
        "If you meet every condition in [section 3](#section-3), and your Bookaah Bookings in your First Week add up to less than $1,000 in Booking Value, we'll pay you $1,000.",
        "These terms form part of the Bookaah [Terms and Conditions](/terms), and use the words defined there. They don't limit your rights under the Australian Consumer Law.",
      ],
    },
    {
      heading: "What the key words mean",
      clauses: [
        '"Registration Time" means the time your first payment is completed and your Bookaah number is issued.',
        '"First Week" means the 7 days (168 hours) starting at your Registration Time.',
        '"Bookaah Bookings" means bookings that were arranged with a client through texts to or from your Bookaah number, entered in your Bookaah calendar during your First Week, and not cancelled or marked as a no-show.',
        '"Booking Value" means the total price of a Bookaah Booking as recorded in Bookaah, including the service, extras and fees.',
      ],
    },
    {
      heading: "Conditions you must meet",
      clauses: [
        "To claim, all of the following must be true:",
        {
          bullets: [
            "your assistant's replies to clients were switched on at times you weren't working, as shown by your Bookaah calendar, for at least 24 hours in total during your First Week;",
            "within 24 hours of your Registration Time, your Bookaah number was published in at least one advertisement or profile, open to the public, that shows the services you offer;",
            "your Bookaah calendar showed at least 24 hours of availability during your First Week;",
            "you completed your services and menu in the Bookaah app, including their lengths and prices; and",
            "this is your first Bookaah account, you're eligible to use Bookaah, and you haven't breached the [Terms and Conditions](/terms).",
          ],
        },
      ],
    },
    {
      heading: "How we check a claim",
      clauses: [
        "We check claims against Bookaah's records, including when your assistant's replies to clients were switched on, your calendar availability, your services and menu, and your bookings.",
        "For the advertising condition, you must send us a link to the advertisement or profile, and a screenshot showing your Bookaah number, your services, and the date and time it was published.",
        "We may refuse a claim if we reasonably believe you deliberately avoided bookings in order to qualify, for example by turning away enquiries the assistant would have booked, or arranging bookings outside Bookaah.",
      ],
    },
    {
      heading: "How to claim",
      clauses: [
        `Email ${EMAIL} within 14 days after your First Week ends. Include your registered mobile number, the link and screenshot of your advertisement, and the Australian bank account in your name that you want paid.`,
        "We'll tell you our decision within 14 days of receiving your complete claim.",
        "If we approve your claim, we'll pay $1,000 by bank transfer to your nominated account within 14 days of approving it.",
      ],
    },
    {
      heading: "Limits",
      clauses: [
        "One guarantee payment per person. We may treat accounts linked by the same person, mobile number, payment details or bank account as one account.",
        "The guarantee covers only your First Week, and only accounts registered while the offer is shown on bookaah.com.",
        "The $1,000 is paid instead of, not as well as, a refund of your first payment.",
        "We may refuse a claim, or recover a payment already made, if a claim is false or misleading.",
        "We may change or end this offer for new registrations at any time. That doesn't affect anyone who registered while the offer applied.",
        "We don't give tax advice. Ask your accountant how a guarantee payment affects your tax.",
      ],
    },
    {
      heading: "Contact",
      clauses: [`Questions about the guarantee: ${EMAIL} · ${ADDRESS}.`],
    },
  ],
};

export const LEGAL_DOCS: readonly LegalDoc[] = [TERMS, PRIVACY, GUARANTEE];

export function legalDoc(path: LegalPath): LegalDoc {
  const doc = LEGAL_DOCS.find((d) => d.path === path);
  if (!doc) throw new Error(`No legal document at ${path}`);
  return doc;
}

/** Page title and search description for a document's page. */
export function legalHead(path: LegalPath) {
  const doc = legalDoc(path);
  return {
    meta: [
      { title: `${doc.title} — Bookaah` },
      { name: "description", content: doc.description },
      { property: "og:title", content: `${doc.title} — Bookaah` },
      { property: "og:description", content: doc.description },
      { property: "og:type", content: "website" },
    ],
  };
}

/** Curly quotes and apostrophes, as in print. */
export function typographic(text: string): string {
  return text.replace(/"([^"]*)"/g, "“$1”").replace(/'/g, "’");
}

export type InlinePart = { text: string; bold?: true; href?: string };

const MARK = /(\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/;
const LINK = /^\[([^\]]+)\]\(([^)\s]+)\)$/;

/** Splits text into plain, **bold** and [linked](href) parts. */
export function inlineParts(raw: string): InlinePart[] {
  return raw
    .split(MARK)
    .filter((part) => part !== "")
    .map((part) => {
      if (part.startsWith("**") && part.endsWith("**")) {
        return { text: typographic(part.slice(2, -2)), bold: true as const };
      }
      const link = LINK.exec(part);
      if (link) return { text: typographic(link[1] ?? ""), href: link[2] ?? "" };
      return { text: typographic(part) };
    });
}

export type NumberedClause =
  { kind: "clause"; number: string; text: string } | { kind: "bullets"; items: readonly string[] };

/** A section's clauses numbered 6.1, 6.2… (lists aren't numbered), as on the page and in print. */
export function numberedClauses(section: LegalSection, sectionNumber: number): NumberedClause[] {
  let count = 0;
  return section.clauses.map((clause) => {
    if (typeof clause !== "string") return { kind: "bullets", items: clause.bullets };
    count += 1;
    return { kind: "clause", number: `${sectionNumber}.${count}`, text: clause };
  });
}

/** Every text in a document, for checks: the intro lines, headings, clauses and list items. */
export function legalTexts(doc: LegalDoc): string[] {
  return [
    doc.title,
    ...legalIntro(),
    ...doc.sections.flatMap((s) => [
      s.heading,
      ...s.clauses.flatMap((c) => (typeof c === "string" ? [c] : c.bullets)),
    ]),
  ];
}

# Roadmap

Product scope: `docs/product-scope.md` (v1.6). Built in stages; each stage is checked before the next.

- [x] Moved off Lovable (11 Dec 2026, `docs/move-plan.md`): the app runs on Cloudflare Workers, the database and sign-in on Supabase in Sydney, and texts go straight to Mobile Message with the account's own API login. Images are real files in the code. Going live needs the steps in the README.
- [x] Stage 1 — accounts, setup steps, the six screens saving real data, manual bookings, attendance and ratings, shared traffic lights, client filters and groups, home-screen install.
- [x] Without the AI or real texting: booking texts from the booking card (ask to confirm, arrival details, running late, ready), approvals with the PayID deposit request and Deposit received, bulk messages with the sign-off and STOP wording, opt-out switch per client, I'm Safe check-in and panic button on outcalls, credit warnings on Home. Texts are saved in the conversation as "Not sent" until a number is connected.
- [x] Services builder (scope section 4.4): the optional-but-recommended note; services built from the list of 60 services and acronyms, as included or extras, or the user's own items (blocked words refused, no-protection matches flagged); lengths with separate incall and outcall prices; copy from another service; fees per booking or per 15 minutes; who I see; a state on each Calendar location and a home state. Bookings take the service, extras, fees, total and state, and items without protection are left out in the ACT. Database change: `drizzle/migrations/0005_services_builder.sql`.
- [ ] Fees per distance band (scope 4.4.3) — waits until outcall addresses have distances.
- [ ] The AI assistant (replies, "Test it", disclosure rules, spam handling, text-your-AI with YES and PIN, the Me conversation, Tidy and voice-to-text) — on hold: the user will connect the AI features themselves later (10 Dec 2026). For services (scope 4.4.2) it should use `matchItems`, `offerFor` and `parseWhoISee` in `src/lib/service-rules.ts`.
- [ ] Automatic sending that needs real texting: reminders at 1 hour and 30 minutes on their own, arrival reply to "I'm here", STOP and YES replies, the emergency contact's texts (one-time explainer, missed check-in, panic), alerts to the primary mobile, push notifications.
- [x] Numbers: a Mobile Message dedicated number is ordered when someone finishes setup, with 1,000 credits for 7 days. Needs purchases switched on for the API key and the free dedicated number claimed in Mobile Message.
- [ ] When payments are added, issue the number only after the $200 is paid (user decision, 10 Dec 2026), not at the end of setup.
- [x] Sending typed texts through Mobile Message: texts from a conversation and the booking card go out as SMS from the account's number and use its credits; refused or failed texts give the credits back. Untested with a real number.
- [x] Replies sent to a Bookaah number show in the conversation (new senders become clients), STOP opts the client out of bulk messages, and bulk messages send through Mobile Message with the compulsory sign-off. Untested with a real number; replies need the Mobile Message webhook signing secret saved.
- [ ] Delivery receipts, safety alert texts, and opting back in on YES (belongs with the AI flow that asks the question).
- [ ] Payments ($200 sign-up, $100 top-up, auto top-up, credit warnings) — waits on the high-risk merchant account.
- [ ] Sneak peek demo video on the website hero (scope section 17) — waits on the MP4 from the user.
- [ ] Privacy policy, terms and the client record review process — wait on the lawyer's wording.
- [ ] Footer links on the website still lead nowhere.

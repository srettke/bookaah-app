# Rules for anyone working on Bookaah (Claude, Grok or a developer)

Bookaah is an SMS booking assistant for independent sex workers in Australia. The agreed scope is
`docs/product-scope.md` (v1.6). Build to it section by section and keep `roadmap.md` in step.

## Where it runs

- **App and website:** Cloudflare Workers, Worker name `bookaah-app`. `vite.config.ts` builds
  TanStack Start with nitro's `cloudflare-module` preset; `bun run build` writes the Worker to
  `.output/`, and `wrangler deploy` (or Cloudflare's GitHub builds) deploys it. Worker settings
  are in `wrangler.jsonc`, which the build merges into the deploy config. Why: the move off
  Lovable (`docs/move-plan.md`) kept the same build target, so little code changed.
- **Address:** `https://bookaah.com` (11 Dec 2026): bookaah.com's DNS is on Cloudflare (registrar
  still GoDaddy), with `bookaah.com` and `www.bookaah.com` as the Worker's custom domains and a
  redirect rule sending www to bookaah.com. The Microsoft 365 email records (MX, SPF, DMARC, DKIM,
  autodiscover and the Teams/Skype ones) are DNS only; leave them unproxied. Supabase's Site URL is
  bookaah.com. `bookaah-app.sam-dc4.workers.dev` stays on because the two calls that other
  services make to the app use it: Mobile Message's reply webhook and Supabase's Send SMS hook.
  Why: a service can keep an old address for a domain for up to two days after its DNS moves
  (Supabase's sign-in codes failed that way on 11 Dec 2026), and the workers.dev address never
  moves.
- **Database and sign-in:** Supabase, Sydney region. Why: data stays in Australia (scope 15).
- **Texts:** Mobile Message, called directly at `https://api.mobilemessage.com.au` with basic
  auth from `MOBILE_MESSAGE_API_USERNAME` and `MOBILE_MESSAGE_API_PASSWORD`
  (`src/lib/mobile-message.server.ts`). Server code only.
- Don't add Lovable packages or Lovable-hosted assets back in. Why: Lovable's rules don't allow
  this product, and it was moved off Lovable on 11 December 2026.

## Settings and secrets

- Public values, needed at build time: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`
  (Cloudflare: Settings › Build › Build variables and secrets; locally: `.env`). The build copies
  them into the Worker as `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`.
- Secrets, needed at run time, set as Worker secrets in Cloudflare (Settings › Variables and
  Secrets): `SUPABASE_SERVICE_ROLE_KEY`, `MOBILE_MESSAGE_API_USERNAME`,
  `MOBILE_MESSAGE_API_PASSWORD`, `MOBILE_MESSAGE_WEBHOOK_SECRET`, `SUPABASE_SEND_SMS_HOOK_SECRET`,
  `XAI_API_KEY` (Grok), `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` (payments; a test key,
  sk_test_…, takes no real money, and with no key payments are off). Plain variables there too: `OTP_SENDER`, the Mobile Message number sign-in
  codes come from, and optionally `XAI_MODEL`, the Grok model (default `grok-4.7`).
- Never commit `.env` or any secret, and never ask the owner to paste a secret into a chat.
  `.env.example` lists every setting.
- Keep this repository private.

## Database changes

- Add a new numbered SQL file to `drizzle/migrations/` (the next is `0033_…`). Never edit one
  that has already run.
- Run `bun run db:setup-sql` so `supabase/setup.sql` (the whole database in one file, for a new
  Supabase project) includes it. A test fails if you forget.
- Run the new file once in the Supabase SQL editor, and say so in your summary.
- Every table has row-level security; new tables need policies that limit rows to their owner.
- New tables get no privileges by default in this Supabase project (since 0010): in the same
  migration, grant `SELECT, INSERT, UPDATE, DELETE` to `service_role`, and to `authenticated` when
  the browser reads it under its policies. `src/test/migrations.test.ts` checks. Why: the push
  tables (0010) had none, so notifications could never be turned on (fixed in 0012).
- Keep `src/integrations/supabase/types.ts` in step with the database: regenerate it with the
  Supabase CLI (`supabase gen types typescript`) when it's linked, or edit it by hand in the same
  shape.

## Checks before you push

`bun run typecheck`, `bun run test` and `bun run build` must all pass.

## Project rules

- Marketing page sections live in `src/components/site/`, one file per section, composed by
  `BookaahPage.tsx`. Why: the page was imported from a single HTML file and is edited section by
  section.
- The Terms, Privacy Policy and guarantee terms are one copy of text, `src/lib/legal.ts`, shown at
  `/terms`, `/privacy` and `/guarantee-terms` by `src/components/site/LegalPage.tsx`, and checked by
  `src/test/legal.test.ts` (no blanks left, a valid ABN, every link goes somewhere). When the text
  changes, update `LEGAL_UPDATED` and give the owner new Word and PDF copies made from the same file.
  Links from inside the app open in the browser (`src/components/app/legal-links.tsx`). Why: the
  website and the copies the owner signs off must never differ, and the Home Screen app has no back
  button.
- Brand colours are the `--bk-*` variables in `src/styles.css`; components reference them with
  `var(--bk-…)`, never raw hex. Why: one place to change the palette.
- The website's video ("Just text Jess", owner's request, 12 Dec 2026) is `public/media/just-text-jess.mp4`
  with its first frame `just-text-jess.jpg` beside it, shown in a phone by `src/components/site/Watch.tsx`
  (poster and play button; it plays on the page). The page plays it from
  `/api/public/video/just-text-jess` (`src/lib/site-video.server.ts`, ranges read by
  `src/lib/byte-range.ts`), never from the static file. Keep the file under 25 MiB (Cloudflare's limit).
  Why: Cloudflare's static files ignore byte ranges, and iPhones won't play a video without them.
- Images are real files: imported ones in `src/assets/` (logo and mark), fixed-address ones in
  `public/` (favicon, and the app icons in `public/icons/`). Why: nothing depends on Lovable.
- App screens live under `src/routes/_authenticated/app/`, setup at `/setup`, sign-in at `/auth`;
  shared app pieces in `src/components/app/`. The marketing site stays in `src/components/site/`.
  Why: keeps the public site and the signed-in app apart.
- Screens read and write through the hooks in `src/hooks/use-app-data.ts` (browser client,
  row-level security); saves go through `useSave`. Why: one place for queries, cache keys and
  error messages.
- Business rules are pure functions in `src/lib/` (`credits.ts`, `traffic-light.ts`, `phone.ts`,
  `format.ts`) with tests in `src/test/rules.test.ts`. Why: the rules come from the scope and must
  stay testable.
- Number, credits and plan dates live in `accounts`, which the browser can read but never write;
  only server code changes them. Why: users must not be able to grant themselves credits.
- Other providers' data is never read from the browser: the network colour comes from
  `getNetworkColours`, which returns colours only. Why: the shared history is colour-only by
  design.
- Ratings any time (owner's request, 12 Dec 2026): she can rate any number that has texted her
  (green, orange, red, or grey for "not sure"), one rating per provider per number, changeable
  (`client_ratings`; the insert policy checks the number has texted her). `provider_ratings` takes
  each provider's rating, else their latest booking rating, and feeds `network_stats`' rating
  signals and `rating_counts` (counts by colour only, via `getRatingCounts`). `ratingSummary` shows
  the average and "Mixed ratings" when no colour has 60% of at least 3. Booking history still needs
  3 bookings from 2 providers before a colour shows. `ClientRating` is in each conversation and
  the client sheet.
- Services (scope 4.4): the built-in list is `src/lib/service-list.ts` (keys are stored in the
  database, so never change or reuse one), with the blocked words and the states where items
  without protection are switched off (`NO_PROTECTION_BLOCKED_STATES`). Totals, matching, offers
  and own-item checks are pure functions in `src/lib/service-rules.ts`, tested in
  `src/test/services.test.ts`. Why: the AI must answer from exactly the same rules the screens use.
- Extras are set inside each service (owner's request, 12 Dec 2026): in the service builder each
  item is ticked Included or Extra (`ItemChoices`, `src/components/app/item-choices.tsx`), and an
  extra gets its price for that service (`service_items.kind = 'extra'`, `serviceExtras`,
  `bookableExtras`). A new service started from another shows that one's extras first,
  highlighted with their old price, to tick Included or Extra again. There's no shared Extras box:
  0023 copied `profiles.extras` into each service, and nothing reads that column now.
- Each client has a place (`clients.location`), shown after the name in Messages ("Simon – Perth")
  and changeable on the client sheet. A new client is tagged by the `clients_tag_location` trigger
  (0024) with where she's working that day in her local date: a Calendar location, else her home
  city (`working_place`, `local_day`). Group texts by place use it. Why: one place per client,
  set the moment they first text, so "text my Melbourne clients" works without tagging by hand.
- Importing clients (owner's request, 12 Dec 2026): Clients › Import (`/app/clients/import`,
  `src/routes/_authenticated/app/clients_.import.tsx`) takes a contacts file (.vcf), an Android
  "SMS Backup & Restore" file (.xml, read in pieces by `TextBackupReader`, as picture messages make
  it huge) and screenshots, read by Grok through `readScreenshots` (`src/lib/client-import.functions.ts`;
  pictures shrunk on the phone, never kept). Reading, merging and leaving out her own numbers and
  clients she has are pure functions in `src/lib/client-import.ts` (tests: `client-import.test.ts`).
  She picks who to import and where they are; rows go in with `upsert(..., ignoreDuplicates)` on
  `(user_id, phone)`, so nothing she has changes and nothing is texted. Why: phones don't let a web
  app read texts, so the import has to come from a file or a picture she chooses.
- Payments (owner's request, 12 Dec 2026) are Stripe, called with plain fetch from
  `src/lib/payments.server.ts` (server only): a Checkout page for the sign-up (`SIGNUP_PACK`: $129
  for her number and 250 credits, shown as valued at $249, owner's decision 14 Dec 2026) or a top-up of any pack (`startCheckout`), which saves her card. Packs (owner's
  decision, 13 Dec 2026) are `PACKS`: $200 for 1,000 (20c), $100 for 400 (25c), $30 for 100 (30c);
  each payment row keeps its `credits`, added the moment it's paid, sign-up included. Credits never
  expire (they did after 7 days until 13 Dec 2026; `period_ends_at` is unused). Auto top-up charges
  that card for her chosen pack (`profiles.auto_topup_pack`) from the every-minute job
  (`runAutoTopups`, before the credit warnings) at 100 credits (`autoTopupDue`), waiting a day after
  a decline. Credit warnings are at 100 credits and out, each once until a top-up. Prices,
  what Stripe is asked for and the webhook signature check are pure, in `src/lib/payments.ts`
  (tests: `payments.test.ts`). A payment is applied once by `apply_payment` (0025), from the webhook
  (`src/routes/api/public/stripe.webhook.ts`, signed with `STRIPE_WEBHOOK_SECRET`, at the workers.dev
  address) or when she's back in the app (`confirmCheckout`), whichever is first. With payments on,
  a new number comes only after the $200 (`activateNumber` answers `unpaid`). Bookaah never sees card
  numbers. Why: card money must never be taken or credited twice, and a page she closes early
  must still count once it's paid.
  Live prices since 12 Dec 2026 (`PAYMENT_TRIAL = false`). For testing, `PAYMENT_TRIAL = true` in
  `src/lib/payments.ts` makes every pack a tenth of its price ($20 to start), and a paid sign-up gets its credits and 7 days without a
  number (`ISSUE_NUMBERS`), so testing doesn't buy $110 numbers. Every price on screen comes from
  those constants. Set it to false for the real prices and real numbers.
- The owner's Sales area (owner's request, 12 Dec 2026): `/app/sales`, shown only to the mobiles in
  `SALES_ADMIN_MOBILES`, and every server fn in `src/lib/sales.functions.ts` checks that first
  (`isSalesAdmin`). Leads (workers who agreed to hear about Bookaah; `source` keeps where they agreed)
  are in `sales_leads`/`sales_messages` (0026, no browser access). First messages go one a minute from
  `SALES_NUMBER` (0420 166 231) through Mobile Message, paid from its balance, not provider credits;
  texts to that number are routed to `receiveSalesText` by the inbound route before `receive_text`.
  The sales AI (Grok, `salesPrompt`, tool `sales_reply`, facts and prices from `salesFacts`) answers
  replies from the every-minute job (`runSales`), hands over to Sam (push) when asked for a person,
  upset or unsure, closes politely when they're not interested, and never texts after STOP. Pure parts
  in `src/lib/sales.ts` (tests: `sales.test.ts`). Why: the owner can work a long consented list
  without the texts or conversations mixing with any provider's.
- Sales follow-ups and personal links (owner's request, 13 Dec 2026, migration 0029): each lead has a
  `code`, the last 4 digits of her mobile (a letter added if taken; `new_lead_code`, set by a trigger),
  and her first message carries `bookaah.com/j/<code>` (`withPersonalLink`, at queue time). The
  `/j/$code` route (`src/routes/j.$code.ts`) records `clicked_at`, leaves the `bk_lead` cookie for 30
  days and opens the home page; once she's signed in, `claimLeadCode` links the lead to her account,
  whatever number she used. `refresh_sales_signups` (every minute) links leads by mobile, marks them
  signed up and copies `paid_at`. Leads still `sent` 3 days on get one `FOLLOW_UP_MESSAGE`
  (`followed_up_at`). People who registered but haven't paid get nudges at 2 hours, 24 hours and
  3 days (`src/lib/signup-nudges.ts`, claimed on `accounts.nudges_sent`), from the sales number, in a
  Sales conversation, on time day or night (owner's decision, 13 Dec 2026), never after STOP. Every sales text keeps to 2
  SMS parts (306 characters) with the longest code; tests check it. Sales first messages go all at
  once (`SALES_PER_MINUTE`), and the sales assistant never names anyone at Bookaah.
  The video (owner's request, 13 Dec 2026, migration 0030): `/watch` plays it first
  (`WatchPage`); `/v/$code` records `video_clicked_at` (and `clicked_at`), leaves the same cookie
  and opens `/watch`. Leads still `sent` 24 hours on get one `videoMessage` (`video_sent_at`), the
  2-hour unpaid nudge carries the video link, and the sales assistant puts it in its replies.
- Texts to customers as they get going (owner's register, 13 Dec 2026, migration 0031): straight
  after the sign-up is paid, a text linking `bookaah.com/start` (`StartPage`, the steps from getting
  the number to topping up); then, from the 5-minute run of `runOnboarding`
  (`src/lib/onboarding.server.ts`): a day after her number, reminders to put it on her ads, switch
  her assistant on and add the Home Screen app (each only if not done); her assistant's first
  booking; day-3 tips for what she hasn't done; day-7 results; day-8 invite link (if she's had a
  booking); "we miss you" 1, 3 and 7 days after her credits run out (`out_of_credits_at`); and a
  nudge after 3 days without opening Bookaah (`profiles.last_seen_at`). Rules and words are pure in
  `src/lib/onboarding.ts` (tests: `onboarding.test.ts`); each is claimed once in
  `accounts.onboard_sent` (`claim_onboard`). From the sales number, paid by Bookaah, in her Sales
  conversation, at any hour (owner's decision), at most one a day (the first booking aside), and no STOP line,
  as she's registered (owner's decision; the unpaid nudges likewise), though a STOP reply is honoured.
- Numbers that didn't come through (owner's request, 13 Dec 2026): Sales shows "Paid, waiting for a
  number" (`customersWaiting`) with an Issue number button per customer (`issueNumberFor`), which
  runs the same claimed order as after payment. Whenever a number comes through (after payment,
  `activateNumber` or that button), `numberIssued` sends the welcome text from her number and
  `numberReadyText` from the sales number (once, `onboard_sent.number_ready`). There's no automatic
  retry: a number costs money, so a person taps for each one.
- Sales report (owner's request, 13 Dec 2026): `/app/sales/report`
  (`src/routes/_authenticated/app/sales_.report.tsx`, server fn `salesReport`, owner only): everyone
  who has registered, whether they've set up and paid, the number issued, credits and whether they
  came from our texts, with totals and a spreadsheet (CSV) download. Each customer with a number
  has "Text her as <assistant>" (`textAsAssistant`): sent from her Bookaah number through her Me
  conversation (`textHer`), using her credits; it starts with a request for her profile link if
  she hasn't added one (owner's request, 14 Dec 2026).
- Her profile link (owner's request, 14 Dec 2026): her assistant sends clients her ad link when
  they ask for more info or photos. Without one, it texts her from her Bookaah number (`textHer`,
  her credits): once when her number is ready (`onboard_sent.link_ask`, in `runOnboarding`), and
  at most once a day when a client asks for photos (`asksForPhotos`, `onboard_sent.photos_asked:<day>`,
  in the reply flow before Grok). A link she texts her assistant is saved as her profile link
  (`readProfileLink`, before Grok in `answerOwner`); a reply to the ask without one gets how to copy
  it, once (`link_how`). Group texts turn "Add my profile link" on by default and nudge her to add
  one. Words and the rules are pure in `src/lib/profile-link-ask.ts`.
- Offering to block a client (owner's request, 16 Dec 2026): a one-off only, not a rule. Amber's
  assistant asks her once whether to block the client ending 089 and rate them red (`runBlockAsks`,
  `onboard_sent.block_ask:<client id>`). Her BLOCK (or yes, when no PIN change is waiting) blocks
  the client, switches its AI off and rates it red (`blockFromReply`, before Grok in `answerOwner`).
  Don't make it automatic unless the owner asks.
- Checking her assistant's replies (owner's request, 20 Dec 2026, migration 0032): Home shows
  "Check N of <assistant>'s replies" (`ReviewCard`, at most once a day per phone, "Not today" hides it)
  when there are replies worth checking: up to 3 from different clients in the last 7 days, never
  checked before, only replies Grok wrote (`messages.from_grok`, set in `carryOut`), picked in this
  order: she texted the client herself within 6 hours, a hand-over, the client went quiet for 12
  hours, then at most one that booked (`pickForReview`). `/app/review` shows one at a time: Good, or
  "I'd say…" with the reply ready to edit (her signature taken off, `unsigned`). Conversations have
  "Not how I'd say it" under each Grok reply (`FeedbackSheet`). Feedback is `reply_feedback`, her own
  rows only; `afterFeedback` keeps her newest 10 (`MAX_LEARNED`) and has Grok rewrite her style note
  (`profiles.style_note`) at the end of a check, or every 3 corrections otherwise. Her assistant gets
  the note and those examples in its instructions (`learned`, `styleNote`), with a line that they're
  style, not facts. Settings › Tone of voice › "What <assistant> has learned" shows and edits the note
  and deletes examples. Pure parts: `src/lib/reply-review.ts` (tests: `reply-review.test.ts`). Why:
  feedback must only ever change her own assistant; nothing is shared between providers.
- Invite a friend (owner's request, 13 Dec 2026): each account's `referral_code` (last 4 digits of
  her mobile, `referral_code_for`) makes `bookaah.com/r/<code>` (`src/routes/r.$code.ts`, cookie
  `bk_ref`), claimed after sign-in by `claimReferral` into `accounts.referred_by` (never herself,
  only before she's paid). When the friend's sign-up is paid, `apply_payment` adds 250 credits to the
  referrer once (`referral_credited_at`) and `textReferrer` tells her. Her link is in Settings ›
  Billing. Pure parts: `src/lib/referrals.ts`.
- Emails to the owner (owner's request, 13 Dec 2026): info@bookaah.com gets one email when someone
  new puts their mobile in (the Send SMS hook, `isNewSignup`: number not yet confirmed and
  `app_metadata.signup_emailed` not set, which `markSignupEmailed` then sets) and one when a sign-up
  is paid (`emailOwnerPaid`, after `apply_payment` answers `signup`), and one when a customer's
  assistant makes her first booking (`firstBookingEmail`, sent with the first-booking text in
  `runOnboarding`; owner's request, 14 Dec 2026). Wording is pure in
  `src/lib/owner-email.ts` (tests: `owner-email.test.ts`); sending is the Worker's `OWNER_EMAIL`
  binding (Cloudflare Email Service, `wrangler.jsonc`), from notifications@mail.bookaah.com. Needs
  the mail.bookaah.com subdomain onboarded in Email Sending (never the root: its DMARC is Microsoft 365's) and, on Workers Free, info@bookaah.com as a verified
  destination address. A failed email is logged and never holds up the code or the payment.
- Phone numbers are stored as `+614XXXXXXXX`; money as integer cents. Why: one format for matching
  numbers across providers and no rounding errors.
- Speed and the iPhone's edges (owner's report, 13 Dec 2026): the `_authenticated` guard reads the
  session on the phone (`getSession`), and `/app` checks setup once per user, because both run before
  every screen change and a round trip to Sydney each time made tabs slow. Queries are fresh for 20
  seconds by default (`src/router.tsx`) and routes preload on touch. The viewport is
  `viewport-fit=cover`, so anything pinned to the top or bottom of the app adds
  `env(safe-area-inset-*)`. Why: without it the iPhone's home bar sat over the tab bar.
- The installable app is `public/manifest.webmanifest` plus `public/sw.js`, a service worker that
  only shows push notifications, sets the number on the app icon and opens the tapped screen. It
  caches nothing. Why: offline was not asked for, and notifications need a service worker.
- Straight after setup, before the welcome tour, the app shows how to put Bookaah on the Home
  Screen for the phone in hand (`src/components/app/install-guide.tsx`, platform rules in
  `src/lib/install.ts`), and opens it each time Bookaah is opened in a browser until they say it's
  done; Home keeps a reminder, and the Home Screen app asks once to turn notifications on. Why:
  notifications and the icon's number only work from the Home Screen (owner's request, 12 Dec
  2026).
- While Bookaah is open in a phone's browser (not the Home Screen app), a pink banner sits at the
  top of every app screen (`HomeScreenBanner`) and opens the Home Screen guide; if she's said it's
  done, it tells her to open it from the icon instead. Why: notifications only reach the Home
  Screen app, and they're how she hears about clients (owner's request, 12 Dec 2026).
- Notifications (scope 14) are Web Push: VAPID signing and RFC 8291 encryption in plain WebCrypto
  (`src/lib/web-push.ts`, tested against the RFC's example), sending in `src/lib/push.server.ts`
  (subscriptions a push service calls gone are deleted), server fns in `src/lib/push.functions.ts`,
  turning them on per phone in `src/hooks/use-push.ts`. Pushes go only to the phone makers' push
  services (`pushEndpointOk`). The signing key is made by the server on first use and kept in
  `server_keys`, which has no policies. Why: no one has to copy a private key between sites.
- Notifications can be switched off altogether (owner's request, 12 Dec 2026): a switch beside the
  assistant's on Home and at the top of Settings' alerts, kept as `paused` in `profiles.notifications`
  (`notificationsPaused`, `withNotifications`, which every save of that JSON must use). While off,
  `pushToUser` sends nothing (except a test she asks for) and the app clears the icon number; texts
  to her mobile still go (bookings, hand-overs, and `alertHer`'s text fallback). Why: she can stop
  her phone buzzing while her assistant works, and still hear about bookings.
- What a notification says comes from `src/lib/notify.ts` and the provider's `notify_preview`,
  which starts at 'private' (just "New text"). The icon number is `badge_count` (unread client
  texts plus booking requests waiting for an OK); opening a conversation marks it read
  (`mark_read`). Why: a locked phone shows notifications to anyone holding it.
- New client texts notify by push only, never by a text to the provider's mobile. Other alerts
  (owner's decision, 11 Dec 2026): a push when she has notifications on, otherwise a text to her
  primary mobile for 1 credit; that text fallback isn't built yet. Bookings the AI makes or holds
  for her OK are always texted to her primary mobile as well (owner's request, 12 Dec 2026): who,
  when, what and the price, that it's in her calendar, why one is waiting for her OK (rated orange or
  red, or outside her hours: `heldBecause`), and, when the AI stops after booking, that it now only
  handles that booking (13 Dec 2026)
  (`bookingAlertText` in `src/lib/ai-reply.ts`), and so is every hand-over, when the AI is stuck
  with a client and stops for them (`stuckText`, switch `STUCK_TEXTS_ON`). `textHer` (`src/lib/me.server.ts`) sends them from her Bookaah
  number through her Me conversation (`clients.is_me`, pinned in Messages at `/app/messages/me`,
  left out of `useClients`, so never in client lists or bulk sends, and left out of the icon
  number, unread counts and new-text pushes), so they take credits through `deliverTextFor`;
  switch `BOOKING_TEXTS_ON`. Why:
  incoming texts are free, a push costs nothing, and a booking is worth a text.
- Outgoing texts are rows in `messages` with `delivery = 'waiting'`, written through `useSendText`
  (or the bulk screen); the only code that sends an SMS is `deliverTextFor` in
  `src/lib/sending.server.ts` (server fn `deliverText`), which claims the row and its credits in
  the database (`claim_text_send`), sends with the message id as idempotency key, then settles or
  refunds (`settle_text_send`). Why: a text must never be charged or sent twice, and credits
  change only on the server.
- Templates: the set ones are `TEMPLATE_FIELDS`; her own named ones are kept in the same
  `profiles.templates` JSON under `custom` (`parseCustomTemplates`), and `allTemplates` lists both
  for the Add menu (`src/components/app/add-to-text.tsx`) and the assistant on her phone. Code that
  saves `templates` must keep `custom`. Why: no table needed, and one list everywhere.
- Booking texts on the clock (owner's rules, 12 Dec 2026) run every minute whether the assistant
  is on or off for clients: `jobsDue` in `src/lib/booking-jobs.ts`, sent by `runBookingJobs` in
  `src/lib/booking-jobs.server.ts` (each claimed by its `bookings.*_sent_at`/`*_at` column first):
  "just confirming our 1pm?" an hour before, a reminder at 30 minutes, a not-confirmed alert to her at
  15, and "did they show / rate them" after. A client's YES (`answerConfirmation`, read before any AI
  reply) marks it confirmed, texts her and sends her Arrival template; a confirmed incall with no
  Arrival template texts her to send directions instead (owner's request, 13 Dec 2026). Credit
  warnings at 100 credits and out (`runCreditWarnings`, `accounts.warned`). Alerts go by push when one
  reaches her, otherwise as a text (`alertHer`, switch `ALERT_SMS_ON`). Why: confirmations protect
  her from no-shows, and they're about bookings already made.
- Deposits (owner's request, 12 Dec 2026): Settings › Deposits keeps her PayID and rules
  (`profiles.payid`, `payid_name`, `deposit_rules`; `src/lib/deposits.ts`): every booking,
  outcalls, over a price, or clients of a colour, in $ or % each; the largest matching rule wins.
  An AI booking that matches is held as pending with `deposit_cents`, the client is texted her
  PayID, and she's told; when they say it's paid (`answerDeposit`) she's asked to check her bank.
  Bookings waiting for her OK can be answered from her phone with ACCEPT, DECLINE or DEPOSIT
  (`readApproval`, `answerApproval`, the most recent pending booking). Bookaah never handles money.
- After the AI books a client and stops (`ai_stops_after_booking`), `clients.ai_booking_only` keeps it
  handling only that client's booking: change (`checkMove`: same length, inside her hours, no clash),
  cancel, or arriving; anything else gets action `quiet` and is hers. She's texted each change
  (`clientChangedText`). A hand-over, or her switching the conversation's AI, clears it.
- Clock-based booking rules (prompts, reminders, I'm Safe) are in `src/lib/booking-rules.ts`, set
  texts in `src/lib/texts.ts`, bulk rules in `src/lib/bulk.ts`, client filters in
  `src/lib/client-filters.ts`. Why: the Clients and bulk screens must filter identically, and
  automation added later must reuse the same rules.
- Numbers are ordered only by `orderNumberFor` in `src/lib/number.server.ts` (called from
  `activateNumber`), which claims the order in the database first and reuses its idempotency key;
  reading the supplier's answer is `orderOutcome` in `src/lib/number-order.ts`. Why: a number
  costs money, so an order must never run twice or from the browser.
- Whether texts really go out is decided only by the switches in `src/lib/sending.ts`
  (`SENDING_ON` with `canText(account)` for typed texts, `BULK_SENDING_ON`, `ALERT_TEXTS_ON`);
  screens never infer it from having a number. Why: each kind of text is connected separately, and
  the app must not claim a text was sent.
- Replies arrive only at `src/routes/api/public/mobile-message.inbound.ts`, which accepts a call
  only with a valid Mobile Message signature (`signatureOk`, secret
  `MOBILE_MESSAGE_WEBHOOK_SECRET`) and saves it through the `receive_text` database function;
  reading the notice and the STOP rule are in `src/lib/replies.ts`. Why: the address is public, so
  an unsigned call must never write a message or opt a client out.
- Bulk texts go through `deliverBulk` (a few ids per call, looped by the bulk screen), which
  refuses opted-out clients; single texts ignore opt-out and the supplier's own opt-out list. Why:
  STOP stops promotional messages only, booking texts still go.
- Sign-in is by mobile and a texted 6-digit code, with no passwords and no email (owner's
  decision, 11 Dec 2026). The screen is `src/components/app/phone-sign-in.tsx` (Supabase phone OTP:
  `signInWithOtp`, then `verifyOtp` type `sms`). Supabase's Send SMS hook calls
  `src/routes/api/public/supabase.send-sms.ts`, which accepts only calls signed with
  `SUPABASE_SEND_SMS_HOOK_SECRET` (`hookSignatureOk` in `src/lib/sms-hook.ts`, Standard Webhooks)
  and texts only Australian mobiles. The sign-in number is the profile's primary mobile, shown
  read-only in Settings. Why: the people using Bookaah live on their phones, and that number can
  give the assistant commands, so it must be proven theirs.
- Words in the app and site: it's all "your assistant" / "your personal assistant" (named, e.g.
  Jess), never "booking agent" (owner's decision, 12 Dec 2026). The Home switch turns her replies
  to clients on and off; she always answers texts from the provider's own phone. Setup and Settings
  say the menu, tone and hours are what she uses to keep booking while the provider isn't working.
- New accounts start with the assistant switched off (`profiles.ai_on` defaults to false since
  0016, owner's decision, 12 Dec 2026); setup's last step and Home tell her client texts come as
  notifications until she turns it on. Why: she should see how it works before it texts clients.
- The AI assistant (scope 5 and 6) is Grok, called only from server code
  (`src/lib/grok.server.ts`). A client's text sets `clients.ai_due_at` (`scheduleReply`); the
  every-minute cron (`triggers` in `wrangler.jsonc`, `src/nitro/every-minute.ts`) answers due
  conversations (`runDueReplies` in `src/lib/ai-reply.server.ts`), claiming each one first. What
  Grok is told, its one tool (`respond`) and every check on its answer are pure functions in
  `src/lib/ai-reply.ts`, with free times in `src/lib/availability.ts` and time zones in
  `src/lib/zoned-time.ts` (tests: `src/test/ai-reply.test.ts`). Every time the AI offers or books
  is local time where she works that day: her usual zone is the state she's based in (setup step 1
  and Settings › Where you're based, `BaseSection`), else the zone the app saved from her phone,
  else Sydney's; a Calendar location (a tour) with a state switches the zone for its days (`zoneOn`,
  `zoneOf`). On days without a tour, the AI gives her usual location in her words (`location_text`, never her exact address; else `home_city`) when asked where she is, and each Calendar working day shows it with "Change for this day" (a one-day location).
  Extras the client agrees to are priced from the chosen service's extras (`chosenExtras`); one that
  isn't offered with that service stops the booking. There's no cap on replies; it only stops when a bot keeps sending the same
  text (`isLooping`, last 4 texts in the same). It greets, asks how they are or thanks them only in its first reply
  (or after a day without one), and `withoutRepeatedOpening` drops any opening sentence that repeats
  one of her side's last 3 texts from the last day (owner's request, 20 Dec 2026). Grok never books by itself: a
  booking is made only if `checkBooking` passes; orange and red clients and times outside her
  hours are held as pending; a booking that doesn't check out gets "I'll get back to you shortly"
  and a hand-over. Replies are texted through `deliverTextFor` like any other text. The AI never
  denies being an AI when sincerely asked (scope 6). Settings › Try your AI shows a reply without
  sending anything. There is one AI path: never reply from the inbound route itself (Workers stop
  unfinished work once the response is sent, so a delayed reply there never goes, and a second path
  would text clients twice). Why: the AI must answer from the same rules as the screens, a text must
  never be charged twice, and she must be able to try it safely.
- Her own phone talks to the assistant (scope 7; owner's request, 12 Dec 2026). Texts from her
  primary mobile are answered as her assistant, never as a client, even while it's off for
  clients: `scheduleReply` routes them before any other check, and the every-minute job calls
  `answerOwner` (`src/lib/owner-assistant.server.ts`) for her Me conversation. What Grok is told,
  its tool (`assist`), the checks on each change, reading YES/NO/PIN and the wording of every reply
  are pure functions in `src/lib/owner-assistant.ts` (tests: `src/test/owner-assistant.test.ts`).
  Everyday changes happen straight away (owner's decision, 12 Dec 2026): hours, days off, adding,
  moving or cancelling one booking, texting one client. She's told what was done, in words worked
  out from what was checked (never Grok's words), and can reply UNDO for 15 minutes (`undo` on the
  `assistant_actions` row, which only server code writes). A move asks the client first
  (`status = 'asking'`): their reply is read by `answerMoveRequest` before any client AI reply, the
  booking moves only on a yes, and she's told the outcome, or that they didn't answer by
  `expires_at` (`expireMoveRequests`, every minute). Group texts and cancelling more than one
  booking still wait for her YES and 4-digit PIN (`profiles.assistant_pin_hash`, a salted SHA-256,
  set in Settings › Text your assistant), kept for 30 minutes and claimed once; a wrong PIN drops
  the change. Group texts
  follow the bulk rules (opted-out, blocked, spam and red clients left out, the sign-off added, one
  text). Why: a sender number can be faked, and a text to clients can't be taken back.
- The first time she opens Bookaah with her number (on that phone), after the Home Screen guide and
  the tour, a sheet shows the number to put on her ads and recommends switching her assistant on
  while she's not working, with a button that does it (`src/components/app/number-ready.tsx`,
  remembered per phone and number in localStorage), then a "have a go" step: a link that opens her
  Messages app with `TEST_BOOKING_TEXT` ready to send to her Bookaah number. Her assistant reads it
  before Grok (`readTestBooking`), puts a 1-hour test booking on her Me conversation with
  `bookings.demo_until` an hour away (0027), and texts her back; booking texts skip test bookings
  and the every-minute job deletes them at `demo_until`. Owner's request, 12 Dec 2026.
- The welcome text (`welcomeText`, the owner's words) goes once from her Bookaah number to her
  primary mobile as soon as her number is ready: from `activateNumber`, and from the app shell for
  a number that came another way. `profiles.welcome_sent_at` is claimed first, so it never goes
  twice.
- Texts from anything but an Australian mobile (a business name, short code or landline) and
  verification codes (`isCodeText` in `src/lib/replies.ts`) are saved and shown like any text, but
  marked `automated`: the AI is switched off for that sender and never answers. Why: websites such
  as advertising sites text a code to check the number, and she needs to read it, not have the AI
  reply.

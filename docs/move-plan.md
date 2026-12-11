# Bookaah — Moving off Lovable: move plan

Prepared for Sam Rettke · 11 December 2026

## 1. Why Bookaah is moving

- On 11 December 2026, Lovable’s AI refused to update the Bookaah scope to v1.6. It said the request may break its policy on adult and sexual content.
- Lovable’s Platform Rules (updated February 2026) ban explicit sexual-act content and the solicitation or promotion of sexual or escort services. Lovable decides how its rules apply, and it can take down a project or disable the account behind it.
- The same Lovable account runs your other live sites, including Hey Perth Connect, Nobul Savings Prize Draw, The Order Promotions and Sales & Leasing. Bookaah shouldn’t put them at risk.
- **Goal:** Bookaah runs on its own accounts, with providers whose terms allow it, and nothing of Bookaah is left on Lovable.

## 2. Where Bookaah will live

| Part | Today | After the move | Why |
| --- | --- | --- | --- |
| Code | Lovable project, copied to GitHub | A new private GitHub repository, **bookaah-app**, not linked to Lovable | You own the code, and Claude or Grok can work on it. |
| App and website | Lovable hosting | Cloudflare Workers, on your own Cloudflare account | The app is already built to run on Cloudflare Workers, so little changes. |
| Database and sign-in | Lovable Cloud (a Supabase database run by Lovable) | Your own Supabase project in Sydney | Same technology, so the code barely changes, and the data stays in Australia (scope section 15). |
| Texts | Mobile Message, connected through Lovable | Mobile Message, connected directly with your own API login | Same account and same number, 0420 166 231. Only the connection and the reply address change. |
| Images | Stored by Lovable | Stored with the code | They no longer depend on Lovable. |
| Web address | A lovable.app address | Your own domain, e.g. bookaah.com.au | Already in the scope’s next steps. |
| AI replies | On hold | Not part of the move (scope section 15) | Connected later by Claude or Grok. |

## 3. What the providers’ terms say

Checked on 11 December 2026.

| Provider | What its terms say | Use it? |
| --- | --- | --- |
| Lovable | Bans explicit sexual-act content and soliciting or promoting sexual or escort services. | **No.** Leave. |
| Cloudflare (Workers) | Its developer platform terms list child sexual exploitation, human trafficking, unlawful or infringing content, fraud, violence and malware as harmful. Legal adult businesses aren’t mentioned. | **Yes,** for the app and website. Get written confirmation. |
| Supabase | Its acceptable use policy names child sexual abuse material and non-consensual sexual imagery, and bans illegal use. Legal adult businesses aren’t mentioned. | **Yes,** for the database and sign-in. Get written confirmation. |
| DigitalOcean | Its policy (March 2026) bans unlawful pornography, such as abuse material and images shared without consent. Legal adult businesses aren’t mentioned. Has a Sydney region. | **Backup** if Cloudflare says no. |
| Vercel | Bans content or conduct that is offensive, obscene or sexually exploitative. Its staff wouldn’t confirm whether an escort site was allowed. | **No.** |
| Australian web hosts such as Melbourne IT and Digital Pacific | Ban adult material or adult products and services, or need approval first. | **No.** |
| GitHub | Bans pornographic content and graphic depictions of sex acts, including in text. | **Yes,** for the code. Keep the repository private. The services list is plain business data, not graphic content. |

> **Get it in writing.** Cloudflare, Supabase and DigitalOcean are US companies, and each one decides how its own rules apply. Before launch, ask each provider you use to confirm in writing that Bookaah is allowed. Section 16 of the scope already asks for this from the SMS, AI and payment suppliers. A draft email is in Appendix A.

## 4. What it costs

| Item | Cost | Notes |
| --- | --- | --- |
| Cloudflare Workers | Free to set up; paid plan from US$5 a month | Use the paid plan before launch. |
| Supabase | Free to set up; Pro plan from US$25 a month | Free projects pause after a week without use, so move to Pro before launch. |
| GitHub | Free | Private repositories are free. |
| Mobile Message | No change | Same account, same pricing. |
| Domain | Your registrar’s price | Needed anyway (scope section 18). |

That’s about **US$30 a month** once live, plus any usage above what the plans include.

## 5. Step by step

### Phase 1: Set up (you, about an hour)

1. Connect GitHub to Claude in your claude.ai settings, and give the Claude GitHub app access to your Bookaah repository.
2. On GitHub, create a new, empty, private repository called **bookaah-app**, with no README or other files, and give the Claude GitHub app access to it too.
3. Create a Cloudflare account and a Supabase account. Ideally use the Bookaah company’s name and email, as the scope asks for separate supplier accounts (section 16).
4. In Supabase, create a project called **Bookaah** in the **Oceania (Sydney)** region. Keep its database password somewhere safe.
5. Send the email in Appendix A to Cloudflare and Supabase.
6. In Mobile Message, find your API username and password in the API settings. Keep them for Phase 3 and don’t paste them into any chat.

### Phase 2: Move the code (Claude)

7. Copy the code, with its full history, from the Lovable-linked repository into **bookaah-app**. From then on all work happens in bookaah-app, so nothing flows back into Lovable.
8. Replace the parts that only work on Lovable:
  - Lovable’s build kit, replaced with the standard Cloudflare Workers setup.
  - Texts sent through Lovable’s connector, which will go straight to Mobile Message with your API login.
  - Images stored by Lovable, which become image files in the code.
  - Lovable’s error reporting and preview sign-in, which are removed.
9. Add the database setup as one file for Supabase, a settings checklist and a README with the deploy steps. Update the scope in the code to v1.6, the roadmap, and the rules for Claude and Grok (AGENTS.md).
10. Check that the app builds, the tests pass and it runs.

### Phase 3: Go live (together, 30 to 60 minutes)

11. In Supabase, run the database setup file in the SQL editor.
12. In Cloudflare, connect the bookaah-app repository to a new Worker, then add the settings listed in Appendix B. Settings go into Cloudflare only, never into a chat.
13. Sign up on the new app. Then run the one-line update Claude gives you in Supabase, which attaches your number 0420 166 231 and its credits to your new account.
14. In Mobile Message, change the inbound webhook address to the new app’s address (in the README). From then on, replies arrive in the new app.
15. Test it: text the number from your mobile, reply from the app, add a booking and check the calendar.
16. Point your domain at the Worker in Cloudflare.
17. When you’ve exported the sneak peek MP4, Claude adds it to the website.

### Phase 4: Switch Lovable off (after a few days running well)

18. In Lovable, unpublish the Bookaah project, then delete it.
19. Remove the Mobile Message connection from Lovable, so nothing there can send texts from your account.
20. On GitHub, archive the old Lovable-linked repository. Delete it once you’re sure bookaah-app has everything.

## 6. What moves and what doesn’t

Lovable’s database holds test data only: one account (yours), one client, five messages, one service and no bookings.

- **Moves:** your Bookaah number, 0420 166 231, and its credits. The number belongs to your Mobile Message account, not to Lovable.
- **Doesn’t move:** the test client, messages and service. You sign up again on the new app and build your services in the new Services builder.
- You’re the only user, so starting fresh is simpler and safer than copying sign-ins across.

## 7. After the move: working with Claude or Grok

- All work happens in **bookaah-app**. Claude can open it, make changes and save them there, and Grok can work on the same files.
- The scope (docs/product-scope.md) and the roadmap stay with the code, so either one can pick up where the other left off.
- AGENTS.md holds the rules for any AI or developer working on Bookaah.
- Keys and passwords stay in Cloudflare and Supabase settings. Never paste them into Claude or Grok.
- **Next builds:** the Services builder from scope v1.6, then the sneak peek video on the website.

## Appendix A: Email asking for written confirmation

Send it to Cloudflare and Supabase through the support form in each dashboard. Supabase also lists legal@supabase.io as a legal contact. Fill in the parts in brackets.

**Subject:** Please confirm Bookaah is allowed on [Cloudflare Workers / Supabase]

Hello,

I’m the director of [company name], an Australian company building Bookaah, a booking assistant for independent sex workers who operate lawfully in Australian states where sex work is legal. Bookaah gives each worker an Australian mobile number and a web app that answers client text messages, manages their calendar and sends booking reminders.

Bookaah has no explicit images or video and isn’t a public advertising directory. Workers list the services they offer, with prices, as plain text, so the app can answer clients’ questions. Bookaah is only for adult, independent workers operating lawfully, and its terms will prohibit trafficking, coercion and anything involving minors.

We plan to host [the app on Cloudflare Workers / the database and sign-in on Supabase, in the Sydney region]. Please confirm in writing that this use is allowed under your terms, or tell us what would make it acceptable.

Thank you,

Sam Rettke · Director, [company name]

## Appendix B: Settings the app needs

These go into the Worker’s settings in Cloudflare. The README in bookaah-app has the final list and exactly where to find each value.

| Setting | Where it comes from | Secret? |
| --- | --- | --- |
| VITE_SUPABASE_URL<br>SUPABASE_URL | Supabase project settings (the project URL) | No |
| VITE_SUPABASE_PUBLISHABLE_KEY<br>SUPABASE_PUBLISHABLE_KEY | Supabase API keys (the publishable key) | No |
| SUPABASE_SERVICE_ROLE_KEY | Supabase API keys (the secret key) | **Yes** |
| MOBILE_MESSAGE_API_USERNAME | Mobile Message API settings | **Yes** |
| MOBILE_MESSAGE_API_PASSWORD | Mobile Message API settings | **Yes** |
| MOBILE_MESSAGE_WEBHOOK_SECRET | Mobile Message webhook settings (the signing secret) | **Yes** |

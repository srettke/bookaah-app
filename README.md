# Bookaah

Bookaah gives independent sex workers in Australia a dedicated work number and an SMS booking
assistant. This repository is the marketing website and the app (an installable web app).

**North star:** independent providers fill their calendar with safe, paying clients.
Measured by bookings confirmed each week.

- What to build: [`docs/product-scope.md`](docs/product-scope.md) (scope v1.6)
- What's done and what's next: [`roadmap.md`](roadmap.md)
- Rules for Claude, Grok or any developer: [`AGENTS.md`](AGENTS.md)
- Why and how Bookaah moved off Lovable: [`docs/move-plan.md`](docs/move-plan.md)

Keep this repository private.

## How it fits together

| Part                 | Runs on                                       |
| -------------------- | --------------------------------------------- |
| App and website      | Cloudflare Workers, Worker name `bookaah-app` |
| Database and sign-in | Supabase, Sydney region                       |
| Texts                | Mobile Message, number 0420 166 231           |
| Code                 | This private GitHub repository                |

## Settings

Eight settings, all entered in the Worker's settings in Cloudflare. None go in the code or in a chat.

| Setting                         | Where it goes in Cloudflare                    | Where to find the value                                   | Secret? |
| ------------------------------- | ---------------------------------------------- | --------------------------------------------------------- | ------- |
| `VITE_SUPABASE_URL`             | Settings › Build › Build variables and secrets | Supabase project settings: the project URL                | No      |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Settings › Build › Build variables and secrets | Supabase project settings, API keys: the publishable key  | No      |
| `SUPABASE_SERVICE_ROLE_KEY`     | Settings › Variables and Secrets, type Secret  | Supabase project settings, API keys: the secret key       | **Yes** |
| `MOBILE_MESSAGE_API_USERNAME`   | Settings › Variables and Secrets, type Secret  | Mobile Message: Settings, then API                        | **Yes** |
| `MOBILE_MESSAGE_API_PASSWORD`   | Settings › Variables and Secrets, type Secret  | Mobile Message: Settings, then API                        | **Yes** |
| `MOBILE_MESSAGE_WEBHOOK_SECRET` | Settings › Variables and Secrets, type Secret  | The signing secret on your Mobile Message inbound webhook | **Yes** |
| `SUPABASE_SEND_SMS_HOOK_SECRET` | Settings › Variables and Secrets, type Secret  | Supabase: Authentication › Auth Hooks › Send SMS hook     | **Yes** |
| `OTP_SENDER`                    | Settings › Variables and Secrets, type Text    | The Mobile Message number sign-in codes come from         | No      |
| `XAI_API_KEY`                   | Settings › Variables and Secrets, type Secret  | Grok (console.x.ai): API Keys, the key for the AI replies | **Yes** |
| `XAI_MODEL` (optional)          | Settings › Variables and Secrets, type Text    | Which Grok model answers; leave unset for `grok-4.7`      | No      |

The first two are public: they reach every visitor's browser anyway. The build also gives them to
the server as `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, so you don't enter those.

## Going live for the first time

Every click is in the go-live guide (Word and PDF, 11 December 2026). The order matters:

1. **GitHub.** Put this code in the private repository `bookaah-app`.
2. **Supabase.** Create the project **Bookaah** in **Oceania (Sydney)**: pick that exact region,
   not the general Asia-Pacific one. Keep **Enable Data API** ticked. Run
   [`supabase/setup.sql`](supabase/setup.sql) in the SQL editor. It grants every table to the
   API roles itself, so new projects' "don't expose new tables" default doesn't matter.
3. **Cloudflare.** Workers & Pages › Create application › Import a repository › this repository.
   Name it **bookaah-app** (it must match `wrangler.jsonc`), build command `bun run build`, deploy
   command `npx wrangler deploy`. Add the two build variables, then the four secrets (table
   above). Use the Workers Paid plan.
4. **Mobile Message.** Settings › API: create an API key for Cloudflare. The webhook signing
   secret already exists (the old app used it): reveal it and copy it rather than regenerating.
5. **Supabase sign-in.** Authentication › URL Configuration: Site URL = the app's address, and
   add `https://<the app's address>/**` to the redirect URLs.
6. **Move the number.** Sign up on the new app with an email that's on your Supabase team (the
   built-in sender only emails team members). **Before** "Finish and get my number", run
   [`supabase/move-number.sql`](supabase/move-number.sql). It already holds the old app's
   values. Then finish setup.
7. **Only then** point Mobile Message's inbound webhook at
   `https://<the app's address>/api/public/mobile-message/inbound`. A text for a number that no
   account has yet is dropped (`receive_text` returns `no_account`).
8. Test, then unpublish the Lovable project and delete the API key Lovable used.

Every push to `main` builds and deploys again on its own.

Until payments are switched on, [`supabase/new-week.sql`](supabase/new-week.sql) starts a new
week of credits by hand. Credits no longer expire (13 Dec 2026), so it's rarely needed.

Sign-in is by mobile: Supabase texts a 6-digit code through its **Send SMS hook**
(Authentication › Auth Hooks, HTTPS,
`https://bookaah-app.sam-dc4.workers.dev/api/public/supabase/send-sms`), which this app answers by
sending the code through Mobile Message from `OTP_SENDER`. The hook uses the workers.dev address,
not bookaah.com, so it keeps working whatever happens to the domain's DNS. The Phone provider is
on and the Email provider is off. There are no passwords.

Notifications are turned on per phone in Settings › Notifications and alerts. On an iPhone they
only work in the app added to the Home Screen from Safari (iOS 16.4 or later). Nothing needs
setting up: the server makes its own signing key the first time a phone turns them on.

Before other workers sign up: payments (finishing setup buys a real number on the Mobile Message
account) and written confirmation from Cloudflare and Supabase.

## Working on the code

```sh
bun install
cp .env.example .env   # fill in the values; never commit .env
bun run dev            # the app at http://localhost:5173
```

Before pushing, all three must pass: `bun run typecheck`, `bun run test` and `bun run build`.
`bun run deploy` deploys from your own computer after `npx wrangler login`, but normally
Cloudflare deploys on every push.

### Changing the database

Add a new numbered file to `drizzle/migrations/`, run `bun run db:setup-sql`, then run the new file
once in the Supabase SQL editor. Details are in [`AGENTS.md`](AGENTS.md).

## Working with Claude or Grok

Both work from this repository. [`AGENTS.md`](AGENTS.md) holds the rules (Claude reads it through
`CLAUDE.md`), and the scope and roadmap say what's next. Keys and passwords stay in the Cloudflare
and Supabase settings, never in a chat.

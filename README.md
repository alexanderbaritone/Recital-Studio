# Recital Studio

A practice studio for classical musicians: voice, piano, conducting, strings, brass and woodwinds.
It includes a projection lab, sight singing and sight reading, a metronome and tuner, repertoire, IPA and translations, score analysis and fingering, a practice planner and a practice streak with reminders.

This repository is the **web app** version. It installs to a phone's Home Screen like an app, works offline, and sends practice reminders.

```
public/            the app (static files, no build step for the app itself)
  index.html       the whole app shell; each feature is a script beside it
  auth.js          sign up, sign in, Continue with Google, two-step verification, the Account sheet
  web.js           web services the app asks for: AI, file saving, offline updates, install button
  onboard.js       welcome questions that build a personal practice plan
  push.js          reminders even when the app is closed (Web Push)
  sw.js            service worker: offline cache + showing reminders (version filled in by npm run build)
  vendor/          VexFlow, OpenSheetMusicDisplay, pdf.js, pdf-lib, qrcode-generator and fonts, served locally
  manifest.webmanifest, icons/, _headers (security headers), privacy.html
src/worker.ts      Cloudflare Worker: /api/ask (AI proxy) and /api/push/* (reminders), cron sender
src/auth.ts        accounts: /api/auth/* (passwords, sessions, Google, two-step verification)
migrations/        D1 (SQLite) tables: accounts and sessions, reminder devices and reminders, AI usage counts
scripts/           build-sw.mjs, ci-config.mjs (used by the deploy workflow), vapid-keys.mjs, make-icons.mjs
.github/workflows/ deploy.yml: deploys to Cloudflare on every push to main
```

## How it works

- **Accounts** (`public/auth.js`, `src/auth.ts`): before anything else, people create an account with email, username and password, or continue with Google. Then they turn on two-step verification with an authenticator app (Google Authenticator, Microsoft Authenticator, 1Password, Authy…); it is required for every account. They also save ten one-time recovery codes. Later sign-ins ask for the password and a 6-digit code. A forgotten password is reset with an authenticator or recovery code. **More → Account** shows the account, makes new recovery codes, signs out (here or everywhere) and deletes the account. The AI features need a signed-in account, and each account has its own daily allowance.
  - Passwords are hashed with PBKDF2-SHA256 (100,000 iterations). Sessions are random tokens in HttpOnly cookies, stored only as hashes. Each 6-digit code works once.
  - Guessing is slowed down: 8 wrong passwords for an account, or 20 from one address, lock sign-in for 15 minutes. 5 wrong codes end the sign-in.
  - Practice data still stays in the browser, so it doesn't follow an account to another device.
  - Email addresses aren't confirmed by email, because the server sends no mail. An account that never finishes two-step setup is deleted after a day, so a mistyped or someone else's address doesn't stay taken.
- **Welcome questions** (`public/onboard.js`): on the first visit, the app asks what you play (and your voice type or instrument), your level, which days and how long you can practise, and up to three goals, plus an optional performance or audition date. It then builds a weekly plan from the answers: a daily warm-up, a main block for the top goal, and alternating blocks for the others, each linked to the tool it uses. The plan goes into the practice planner, with a countdown and checklist if you gave a date. The answers also set the streak goal, the instrument and the sight-reading level. The home screen shows today's sessions. To answer the questions again, use **More → Your instrument and goals**.
- **Everything in `public/` is served as static files** by Cloudflare. A musician's data (repertoire, streak, planner, recordings) stays in their browser's storage. Nothing about them is kept on the server.
- **The AI features** (score analysis, fingering, translations, recording feedback) call `/api/ask`. The Worker holds the Anthropic API key and forwards the request to Claude, then streams the answer back. Each visitor gets a daily allowance (`DAILY_LIMIT`), counted per hashed IP address. You can also require an access code (`ACCESS_CODE`).
- **Reminders** use Web Push. The phone tells the Worker which reminders it wants over the next 7 days, and a cron job every 5 minutes sends a contentless push when one is due. The service worker then fetches the reminder text. Because the push carries no text, no encryption library is needed.
- **Offline:** the service worker caches the whole app. When a new version is deployed, users see "A new version is ready. Update".

## Deploy from GitHub (no computer setup needed)

The workflow in `.github/workflows/deploy.yml` deploys the app to Cloudflare on every push to `main`. It finds or creates the database and sets up its tables, and it hands your API key to Cloudflare as an encrypted secret. The key goes into GitHub's encrypted **repository secrets**, never into the code: this repository may be public, and a key in a file can be read and used by anyone.

### 1. Get the three values

1. **Anthropic API key.** In the [Anthropic Console](https://console.anthropic.com), go to **API keys → Create key**. Copy it (it starts with `sk-ant-`); the Console shows it only once. A deployed server needs a real key: the `ant auth login` sign-in only works on your own computer. While you're there, set a monthly spending limit under **Settings → Limits**.
2. **Cloudflare account ID.** Sign in to the [Cloudflare dashboard](https://dash.cloudflare.com) (a free account is enough). Open **Workers & Pages** once; on a new account this also sets up your `workers.dev` address. Copy the **Account ID** shown on the right, or from the dashboard address after `dash.cloudflare.com/`.
3. **Cloudflare API token.** In Cloudflare, go to **My Profile → API Tokens → Create Token → "Edit Cloudflare Workers" template → Use template**. Under **Permissions**, choose **+ Add more**, then **Account · D1 · Edit**. Pick your account under **Account Resources**, then **Continue to summary → Create Token**, and copy the token.

### 2. Add them to the repository

On GitHub, open the repository's **Settings → Secrets and variables → Actions**. On the **Secrets** tab, choose **New repository secret** for each:

| Name | Value |
|---|---|
| `ANTHROPIC_API_KEY` | the Anthropic key |
| `CLOUDFLARE_API_TOKEN` | the Cloudflare token |
| `CLOUDFLARE_ACCOUNT_ID` | the account ID |
| `ACCESS_CODE` | optional: anyone can create an account, so for a public site this extra word, typed once, limits the AI features to people you've told |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | optional: turn on **Continue with Google** (see below) |

These are optional, on the **Variables** tab:

- `CONTACT_EMAIL`: an address push services can write to about reminders.
- `DAILY_LIMIT`: AI requests per account per day; 40 if unset.

### 3. Run it

Go to **Actions → Deploy to Cloudflare → Run workflow**. Every later push to `main` deploys again on its own. When the run finishes, its **Deploy** step shows the address, `https://recital-studio.<your-subdomain>.workers.dev`. Open it on your phone and install it:

- **iPhone or iPad:** in Safari, tap **Share**, then **Add to Home Screen**. Reminders on iPhone only work from the Home Screen app.
- **Android:** in Chrome, tap **Install app**, or use the **Install** button in the app's footer.

Reminders need no keys of your own: the server makes its reminder key pair on first use and keeps it in its database.

### Continue with Google (optional)

The Google button appears once both Google secrets are set. Deploy once first, so you know your site's address.

1. Go to [Google Cloud console](https://console.cloud.google.com) and create a project, for example "Recital Studio".
2. Open **Google Auth Platform → Get started**. Fill in the app name (Recital Studio) and a support email, choose **External** as the audience, and add your contact email.
3. Under **Clients → Create client**, choose **Web application**. Add these and choose **Create**:
   - **Authorized JavaScript origins:** your site, e.g. `https://recital-studio.<your-subdomain>.workers.dev`.
   - **Authorized redirect URIs:** the same address followed by `/api/auth/google/callback`.
4. Copy the **Client ID** and **Client secret** into the `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` repository secrets.
5. Under **Audience**, choose **Publish app** so anyone can sign in, not just test users. The app asks Google only for the email address, so Google doesn't need to review it.
6. Run the workflow again.

If you add a custom domain later, add it to the client's origins and redirect URIs too.

### Good to know

- **Changing the key:** update the `ANTHROPIC_API_KEY` secret on GitHub and run the workflow again. To switch the AI off, delete the secret in the Cloudflare dashboard (**Workers & Pages → recital-studio → Settings → Variables and Secrets**). The app keeps working and says the AI is unavailable.
- **Custom domain:** Cloudflare dashboard → Workers & Pages → recital-studio → Settings → Domains & Routes → Add custom domain.
- **Logs:** the Observability tab of the Worker in the Cloudflare dashboard.

## Deploy from your own computer

Use this instead of the GitHub route if you prefer. You need [Node.js](https://nodejs.org) 20 or newer.

```sh
git clone https://github.com/<you>/recital-studio.git && cd recital-studio
npm install
npx wrangler login                          # opens the browser to sign in to Cloudflare
npx wrangler d1 create recital-studio       # copy the database_id it prints into wrangler.jsonc
npm run db:init                             # makes the tables
npx wrangler secret put ANTHROPIC_API_KEY   # paste the key when asked
npx wrangler secret put ACCESS_CODE         # optional
npx wrangler secret put GOOGLE_CLIENT_ID    # optional, with GOOGLE_CLIENT_SECRET: Continue with Google
npm run deploy                              # prints the address
```

Edit `VAPID_SUBJECT` and `DAILY_LIMIT` in `wrangler.jsonc` if you like. To use your own reminder keys instead of the server's, run `npm run vapid` and store both values as secrets.

### Updating

Push to `main` (GitHub route), or run `npm run deploy` again. The build step stamps a new version into `sw.js`, so installed apps offer the update. The GitHub workflow applies new database migrations automatically; from your own computer, run `npm run db:init`.

## Run it locally

```sh
cp .dev.vars.example .dev.vars     # fill in your key; .dev.vars is git-ignored
npm run db:init:local
npm run dev                        # http://localhost:8787
```

To run due reminders immediately: `curl "http://localhost:8787/__scheduled?cron=*/5+*+*+*+*"`. Push notifications need HTTPS or localhost; most browsers allow localhost.

`npm run check` type-checks the Worker.

## The AI request

`src/worker.ts` calls Claude through the official `@anthropic-ai/sdk`. It streams the reply and sends at most 8 images per request. To change the model, edit `MODEL` in `wrangler.jsonc`.

The request turns on Anthropic's **server-side refusal fallback** (`fallbacks: "default"` with the `server-side-fallback-2026-07-01` beta). If the main model declines a request, Anthropic retries it on a suitable fallback model in the same call. To turn this off, remove the `betas` and `fallbacks` lines in `ask()`.

## Icons

The icons in `public/icons/` were drawn from `icon.svg`. To redraw them after changing the SVG:

```sh
npm install --no-save playwright && npx playwright install chromium
npm run icons
```

## Later: app stores

The same `public/` folder can be wrapped with [Capacitor](https://capacitorjs.com) for the App Store and Google Play:

1. `npm i @capacitor/core @capacitor/cli @capacitor/ios @capacitor/android`.
2. Run `npx cap init`, with `webDir: "public"`.
3. In `web.js`, point `api/ask` at the deployed Worker's full URL.
4. Swap Web Push for `@capacitor/push-notifications` or local notifications.

## Credits and licences

The bundled libraries keep their own licences, in `public/vendor/LICENSE-*.txt`:

- VexFlow (MIT)
- OpenSheetMusicDisplay (BSD-3-Clause)
- pdf.js (Apache-2.0)
- pdf-lib (MIT)
- qrcode-generator (MIT)
- Inter, Playfair Display and Noto Sans (SIL Open Font License)

# Recital Studio

A practice studio for classical musicians: voice, piano, conducting, strings, brass and woodwinds.
It includes a projection lab, sight singing and sight reading, a metronome and tuner, repertoire, IPA and translations, score analysis and fingering, a practice planner and a practice streak with reminders.

This repository is the **web app** version. It installs to a phone's Home Screen like an app, works offline, and sends practice reminders.

```
public/            the app (static files, no build step for the app itself)
  index.html       the whole app shell; each feature is a script beside it
  web.js           web services the app asks for: AI, file saving, offline updates, install button
  onboard.js       welcome questions that build a personal practice plan
  push.js          reminders even when the app is closed (Web Push)
  sw.js            service worker: offline cache + showing reminders (version filled in by npm run build)
  vendor/          VexFlow, OpenSheetMusicDisplay, pdf.js, pdf-lib and fonts, served locally
  manifest.webmanifest, icons/, _headers (security headers), privacy.html
src/worker.ts      Cloudflare Worker: /api/ask (AI proxy) and /api/push/* (reminders), cron sender
migrations/        D1 (SQLite) tables: reminder devices, scheduled reminders, daily AI usage counts
scripts/           build-sw.mjs, vapid-keys.mjs, make-icons.mjs
```

## How it works

- **Welcome questions** (`public/onboard.js`): on the first visit, the app asks what you play (and your voice type or instrument), your level, which days and how long you can practise, and up to three goals, plus an optional performance or audition date. It then builds a weekly plan from the answers: a daily warm-up, a main block for the top goal, and alternating blocks for the others, each linked to the tool it uses. The plan goes into the practice planner, with a countdown and checklist if you gave a date. The answers also set the streak goal, the instrument and the sight-reading level. The home screen shows today's sessions. To answer the questions again, use **More → Your instrument and goals**.
- **Everything in `public/` is served as static files** by Cloudflare. A musician's data (repertoire, streak, planner, recordings) stays in their browser's storage. Nothing about them is kept on the server.
- **The AI features** (score analysis, fingering, translations, recording feedback) call `/api/ask`. The Worker holds the Anthropic API key and forwards the request to Claude, then streams the answer back. Each visitor gets a daily allowance (`DAILY_LIMIT`), counted per hashed IP address. You can also require an access code (`ACCESS_CODE`).
- **Reminders** use Web Push. The phone tells the Worker which reminders it wants over the next 7 days, and a cron job every 5 minutes sends a contentless push when one is due. The service worker then fetches the reminder text. Because the push carries no text, no encryption library is needed.
- **Offline:** the service worker caches the whole app. When a new version is deployed, users see "A new version is ready. Update".

## Deploy it (one time, about 15 minutes)

You need [Node.js](https://nodejs.org) 20 or newer, a free [Cloudflare account](https://dash.cloudflare.com/sign-up) and an [Anthropic Console](https://console.anthropic.com) account for the API key.

### 1. Install

```sh
git clone https://github.com/<you>/recital-studio.git
cd recital-studio
npm install
npx wrangler login          # opens the browser to sign in to Cloudflare
```

### 2. Create the database

```sh
npx wrangler d1 create recital-studio
```

Copy the `database_id` it prints into `wrangler.jsonc` in place of `00000000-0000-0000-0000-000000000000`, then create the tables:

```sh
npm run db:init
```

### 3. Make the reminder keys

```sh
npm run vapid
```

The command prints two values:

- Put `VAPID_PUBLIC_KEY` into `wrangler.jsonc` under `vars`. It is public.
- Keep `VAPID_PRIVATE_KEY` for step 4. Never commit it.

In `wrangler.jsonc`, also change `VAPID_SUBJECT` to `mailto:` followed by an address you read. Push services use it to contact you if something goes wrong.

### 4. Add the secrets

Create an API key in the Anthropic Console under **API keys**. A deployed server needs a real key: the `ant auth login` sign-in only works on your own computer. Then run:

```sh
npx wrangler secret put ANTHROPIC_API_KEY     # paste the key when asked
npx wrangler secret put VAPID_PRIVATE_KEY     # paste the private key from step 3
npx wrangler secret put ACCESS_CODE           # optional: a word people type once to unlock the AI features
```

Secrets are stored encrypted by Cloudflare and never appear in this repository.

### 5. Deploy

```sh
npm run deploy
```

Wrangler prints the address, e.g. `https://recital-studio.<your-subdomain>.workers.dev`. Open it on your phone and install it:

- **iPhone or iPad:** in Safari, tap **Share**, then **Add to Home Screen**. Reminders on iPhone only work from the Home Screen app.
- **Android:** in Chrome, tap **Install app**, or use the **Install** button in the app's footer.

Turn on reminders under **More → Practice streak → Notifications even when the app is closed**.

### 6. Recommended

- **Set a spending limit** in the Anthropic Console (**Settings → Limits**). Every AI request is billed to your key, so the limit caps what you can be charged.
- **Tune `DAILY_LIMIT`** in `wrangler.jsonc`: AI requests per visitor per day, 40 by default. To stop the AI features entirely, delete the key with `npx wrangler secret delete ANTHROPIC_API_KEY`. The app keeps working and says the AI is unavailable.
- **Custom domain:** Cloudflare dashboard → Workers & Pages → recital-studio → Settings → Domains & Routes → Add custom domain.
- **Logs:** `npx wrangler tail`, or the Observability tab in the dashboard.

### Updating

Edit files, then run `npm run deploy` again. The build step stamps a new version into `sw.js`, so installed apps offer the update. If you add a database migration, run `npm run db:init` too.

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
- Inter, Playfair Display and Noto Sans (SIL Open Font License)

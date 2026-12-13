# Decisions

Decisions made where PROJECT_SPEC.md was silent or had to be adapted.

## Phase 0
- **npm instead of pnpm** – pnpm is not installed on the dev machine; the spec allows npm.
  All `pnpm <script>` commands in the spec map to `npm run <script>`.
- **Next.js 16.5** – `middleware.ts` is called `proxy.ts` in Next 16. It sets a per-request CSP
  nonce and does optimistic cookie-presence redirects; real auth checks happen server-side.
- **`cacheComponents` disabled** – the scaffold enabled it, but every page in Paus is per-user and
  dynamic, and the spec requires `dynamic = "force-dynamic"` route handlers. The classic model is simpler.
- **Prisma 7** with the `prisma-client` generator (output `src/generated/prisma`, git-ignored and
  generated on `postinstall`) and the `@prisma/adapter-better-sqlite3` driver adapter.
  Datasource URL lives in `prisma.config.ts`.
- **Better Auth tables written by hand** in `schema.prisma` (same shape as `@better-auth/cli generate`)
  so the schema stays in one reviewed file. `user.familyId` uses `onDelete: SetNull`.
- **npm install scripts** – npm 11 blocks dependency install scripts by default. Only
  `better-sqlite3`, `prisma` and `@prisma/engines` are allow-listed (`allowScripts` in package.json).
- **E2E database** – Playwright builds and starts the app against a throwaway `e2e.db`
  (deleted + `prisma migrate deploy`), never `dev.db`. Unit/service tests use `test.db` the same way.
- **CSP** – `script-src` uses nonce + `strict-dynamic`; `style-src` allows `'unsafe-inline'` because
  radix/sonner/motion set inline style attributes. No `upgrade-insecure-requests` (would break the
  plain-HTTP LAN demo). HSTS is sent but only takes effect once served over HTTPS.
- **Font** – Nunito via `next/font/google` (downloaded at build, self-hosted; no runtime requests).

## Phase 1
- **Max 6 children per family** – the display layouts in the spec go up to 6 (3×2).
- **Delete family** removes the family and all its data (cascade) and deletes every guardian's
  sessions. Guardian *accounts* remain (without a family) so they can log in and start over.
  Confirmation requires typing the family name.
- **Client IP is not trustworthy on the LAN** – `next start` passes a client-supplied
  `X-Forwarded-For` through unchanged, so IP-based limits can be bypassed. In addition to
  Better Auth's IP limit, sign-in is throttled **per e-mail address** (10 / 15 min, in-memory).
  When hosted behind a real reverse proxy (phase 10), configure the proxy to overwrite the header.
- **Onboarding** – revisiting `/onboarding` after finishing shows the "Koppla en skärm" step.
  The pairing-code service was built in this phase because onboarding step 4 needs it.
- **Task template CRUD** (settings) was built together with the settings page; the spec lists it in phase 4.
- **Action errors** – server actions return `{ ok, data } | { ok: false, error: code }`; the client
  maps codes to Swedish strings under `errors.*`. Unexpected errors are logged server-side only.
- **Login redirect** – `?next=` is only honoured for same-site relative paths (`safeNextPath`).

## Phase 2
- **Event payloads per audience** – `publish()` takes a separate guardian and display payload;
  an audience whose payload is `undefined` does not get the event. Display payloads are built by
  `toDisplayChild()` (no note, no guardian names). Extra event types beyond the spec:
  `child.removed`, `family.updated`, `family.deleted` (clients refetch / go to pairing).
- **SSE streams re-check authorization on every heartbeat** (25 s): revoked displays and guardians
  who lost their session/family are disconnected even if they missed the event.
- **Pairing rate limit** – 5 attempts / 10 min per IP (spec) **plus** a global 30 / 10 min cap,
  because the IP header is spoofable on the LAN (see phase 1). With 10⁶ codes and a 10-minute
  lifetime this makes guessing infeasible; the trade-off is that a flood of bad attempts can delay
  legitimate pairing for a few minutes.
- **CSRF for display route handlers** – POST endpoints require an `Origin` that is one of
  `APP_ORIGINS` or equals the request host. Server actions use Next.js' built-in origin check.
- **Wake lock fallback** – no binary video asset is shipped; the fallback records ~1.5 s of a 16×16
  canvas with `MediaRecorder` and loops it muted/inline (or plays the canvas stream directly).
  This could not be verified on a real iPad; the one-time hint is shown whenever the Wake Lock API
  is unavailable.
- **Display layout** – 2 children split side by side in landscape (stacked in portrait); 5–6 use
  3×2 in landscape and 2×3 in portrait.
- The status domain, status/task/star services and their tests were written in this phase because
  the display endpoints depend on them; the guardian UI for them follows in phases 3–5.

## Phases 3–5
- **red → yellow is rejected** (not in the state machine). The UI hides "Gul" while a child is red;
  the only way out of red is "Avsluta" or all tasks approved.
- **Setting the current status again is a no-op** (keeps the single open episode, does not add tasks).
- **Approve from `todo`** is allowed (a guardian may approve a task the child has not tapped yet).
- **Undo of "Avsluta"** reopens the same episode (with its tasks) if it was ended manually within
  15 s server-side (the toast shows 5 s) and the child has no newer episode.
- **Red reminder banner** is computed both server-side (`reminderDue`) and client-side from
  `startedAt` + `redReminderMinutes`, so it appears on every open dashboard on time. "Behåll"
  hides it for that episode in the current tab only.
- **Star with reason** is a separate "⭐＋" button (instead of long-press, which is hard to
  discover and conflicts with text selection on phones).
- The red-tile "Röd" button opens the same task/note picker as the pause flow.
- **Episode note** is allowed on yellow as well as red; it is only ever sent to guardians.

## Phase 6
- **`.env` is created on `npm install`** (`scripts/setup-env.mjs`, mode 0600) with random secrets and
  the computer's LAN addresses in `APP_ORIGINS`, so a fresh clone works with
  `npm install && npm run db:reset && npm run build && npm start`. An existing `.env` is never touched.
- **Seed** creates "Familjen Demo" (Anna + Bo, children Ali and Bea, 3 stars, a display "Köket")
  and prints the logins, a fresh pairing code and the display token. The demo password is random
  per run unless `SEED_PASSWORD` is set (no password is stored in the repo).
- **Rate limits for tests** – `AUTH_SIGNUP_LIMIT_PER_MIN`, `PAIRING_LIMIT_PER_IP` and
  `PAIRING_LIMIT_GLOBAL` default to the spec values and are raised only in `playwright.config.ts`.
  Test runs use fresh random secrets.
- **No CAPTCHA / honeypot** on the public forms in the MVP: Cloudflare Turnstile needs an external
  service and internet access, which conflicts with the local-only, no-cloud goal. Abuse is limited
  by the rate limits above. Add Turnstile (verified server-side) when moving to real hosting (phase 10).
- **SSE connection count** is not capped per user; acceptable for a single-household LAN demo,
  should be capped before public hosting.
- **Display star count** uses `role="img"` + `aria-label` so screen readers announce it.

## Admin page (after MVP)
- `/admin` lists accounts (name, e-mail, created, family, last active) and per-family counts.
  It deliberately shows **no** children's names, notes, episodes or stars.
- **Admin is a DB role set only from the command line** (`npm run admin -- grant <email>`), never
  by e-mail allow-list: e-mail is not verified in the MVP, so anyone could register an allow-listed
  address first. `role` is a Better Auth additional field with `input: false`.
- Non-admins get a **404** (the page's existence is not revealed); signed-out users go to login.
- The privacy page mentions what the admin can see.

## Cloudflare Tunnel for testing
- Testing over the internet uses a **Cloudflare quick tunnel** to the local server instead of
  deploying to Workers/Pages (which would need D1, Durable Objects and a rewrite of SSE/scheduler).
- `experimental.serverActions.allowedOrigins` is built from `APP_ORIGINS` (read at `next start`,
  verified: no rebuild needed when the tunnel URL changes; other origins are still rejected).
- `TRUSTED_IP_HEADER=cf-connecting-ip` makes rate limits (ours and Better Auth's) use Cloudflare's
  client IP. It is only trustworthy together with `npm run start:tunnel`, which binds to 127.0.0.1
  so nobody can reach the server directly and forge the header.

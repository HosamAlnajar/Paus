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

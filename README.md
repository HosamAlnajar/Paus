# Paus

Paus hjälper föräldrar att ta en paus i stället för att höja rösten, och barn att förstå
situationen och reparera tillsammans.

- A **guardian** uses the app on their phone: a big "Jag behöver en paus" button, an optional
  breathing exercise, then yellow (pause) or red (repair, with tasks). Stars for good behaviour
  are one tap away.
- A **display** (a tablet at home) shows every child's status in real time with large, friendly
  pictures, the repair tasks and a celebration when everything is repaired.

This is a prototype that runs on **your own computer and home Wi-Fi**. No cloud services.
See `PROJECT_SPEC.md` for the product spec and `DECISIONS.md` for implementation decisions.

## Requirements
- Node.js 22.12+ or 24 LTS (check with `node -v`) and npm
- A computer, a phone and a tablet on the **same Wi-Fi**

## Quick start (demo)
```bash
npm install          # also creates .env with random secrets and your LAN address
npm run db:reset     # fresh database + demo data (prints logins and a pairing code)
npm run build
npm start            # serves on http://0.0.0.0:3000
```

`npm run db:reset` prints something like:
```
Guardians:  anna@paus.test / <password>
            bo@paus.test   / <password>
Pairing code for a new display (valid 10 min): 123456
```
Pass `SEED_PASSWORD=...` to choose the demo password. To start without demo data, run
`npm run db:migrate` instead and register a new account in the app.

## Demo on the home network (step by step)
1. **Find the computer's LAN IP address**
   - macOS: `ipconfig getifaddr en0` (Wi-Fi) — or System Settings → Wi-Fi → Details
   - Windows: `ipconfig` → "IPv4 Address"
   - Linux: `hostname -I`
2. **Check `.env`** – `APP_ORIGINS` must contain `http://<ip>:3000`, e.g.
   `APP_ORIGINS="http://localhost:3000,http://192.168.1.20:3000"`.
   `npm install` fills it in automatically; if your IP changes, edit it and restart.
   (Without it, login from the phone fails the origin check.)
3. **Start the server**: `npm run build && npm start`. On macOS, allow incoming connections
   for `node` if the firewall asks.
4. **Phone (guardian)**: open `http://<ip>:3000` → *Logga in* (demo login above) or *Skapa konto*.
5. **Tablet (display)**: open `http://<ip>:3000/display` → enter a pairing code. Get a fresh code
   on the phone under *Inställningar → Skärmar → Visa kod* (the seed also prints one).
   Tap the ⛶ button for full screen. To leave the display or unpair it, press and hold the
   top-left corner for 3 seconds.
6. Try it: press **Jag behöver en paus** on the phone, breathe, choose *Röd* with two tasks.
   Tap **Klar!** on the tablet, approve on the phone, and watch the celebration. Give a ⭐.
7. **Admin page** (who has registered): make your own account admin on the host computer with
   `npm run admin -- grant you@example.com`, then open `/admin` (an "Admin" link also appears in
   the menu). `npm run admin -- list` / `revoke <email>` manage it. Restart is not needed.
8. A second guardian: *Inställningar → Bjud in din partner* creates a one-time link (7 days).

### Plain HTTP on the LAN – known limitations
Over `http://<lan-ip>` browsers are not in a "secure context", so:
- **Screen Wake Lock is unavailable.** The display falls back to a tiny looping muted video after the
  first tap and shows a one-time hint: *"ställ in skärmen på att aldrig släckas"*. Setting the
  tablet's auto-lock to "never" is the reliable option.
- **PWA install / service workers** only work on `localhost` or HTTPS.
- **Copy to clipboard** falls back to selecting the invite link so you can copy it manually.
- **Vibration** on the pause button is optional (not supported on iOS).

### Testing over the internet with Cloudflare Tunnel (free, HTTPS)
The app keeps running on your computer; Cloudflare gives it a temporary `https://…trycloudflare.com`
address. HTTPS also enables Wake Lock and clipboard. (Running Paus *on* Cloudflare Workers/Pages
is not possible without a rewrite: it uses a local SQLite file, an in-memory event bus and a timer.)

1. Install: `brew install cloudflared` (macOS) – or see Cloudflare's docs for Windows/Linux.
2. Start the tunnel in its own terminal and copy the printed URL:
   `cloudflared tunnel --url http://localhost:3000`
3. Edit `.env` (replace the URL with yours):
   ```
   APP_ORIGINS="http://localhost:3000,https://abc-def.trycloudflare.com"
   BETTER_AUTH_URL="https://abc-def.trycloudflare.com"
   TRUSTED_IP_HEADER="cf-connecting-ip"
   ```
4. `npm run build` (once), then `npm run start:tunnel` – this listens on `127.0.0.1` only, so the
   app is reachable **only through the tunnel** and the `cf-connecting-ip` header cannot be spoofed
   from your LAN.
5. Open the tunnel URL on the phone and `<tunnel URL>/display` on the tablet.

Quick-tunnel URLs change every time `cloudflared` restarts: update `.env` and restart the app
(no rebuild needed). When you are done, stop `cloudflared` and restore `.env`
(`BETTER_AUTH_URL="http://localhost:3000"`, remove `TRUSTED_IP_HEADER`) for LAN use again.

**Note:** anyone who has the URL can open the app and register an account (there is no CAPTCHA
or e-mail verification yet). Keep the tunnel running only while testing, share the URL only with
testers, and use `/admin` to see who has registered.

### Test deployment on a VPS (Docker)
See `DEPLOY.md` (Swedish): Paus as a Docker container on the DagoCal VPS at `paus.dagocal.com`,
behind Cloudflare and Caddy.

### Why not GitHub Pages?
GitHub Pages serves static files only. Paus needs a server (login, a database and real-time sync
between the phone and the tablet), so it cannot run there. Pages could later host the landing page.

## Development
```bash
npm run dev          # next dev on 0.0.0.0:3000 (reachable on the LAN)
npm run db:migrate   # apply/create migrations
npm run db:seed      # add demo data to an existing database
npm run lint && npm run typecheck && npm test
npm run test:e2e     # Playwright (builds the app and uses a throwaway e2e.db)
```
First E2E run: `npx playwright install chromium`.

| Script | Purpose |
|---|---|
| `dev` | Dev server on `0.0.0.0:3000` |
| `build` / `start` | Production build / server (use for the demo) |
| `setup` | Create `.env` if missing (runs automatically on `npm install`) |
| `db:migrate` / `db:deploy` / `db:seed` / `db:reset` | Database |
| `test` / `test:e2e` | Vitest (domain + services) / Playwright |
| `lint` / `typecheck` / `format` | ESLint / TypeScript / Prettier |

## Architecture
```
UI (src/app, src/components) → server actions / route handlers → services → Prisma (SQLite)
                                                      ↘ domain/status.ts (pure state machine)
```
- `src/server/domain/status.ts` – pure, unit-tested status/episode/task rules.
- `src/server/services/*` – persistence in transactions; every function takes the caller's
  `familyId` and checks ownership of every referenced record.
- `src/server/events.ts` + `src/server/sse.ts` – in-process event bus and Server-Sent Events
  (`/api/stream/guardian`, `/api/stream/display`). Displays get sanitized payloads (no notes).
- `src/server/scheduler.ts` – 30 s timer loop (yellow auto-clear, red reminder), started from
  `src/instrumentation.ts`, plus lazy checks on read.
- Must run as a **single Node process** (`next start`), because the event bus is in memory.

## Security & privacy notes
- Passwords: Better Auth (scrypt). Device and invite tokens: 32 random bytes, only SHA-256 hashes
  stored. Pairing codes: HMAC-SHA-256 with `PAUS_SECRET`, single use, 10 minutes.
- Display cookie `paus_display`: httpOnly, SameSite=Lax, Secure when served over HTTPS.
- CSP with per-request nonce, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`,
  `Permissions-Policy`. HSTS is sent but only applies over HTTPS.
- Rate limits: login 5/min per IP and 10/15 min per e-mail; pairing 5/10 min per IP and 30/10 min
  globally. On a LAN without a reverse proxy the client IP can be spoofed – see `DECISIONS.md`.
- `.env` and `*.db` are git-ignored. No analytics, no third-party scripts or fonts at runtime.
- All Swedish copy lives in `messages/sv.json` and **should be reviewed by a native speaker**.

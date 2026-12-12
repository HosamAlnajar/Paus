# Paus

Paus hjälper föräldrar att ta en paus i stället för att höja rösten, och barn att förstå
situationen och reparera tillsammans. A guardian uses the app on their phone; a tablet at home
shows each child's status in real time.

> Prototype for localhost / home LAN. See `PROJECT_SPEC.md` for the full spec and
> `DECISIONS.md` for implementation decisions.

## Requirements
- Node.js 22+ and npm

## Getting started
```bash
npm install
cp .env.example .env      # then set the secrets (see below)
npm run db:migrate        # creates dev.db
npm run dev               # http://localhost:3000 (also reachable on the LAN)
```

Generate secrets with `openssl rand -base64 36` and put them in `BETTER_AUTH_SECRET` and `PAUS_SECRET`.

## Scripts
| Script | Purpose |
|---|---|
| `npm run dev` | Dev server on `0.0.0.0:3000` |
| `npm run build && npm start` | Production build/server (use this for the demo) |
| `npm run db:migrate` / `db:seed` / `db:reset` | Database |
| `npm test` / `npm run test:e2e` | Vitest / Playwright |
| `npm run lint` / `npm run typecheck` | Lint / types |

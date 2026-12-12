# PROJECT_SPEC — "Paus" (working name)

> **For the AI coding agent:** this document is the single source of truth for building the MVP.
> Read it fully before writing code. Implement phase by phase (section 15), and do not start a phase
> before the acceptance criteria of the previous one pass. When something is not specified, choose
> the simplest solution consistent with the principles in section 2, and note the decision in
> `DECISIONS.md`. All user-facing text is **Swedish**; all code, identifiers and comments are **English**.

---

## 1. Product overview

**Paus** helps parents replace shouting with a calmer, structured reaction when a child does
something unwanted, and helps children understand the situation and actively repair it.

- A **guardian** (parent) feels anger rising → opens Paus on their phone → presses a large
  "I need a pause" button → optionally does a 30-second breathing exercise → sets the status
  of the child to **yellow** (pause) or **red** (repair) and optionally picks repair tasks.
- A **display** (a tablet mounted somewhere at home) shows every child's status in real time,
  using large, friendly visuals that children aged 3–10 understand without reading.
- When red, the child sees which **repair tasks** to do, taps "Klar!" (Done) on each, and the
  guardian approves → the status returns to **green** with a small celebration.
- Guardians can give **stars** for good behaviour at any time ("catch them being good").

**Target market:** Sweden. **Language:** Swedish. **Child age:** 3–10 years.

**Current goal:** a working prototype that runs on **localhost / home LAN** (phone + tablet on
the same Wi-Fi), to be demoed to a friend. No paid services. Later it will be rebuilt or migrated
for real hosting and possibly a mobile app, so keep the architecture clean (section 13).

### 1.1 Non-goals for the MVP
- No paid platforms or cloud services (no Supabase, Firebase, Vercel, Pusher…).
- No push notifications, emails or SMS.
- No native mobile app.
- No teacher / classroom mode.
- No reward shop (stars are collected only; redemption comes in a later phase).
- No visual-support (bildstöd) mode yet, but the data model must allow it (section 16).

---

## 2. Guiding principles (evidence-based — do not violate)

These come from parenting research and Swedish practice (low-arousal approach
*lågaffektivt bemötande*, Ross Greene's *"Barn gör rätt om de kan"*, token-economy programs
such as *Komet*). They shape both UX and copy.

1. **The status describes the situation, never the child or the parents' love.**
   Never write "Mamma är arg på dig" or similar. Use neutral copy: "Vi tar en paus",
   "Dags att reparera". The red face looks **sad / concerned, never angry or scary**.
2. **Green is the default state.** The app should mostly show green and stars.
3. **Positive > negative.** Giving a star must be at least as easy (one tap) as setting red.
   Target ratio of positive to negative interactions: 4:1.
4. **Stars are never taken away** because of yellow/red. Earned progress stays.
5. **Repair, not punishment.** Red means "let's fix it together", with concrete, achievable tasks.
6. **Red must not last forever.** After a configurable time the guardian is reminded to close it.
7. **Regulate the adult first.** The pause flow gives the guardian a satisfying physical action
   (big button, haptic, animation) and an optional slow-breathing exercise before acting.
8. **No public shaming.** Notes about what happened are private to guardians and never shown on
   the display.
9. **Privacy by default.** Minimal child data: first name or nickname, avatar, birth year. No photos.
10. **Low stimulation is possible per child.** No flashing, no sudden sounds, calm colours.

---

## 3. Roles

| Role | Description | Auth |
|---|---|---|
| **Guardian** | Parent account. Belongs to exactly one family in the MVP. All guardians in a family have equal rights. | Email + password |
| **Display** | A paired tablet/browser showing the family's children. Can only read statuses and mark tasks as done. | Long-lived device token in an httpOnly cookie |
| **Child** | Not a user account. A profile inside a family. Interacts only via the display. | None |

---

## 4. Glossary / core concepts

- **Family** — container for guardians, children, displays and task templates.
- **Child** — profile with a current **status**: `green` | `yellow` | `red`.
- **Episode** — a period during which a child is `yellow` or `red`. Has a start, an end, optional
  private note, and (for red) a list of repair tasks. At most **one open episode per child**.
- **Task template** — reusable repair task (title + icon), seeded with Swedish defaults, editable
  per family.
- **Episode task** — a task assigned to a specific red episode. States:
  `todo` → `pending_approval` → `approved` (or back to `todo` if rejected).
- **Star** — positive token given by a guardian. Stored as a ledger (`StarEvent`), with a cached
  count on the child.
- **Display device** — a paired browser that shows the kiosk view.
- **Pairing code** — 6-digit, single-use, expires in 10 minutes; used to pair a display.
- **Invite** — link a guardian sends to the other parent to join the family (valid 7 days).

---

## 5. Status state machine

```
           set yellow                set red (if child.allowRed)
  GREEN ─────────────────▶ YELLOW ─────────────────────────▶ RED
    ▲  ◀───────────────────  │                                │
    │   manual / auto after  │                                │
    │   yellowAutoClearMin   │                                │
    │                                                         │
    └──────── all tasks approved (auto) OR guardian "Avsluta" ┘
  GREEN ──────────── set red directly (if allowRed) ─────────▶ RED
```

Rules:
1. Only guardians change status. Displays never do.
2. Changing status closes the current episode (with `endReason`) and opens a new one when needed.
   - yellow → red: close yellow with `endReason = "escalated"`, open red.
   - → green manually: `endReason = "manual"`.
   - red → green because all tasks approved: `endReason = "repaired"`.
   - yellow → green by timer: `endReason = "auto_timeout"`.
3. **Yellow auto-clear:** if a yellow episode is older than `family.yellowAutoClearMinutes`
   (default 10), it returns to green automatically.
4. **Red reminder:** when a red episode is older than `family.redReminderMinutes` (default 20),
   emit a `episode.reminder` event to guardians; the dashboard shows a banner
   "Dags att avsluta? Rött har varat i 20 min." with buttons to close or keep. Red never auto-ends.
5. **Red with tasks:** when every task of the episode is `approved`, the child returns to green
   automatically and the display shows a celebration.
6. **Red without tasks:** only a guardian can end it.
7. If `child.allowRed = false`, the UI hides red for this child and the server rejects it.
8. Status changes and stars are independent. Stars can be given in any status.
9. Timers: implement as a single in-process scheduler (started from Next.js `instrumentation.ts`,
   checking every 30 s) **plus** a lazy check whenever a child's status is read. Both call the
   same idempotent service function `applyTimeouts(familyId?)`.

All transition logic lives in one pure, unit-tested module (`src/server/domain/status.ts`) and
one service that persists it in a transaction (`src/server/services/status-service.ts`).

---

## 6. User flows

### 6.1 Onboarding (guardian A)
1. `/register`: name, email, password → account created.
2. Prompted to create a family (name, e.g. "Familjen Andersson"). Default task templates are seeded.
3. Add first child: name/nickname, avatar (pick emoji + colour), birth year (optional),
   theme (faces / weather / traffic light), "allow red" (default on), "low stimulation" (default off).
4. Shown "Koppla en skärm" (connect a display) with a pairing code and instructions.
5. Lands on the dashboard.

### 6.2 Invite partner (guardian B)
1. Settings → "Bjud in din partner" → creates an invite link `/invite/<token>`; guardian copies/shares it.
2. B opens link → registers or logs in → joins the family. A guardian who already has a family
   cannot accept an invite in the MVP (show a clear message).

### 6.3 Pair a display
1. Guardian: Settings → Skärmar → "Lägg till skärm" → shows a 6-digit code (10 min).
2. Tablet: opens `/display` → not paired → redirect to `/display/pair` → enters the code and an
   optional name ("Köket") → server validates, creates `DisplayDevice`, sets cookie → `/display`.
3. Guardian sees the device in the list and can revoke it (display then returns to the pair screen).

### 6.4 The pause flow (core feature)
1. Dashboard has a large, always-visible button **"Jag behöver en paus"**.
2. Pressing it: strong press animation (ripple + scale), `navigator.vibrate(60)` where supported.
3. Breathing screen (skippable with "Hoppa över"): expanding/contracting circle,
   3 cycles × (4 s in, 6 s out), text "Andas in… / Andas ut…".
4. Choose child (skip if only one child).
5. Choose action:
   - **Gul – Paus** (warning)
   - **Röd – Dags att reparera** (only if allowed) → choose 1–3 repair tasks from templates
     (optional, can be zero) → optional private note.
   - **Avbryt – jag är lugn nu** (no change; still counts as a successful pause — show a short
     positive message "Bra jobbat att stanna upp.")
6. Confirm → status updates on all displays in < 2 s.

### 6.5 Child completes repair tasks (on the display)
1. Child taps their tile (or it is already full screen) → sees tasks as big cards with icon.
2. Optional 🔊 button reads the task aloud (Web Speech API, `sv-SE`).
3. Child taps **"Klar!"** → card shows ⏳ "Väntar på mamma/pappa" (`pending_approval`).
4. Guardians' dashboards get a live toast + pending badge: "Ali säger att hen har plockat upp leksakerna".
5. Guardian taps **Godkänn** (approve) or **Inte än** (back to `todo`).
6. When all tasks are approved → green + celebration on the display (confetti unless low stimulation).

### 6.6 Give a star
- Dashboard tile has a one-tap ⭐ button. Optional reason via long-press/secondary button.
- Display shows a short star animation on that child's tile and the new star count.

### 6.7 End red manually
- Dashboard tile in red shows **"Avsluta – tillbaka till grönt"**. Confirmation dialog not
  needed (it is a positive action); provide 5 s undo toast instead.

---

## 7. Screens & routes

Use Next.js App Router. No locale prefix in URLs (Swedish only for now, via next-intl).

| Route | Who | Purpose |
|---|---|---|
| `/` | public | Simple landing: what Paus is, links to register/login, link "Öppna skärmläge" → `/display` |
| `/register`, `/login` | public | Auth |
| `/onboarding` | guardian without family | Create family, add first child |
| `/invite/[token]` | public/guardian | Accept invite |
| `/app` | guardian | **Dashboard**: grid of child tiles (status, stars, pending approvals, quick actions), big pause button, red-reminder banners |
| `/app/pause` | guardian | Pause flow (breathing → child → action) |
| `/app/children/[id]` | guardian | Child detail: status controls, open episode + tasks, approvals, star history, recent episodes |
| `/app/settings` | guardian | Family name, timers, guardians + invite, children (CRUD), displays (pair/revoke), task templates (CRUD), delete family |
| `/display/pair` | display | Enter pairing code |
| `/display` | display | Kiosk view |

### 7.1 Dashboard (guardian, mobile-first)
- Pending approvals section at the top if any.
- Child tiles: avatar, name, status visual (small), star count, buttons: ⭐, Gul, Röd, Grön.
- Sticky bottom: big "Jag behöver en paus" button.
- Live updates via SSE (other guardian's actions appear instantly).

### 7.2 Display (kiosk, landscape tablet first)
- Layout by number of children: 1 → full screen; 2 → split; 3–4 → 2×2; 5–6 → 3×2.
- Each tile: avatar + name, large status visual (per child theme), star count, and
  - green: "Allt är bra" + stars,
  - yellow: "Vi tar en paus",
  - red: "Dags att reparera" + task cards (in the 1-child layout) or a "Se uppgifter" button that
    opens a full-screen task view for that child (with a big "Tillbaka" button).
- Minimal text; icons do the work. Very large touch targets (≥ 64 px).
- Fullscreen button (Fullscreen API). Keep screen awake (section 14.3).
- Show a small, unobtrusive connection indicator; auto-reconnect SSE with backoff.
- No navigation away from the display except a hidden "long-press 3 s on the corner" to reach
  pairing/unpair (to keep kids from leaving it).

### 7.3 Status visuals (build as inline SVG React components, no external images)
| Theme | Green | Yellow | Red |
|---|---|---|---|
| `faces` | smiling face | neutral face | sad/concerned face (NOT angry) |
| `weather` | sun | sun behind cloud | rain cloud |
| `traffic` | green light | yellow light | red light |

Low-stimulation mode: muted palette (e.g. soft sage / soft sand / soft terracotta instead of
saturated green / yellow / red), no confetti, no bounce animations, transitions ≤ 300 ms fade only.

---

## 8. Data model (Prisma, SQLite for the MVP)

Use **Prisma** with SQLite (`file:./dev.db`). Use `String` fields + TypeScript union types and zod
validation instead of Prisma enums (portable to Postgres later). IDs: `cuid()`.
The auth tables (`user`, `session`, `account`, `verification`) are generated by **Better Auth**
(`npx @better-auth/cli generate`); extend its `user` with `familyId` via Better Auth
`additionalFields`.

See `prisma/schema.prisma` for the implemented model (Family, Child, Episode, TaskTemplate,
EpisodeTask, StarEvent, DisplayDevice, PairingCode, Invite) — it follows the spec's model exactly.

### 8.1 Seeded default task templates (per new family)
| Icon | Title (sv) |
|---|---|
| 🧸 | Plocka upp efter dig |
| 🧹 | Hjälp till att städa |
| 🌬️ | Andas lugnt fem gånger |
| 💬 | Prata om vad som hände |
| 🎨 | Rita en teckning till någon |
| 🍽️ | Hjälp till med en syssla |
| 📖 | Läs en bok tillsammans |
| 🤗 | Ge en kram (om du vill) |

Avoid forced apologies ("Säg förlåt") as a default — it conflicts with principle 5.

---

## 9. Server API

Prefer **Server Actions** for guardian mutations and **Route Handlers** for the display and SSE.
Every input is validated with **zod**. Every handler resolves the caller's `familyId` from the
session (guardian) or device token (display) and **must** verify that every referenced
child/episode/task/template belongs to that family.

### 9.1 Guardian actions (`src/server/actions/*`)
- `createFamily(name)`, `updateFamilySettings({ name, yellowAutoClearMinutes, redReminderMinutes })`
- `createInvite()` → returns URL; `acceptInvite(token)`
- `createChild(...)`, `updateChild(...)`, `deleteChild(id)`, `reorderChildren(ids)`
- `setStatus({ childId, status, taskTemplateIds?, note? })` — the only entry point for transitions
- `approveTask(taskId)`, `rejectTask(taskId)`
- `giveStar({ childId, reason? })`
- `createPairingCode()` → `{ code, expiresAt }`; `revokeDisplay(id)`, `renameDisplay(id, name)`
- `createTaskTemplate`, `updateTaskTemplate`, `deleteTaskTemplate` (soft: `isActive = false`)
- `deleteFamily()` — deletes everything (cascade) and signs out all guardians

### 9.2 Display endpoints (`src/app/api/display/*`)
- `POST /api/display/pair` `{ code, name? }` → sets cookie `paus_display` (random 32-byte token,
  httpOnly, sameSite=lax, `secure` only when served over HTTPS, max-age 1 year).
  Rate-limit: 5 attempts / 10 min / IP (in-memory).
- `GET /api/display/state` → display snapshot (section 9.4).
- `POST /api/display/tasks/:id/done` → `todo` → `pending_approval` (only if the episode is open).
- `POST /api/display/unpair` → revokes itself and clears the cookie.

### 9.3 Realtime (Server-Sent Events)
- `GET /api/stream/guardian` (session auth) and `GET /api/stream/display` (device auth).
- In-process event bus: a `Map<familyId, Set<subscriber>>` stored on `globalThis` (survives dev HMR).
  `publish(familyId, event)` is called **after** each successful DB transaction.
- Heartbeat comment every 25 s. Client reconnects with exponential backoff (1 s → 30 s) and
  re-fetches the full snapshot on reconnect (events are hints, the snapshot is truth).
- Event types:
  - `child.updated` → `{ child: ChildSnapshot }` (both audiences; display version is sanitized)
  - `task.pending` → `{ childId, taskId, title }` (guardians only)
  - `star.given` → `{ childId, starCount }` (both; display plays the animation)
  - `episode.repaired` → `{ childId }` (both; display plays the celebration)
  - `episode.reminder` → `{ childId, minutes }` (guardians only)
  - `display.revoked` → `{ displayId }` (displays; the matching device goes back to pairing)
- Must work behind `next start` as a **single Node process** (runtime `nodejs`, `dynamic = "force-dynamic"`).

### 9.4 Snapshots
- `ChildSnapshot` (display): `id, displayName, avatarEmoji, avatarColor, theme, lowStimulation,
  status, starCount, tasks[] (id, title, icon, state)` — **no** `note`, **no** guardian identity
  beyond the generic word "mamma/pappa" chosen client-side.
- Guardian snapshot: the above plus `episode { id, startedAt, note, startedByName }` and pending counts.

---

## 10. Auth, security & privacy

- **Better Auth** (open-source library, runs inside the Next.js app) with the email+password
  plugin and the Prisma adapter. No email verification in the MVP.
- Configure `BETTER_AUTH_URL` and **`trustedOrigins`** to include `http://localhost:3000` **and the
  LAN address** (e.g. `http://192.168.1.20:3000`) from an env var `APP_ORIGINS` (comma-separated);
  otherwise login from the phone over LAN will fail the origin check.
- Middleware: `/app/*` and `/onboarding` require a session; `/app/*` additionally requires a family.
  `/display` requires a valid, non-revoked device token.
- Tokens (device, invite) are random 32 bytes (base64url); only **SHA-256 hashes** are stored.
  Pairing codes are hashed with a server secret (`PAUS_SECRET`).
- Passwords: handled by Better Auth (minimum 8 chars).
- Privacy: only name/nickname, avatar, optional birth year per child. No analytics, no third-party
  scripts, no external fonts at runtime (self-host via `next/font`). The SQLite file stays on the
  host machine. "Delete family" removes all data. Add a short Swedish privacy page `/integritet`.

---

## 11. UX, copy & accessibility

- Mobile-first for guardians; landscape tablet for displays.
- Tone of copy: warm, calm, non-judgemental, short. Address the guardian with "du".
- **All Swedish copy must be reviewed by a native speaker before the demo** — keep it in
  `messages/sv.json` (next-intl), never hard-coded.
- Accessibility: WCAG AA contrast, all buttons have accessible names, focus states visible,
  `prefers-reduced-motion` respected (treat as low stimulation for animations).
- Touch targets ≥ 48 px (guardian) and ≥ 64 px (display).
- Never use colour alone: each status also has a distinct face/icon and label.

Core strings live in `messages/sv.json`.

---

## 12. Tech stack (all free / open source)

| Concern | Choice |
|---|---|
| Framework | **Next.js (latest stable, App Router)** + **TypeScript (strict)** |
| Styling | **Tailwind CSS** + **shadcn/ui** |
| DB / ORM | **SQLite** + **Prisma** (switchable to Postgres later by changing the provider) |
| Auth | **Better Auth** (email + password, Prisma adapter) |
| Realtime | **Server-Sent Events** + in-process event bus |
| Validation | **zod** |
| i18n | **next-intl** (sv only, no URL prefix) |
| Animations | CSS / `motion` (Framer Motion) sparingly; `canvas-confetti` for celebration |
| Tests | **Vitest** (domain + services), **Playwright** (E2E with two browser contexts: guardian + display) |
| Lint/format | ESLint + Prettier |
| Package manager | pnpm (npm acceptable) |

---

## 13. Project structure

```
prisma/ (schema.prisma, seed.ts)   messages/sv.json
src/app/ (public)/, (auth)/, onboarding/, invite/[token]/, app/, display/, api/
src/components/ ui/ status-visuals/ guardian/ display/
src/server/ db.ts auth.ts session.ts events.ts scheduler.ts domain/status.ts services/ actions/
src/lib/ src/hooks/ src/instrumentation.ts
tests/unit tests/e2e   .env.example DECISIONS.md README.md
```

Layering rule: UI → actions/route handlers → services → Prisma. The domain module is pure and has
no imports from Next.js or Prisma. This keeps a later move to Postgres / a mobile client easy.

---

## 14. Running locally & on the home network

### 14.1 Environment — see `.env.example`.

### 14.2 Scripts
- `dev` → `next dev -H 0.0.0.0` (reachable from phone/tablet on the same Wi-Fi)
- `build && start` → `next start -H 0.0.0.0` (use this for the demo)
- `db:migrate`, `db:seed`, `db:reset`; `test`, `test:e2e`, `lint`, `typecheck`
- README must explain how to find the computer's LAN IP and open
  `http://<ip>:3000/display` on the tablet and `http://<ip>:3000` on the phone.

### 14.3 Plain-HTTP limitations on LAN (important)
Over `http://<lan-ip>` the browser is **not** a secure context, so the **Wake Lock API, service
workers (PWA install) and some clipboard features are unavailable**. Therefore:
- `useWakeLock` tries the Wake Lock API; if unavailable, falls back to a hidden, muted, looping,
  inline tiny video (NoSleep technique) started on the first tap; and the display shows a one-time
  hint: "Tips: ställ in skärmen på att aldrig släckas i surfplattans inställningar."
- Copy-invite-link uses a fallback (select text) when `navigator.clipboard` is unavailable.
- `navigator.vibrate` is optional (unsupported on iOS) — never rely on it.
- PWA manifest can be added, but install only works on `localhost` or HTTPS.
- Optional (document only, do not require): a free HTTPS tunnel such as `cloudflared tunnel --url
  http://localhost:3000` for showing the demo to someone outside the home network.

### 14.4 Why not GitHub Pages (document in README)
GitHub Pages serves static files only. Paus needs a server (auth, database, real-time sync between
the phone and the tablet), so it cannot run there. Pages may later host the landing page only.

---

## 15. Implementation plan (phases with acceptance criteria)

Each phase ends with: lint, typecheck and test green, and a short note in `DECISIONS.md` if any
decision was made. Commit after each phase.

- **Phase 0 — Project setup.** Done when: dev shows a Swedish placeholder landing page reachable
  from another device on the LAN; one sample unit test and one sample E2E test pass.
- **Phase 1 — Auth, family & children.** Better Auth with trusted origins from `APP_ORIGINS`;
  register/login/logout; onboarding; seed templates; settings (family name & timers, children
  CRUD); invite flow; `requireGuardian()`/`requireFamily()`; middleware. Done when: two guardians in
  separate browsers belong to the same family and both see the same children; a guardian of
  family X cannot read or change anything from family Y (service-level tests).
- **Phase 2 — Display pairing & real-time.** Pairing codes (6 digits, 10 min, single use, hashed),
  `/display/pair`, device cookie, revoke, rename, rate limit; event bus, both SSE endpoints,
  `useEventStream`; `/display` grid (1/2/4/6), status visuals for 3 themes, fullscreen, wake lock,
  hidden long-press exit. Done when: editing a child on the phone updates the tablet in < 2 s;
  revoking sends the display back to pairing; E2E with two contexts covers pairing + live update.
- **Phase 3 — Status & pause flow.** Pure `domain/status.ts` with full unit tests; `setStatus` in a
  transaction publishing `child.updated`; dashboard Gul/Röd/Grön; `allowRed` in UI and server;
  pause flow (press animation, vibrate, breathing, child, action incl. calm); scheduler + lazy
  checks; display yellow/red visuals; low-stim palette. Done when: pause flow on phone updates the
  tablet within 2 s; yellow auto-clears (time-mocked test); red reminder banner on both dashboards.
- **Phase 4 — Repair tasks & approvals.** Templates CRUD (soft delete, reorder); 0–3 tasks on red;
  display task cards, "Klar!", read-aloud; pending list + toast; approve / "Inte än"; auto-green +
  celebration; manual "Avsluta" with 5 s undo. Done when: E2E red with 2 tasks → done → approved →
  green + celebration; display cannot mark a closed-episode or other-family task (tests).
- **Phase 5 — Stars.** One-tap star + optional reason; ledger + cached count in one transaction;
  display animation; star history. Done when: stars persist across status changes (test) and are
  live everywhere.
- **Phase 6 — Polish & demo readiness.** Child detail page; accessibility pass; empty states; error
  toasts; `/integritet`; delete family; seed; README LAN demo guide. Done when: fresh clone →
  install, db:reset, build, start → full demo works following only the README.

---

## 16. Roadmap after the MVP (design for it, do not build yet)

Rewards (negative StarEvents), insights, visual support (bildstöd), real hosting (Postgres, shared
pub/sub, HTTPS, PWA, email), mobile app (Capacitor / React Native), teachers/classrooms.

---

## 17. Open questions (to revisit after the demo)

1. Final product name and visual identity.
2. Should approving a repair task also give a star? (Default: no.)
3. Should children be able to request a reward or a "talk" from the display?
4. Should guardians be able to belong to more than one family (separated parents)?
5. Native-speaker review of all Swedish copy; consider consulting a Swedish child psychologist.

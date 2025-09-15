# Timely Tutors

**The right tutor, at the right time.**

A premium tuition booking platform connecting students, parents and professional
tutors — with verified tutor profiles, live availability calendars, a complete
booking and payments flow, integrated messaging, progress tracking, and a
full administrative portal.

![Stack](https://img.shields.io/badge/Next.js-15-black) ![TypeScript](https://img.shields.io/badge/TypeScript-5-blue) ![Prisma](https://img.shields.io/badge/Prisma-6-teal) ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-19-blue)

---

## Features

### For everyone
- **Landing page** with live stats, featured tutors and testimonials (all computed from the database)
- **Tutor discovery** — search by subject, level, mode (online / in-person), price range, minimum rating and keyword; sort by recommendation, rating, price or experience
- **Compare tutors** side by side (up to 3)
- **Rich tutor profiles** — bio, approach, qualifications, experience, languages, availability preview and rating breakdown
- **In-app + email notifications** for every booking, payment and message event

### Student portal
- Personal dashboard: upcoming lessons, quick-booking, recommendations, favourites, progress and activity
- **Complete booking wizard** — subject → level → duration → live slot picker → notes → payment, for one-off **and recurring weekly** bookings
- Lesson history, cancellations (policy-aware refunds), rescheduling, reviews
- Payments & billing history, account settings

### Parent portal
- Manage **multiple child profiles** with per-child consent and safeguarding toggles
- Book on a child's behalf; tutors always deal with the parent account
- Family dashboard, bookings, payments and progress timelines per child

### Tutor portal
- Dashboard with today's lessons, pending requests, performance and earnings
- **Availability calendar** — weekly rules, buffer times, notice periods, blocked days, holidays and extra availability, with a live "next two weeks" slot preview
- Profile editor with **completion indicator** and a verification workflow (document upload → admin review)
- Booking management (accept / decline / reschedule / complete), **private lesson notes**, student management and progress updates
- Earnings dashboard with monthly chart and payout requests

### Admin portal
- Live platform analytics (users, bookings, revenue, commission, popular subjects)
- **Tutor verification queue** with document review and approve / reject
- User management with suspension, bookings & disputes (cancel + full refund), payments & payout processing, subject / level catalogue, commission settings and a full **audit log**

### Safety & security
- Role-based access control enforced server-side on every action
- Double-booking prevention via row-level locking and transactional conflict checks
- No raw card data — payments via Stripe with signature-verified webhooks
- Rate limiting on auth and messaging; audit logging for sensitive actions
- Safeguarding-first design for minors (UK GDPR / DPA 2018 / Children's Code aware)

---

## Architecture

```
src/
  app/
    (marketing)/      landing, tutor search, profiles, legal pages
    (auth)/           login, register, forgot/reset password
    (book)/           booking wizard (students & parents)
    (app)/            authenticated portals
      student/  parent/  tutor/  admin/  messages/
    api/              auth (Better Auth), webhooks/stripe, slots, files,
                      uploads, notifications, favourites, cron/*
  components/
    ui/               design system (tokens, buttons, dialogs, calendar bits…)
    shared/           cross-cutting UI (tutor cards, booking rows, avatars…)
    booking/          wizard, actions (cancel/reschedule/review/notes…)
    messaging/ admin/ tutor/ parent/ marketing/ settings/
  lib/
    db.ts             Prisma singleton
    auth.ts           Better Auth server (credentials + Google, roles)
    auth-client.ts    Better Auth React client
    session.ts        requireUser / requireRole helpers
    env.ts            zod-validated environment
    rate-limit.ts     in-memory token bucket
    email.ts          Resend abstraction (console fallback in dev)
    services/         domain logic
      availability.ts   slot engine (weekly rules + overrides + conflicts)
      bookings.ts       create/cancel/reschedule/respond (transactional)
      payments.ts       Stripe intents, refunds, sandbox provider
      payouts.ts        tutor earnings & payouts
      messages.ts notifications.ts reviews.ts progress.ts settings.ts
      storage.ts        file storage abstraction (local driver; S3-ready)
    queries/tutors.ts  tutor search & filtering
    actions/           server actions (bookings, profiles, children, tutor,
                       payouts, admin)
  prisma/schema.prisma  full relational model
prisma/seed.ts           rich demo dataset
tests/                   Vitest unit + integration tests
e2e/                     Playwright critical journeys
```

### Key design decisions

- **Availability** is generated from weekly rules plus date overrides, then
  filtered against bookings (expanded by the tutor's buffer) and the notice
  period. Bookings reserve their window from creation.
- **Double-booking prevention**: `createBookings` takes a `SELECT … FOR UPDATE`
  lock on the tutor row inside a transaction and re-checks conflicts before
  inserting, so concurrent requests serialize.
- **Recurring bookings** create one row per lesson sharing a
  `recurrenceGroupId`, with one payment per lesson settled by a single charge.
- **Payments** use Stripe PaymentIntents when keys are configured. Without
  keys the app runs a clearly-labelled **sandbox provider** so the entire flow
  still works locally — it is never presented as a real payment.
- **Refunds** follow the cancellation policy (100% >24h, 50% 24h–2h, 0% <2h;
  always 100% when the tutor or support cancels).
- **Payouts** are recorded and admin-approved. Production transfers would use
  Stripe Connect — see *Known limitations*.

---

## Getting started

### Prerequisites

- Node.js 20+ (developed on 26)
- PostgreSQL 14+ running locally (or any reachable Postgres)

### 1. Install and configure

```bash
npm install
cp .env.example .env
```

Fill in `.env`:

| Variable | Required | Notes |
| --- | --- | --- |
| `DATABASE_URL` | ✅ | e.g. `postgresql://USER@localhost:5432/timelytutors?schema=public` |
| `BETTER_AUTH_SECRET` | ✅ | generate with `openssl rand -base64 32` |
| `BETTER_AUTH_URL` | ✅ | `http://localhost:3000` locally |
| `NEXT_PUBLIC_APP_URL` | ✅ | `http://localhost:3000` locally |
| `STRIPE_SECRET_KEY` | optional | enables real card payments |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | optional | shown at checkout when Stripe is enabled |
| `STRIPE_WEBHOOK_SECRET` | optional | for `stripe listen --forward-to localhost:3000/api/webhooks/stripe` |
| `RESEND_API_KEY`, `EMAIL_FROM` | optional | enables transactional email (dev logs emails to console) |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | optional | shows the Google sign-in button |
| `CRON_SECRET` | optional | protects `/api/cron/*` (Vercel Cron sends it automatically) |

### 2. Create the database and migrate

```bash
createdb timelytutors   # or any name matching DATABASE_URL
npx prisma migrate dev
```

### 3. Seed demo data

```bash
npm run db:seed
```

Seeded accounts (password `Password123!` for all):

| Role | Email |
| --- | --- |
| Student | `lily.chen@timelytutors.test` |
| Student | `noah.williams@timelytutors.test` |
| Parent | `hannah.brooks@timelytutors.test` |
| Tutor | `emma.hartley@timelytutors.test` |
| Tutor (pending review) | `oliver.bennett@timelytutors.test` |
| Admin | `admin@timelytutors.test` |

### 4. Run

```bash
npm run dev        # http://localhost:3000
```

---

## Testing

```bash
npm test                          # Vitest: unit + integration (22 tests)
npx playwright install            # once — downloads Chromium & WebKit
npx playwright test               # E2E critical journeys, desktop + mobile
```

The Vitest integration tests exercise the real booking lifecycle against the
seeded database: slot generation, double-booking prevention, cancellation
refunds and unverified-tutor rejection. Re-run `npm run db:seed` afterwards to
restore a pristine demo dataset.

---

## Deployment (Vercel)

1. Push this repository to GitHub.
2. Create a **Neon** (or equivalent) Postgres database and set `DATABASE_URL`
   in the Vercel project settings.
3. Set every variable from the table above.
4. Import the project in Vercel — no build changes needed.
5. Run migrations once: `npx prisma migrate deploy` (or from Vercel's build
   step), then `npm run db:seed` once if you want demo data.
6. Cron jobs (`/api/cron/reminders` hourly, `/api/cron/cleanup` daily) are
   configured in `vercel.json` and enabled automatically on Hobby and above.

For Stripe in production, also set the webhook endpoint to
`https://<your-domain>/api/webhooks/stripe` for `payment_intent.succeeded` and
`payment_intent.payment_failed` events.

---

## Integrations requiring external credentials

| Integration | Without credentials | With credentials |
| --- | --- | --- |
| Stripe payments | Sandbox provider (labelled in UI); bookings complete without real charges | Full card payments via PaymentIntents + webhooks |
| Resend email | Emails logged to the server console; in-app notifications still work | Transactional email |
| Google OAuth | Button hidden | Google sign-in |
| File storage | Local disk under `storage/uploads` (served via authenticated `/api/files`) | Swap the `storage.ts` driver for S3/R2 in production |

---

## Known limitations & outstanding work

- **Tutor payouts** are recorded and admin-approved, but the actual money
  transfer requires Stripe Connect. The boundary is in
  `src/lib/services/payouts.ts` (`processPayout`).
- **File access control** is authenticated-only (any logged-in user can read a
  file by key). For production with sensitive attachments, use signed
  object-store URLs.
- **Reminders** rely on the cron endpoint; without a cron runner (local dev),
  reminders trigger on `GET /api/cron/reminders` or on Vercel Cron.
- **Notifications** are pull-refreshed in-app (45s polling + focus refresh);
  no websockets.
- Tutor search is compute-in-JS for rating filters and fine for a catalogue of
  thousands; at larger scale move rating aggregation into the database.
- In-person lessons don't yet surface distance-based search.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Dev server (Turbopack) |
| `npm run build` / `start` | Production build / serve |
| `npm run db:migrate` | Create and apply migrations |
| `npm run db:seed` | Seed demo data |
| `npm run db:studio` | Prisma Studio |
| `npm test` | Vitest suite |
| `npx playwright test` | E2E suite |

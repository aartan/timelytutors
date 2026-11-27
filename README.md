# Timely Tutors

Timely Tutors is a tuition booking platform connecting students, parents and professional tutors. Search verified tutors, book one-off or recurring lessons, pay securely, and track progress — with dedicated portals for students, parents, tutors and administrators.

![Timely Tutors landing page](docs/assets/landing.png)

## Find a tutor

![Timely Tutors tutor search](docs/assets/search.png)

Browse tutors by subject, level, online or in-person, price range, minimum rating and keyword, and sort by recommendation, rating, price or experience. Compare up to three tutors side by side before booking.

## Tutor profiles

![Timely Tutors tutor profile](docs/assets/profile.png)

Every tutor has a verified profile with their bio, teaching approach, qualifications, experience, languages, rating breakdown and a preview of their upcoming availability.

## Booking

![Timely Tutors booking wizard](docs/assets/booking.png)

Booking is a step-by-step wizard — subject, level, length, a live slot picker, notes, then payment. Lessons can be one-off or recurring weekly, and slots are generated from each tutor's availability calendar, so double-booking is impossible.

Cancellations follow a clear policy: full refund more than 24 hours ahead, 50% within 24 hours, and always a full refund when the tutor or support cancels.

## Student portal

![Timely Tutors student dashboard](docs/assets/student.png)

Students get a personal dashboard with upcoming lessons, quick booking, recommendations, favourites, progress and activity. Lesson history supports rescheduling, cancellations and reviews, with payments and billing in one place.

## Parent portal

Parents manage multiple child profiles with per-child consent and safeguarding toggles, and book lessons on a child's behalf. Each child has their own bookings, payments and progress timeline.

## Tutor portal

![Timely Tutors tutor availability calendar](docs/assets/calendar.png)

Tutors set weekly availability rules with buffer times, notice periods, holidays and extra availability, and see a live two-week slot preview. The portal also covers a profile completion indicator, a verification workflow (document upload followed by admin review), booking management with private lesson notes, and an earnings dashboard with payout requests.

## Admin portal

![Timely Tutors admin analytics](docs/assets/admin.png)

Administrators see live platform analytics — users, bookings, revenue, commission and popular subjects — alongside the tutor verification queue, user management with suspensions, disputes and refunds, payout processing, the subject and level catalogue, commission settings and a full audit log.

Role-based access control is enforced server-side on every action, and all pages are safeguarding-aware for minors (UK GDPR / DPA 2018 / Children's Code).

## Getting started

Requires Node.js 20+ and PostgreSQL 14+.

```bash
npm install
cp .env.example .env      # set DATABASE_URL and BETTER_AUTH_SECRET
createdb timelytutors
npx prisma migrate dev
npm run db:seed
npm run dev               # http://localhost:3000
```

The seed creates demo accounts for every role (password `Password123!` for all):

| Role | Email |
| --- | --- |
| Student | `lily.chen@timelytutors.test` |
| Parent | `hannah.brooks@timelytutors.test` |
| Tutor | `emma.hartley@timelytutors.test` |
| Admin | `admin@timelytutors.test` |

Stripe, Resend and Google OAuth are optional — without credentials, payments use a clearly-labelled sandbox provider and emails are logged to the server console.

## Technology

Built with Next.js 15 (App Router), TypeScript, Prisma, PostgreSQL, Better Auth, Stripe, Resend, Tailwind CSS, Vitest and Playwright.

*Screenshots use demo data.*

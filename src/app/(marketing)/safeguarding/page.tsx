import type { Metadata } from "next";

export const metadata: Metadata = { title: "Safeguarding policy" };

export default function SafeguardingPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
      <h1 className="font-display text-3xl font-semibold tracking-tight">
        Safeguarding policy
      </h1>
      <p className="mt-3 text-sm text-muted-foreground">
        Timely Tutors · Updated November 2025
      </p>
      <div className="mt-8 space-y-6 text-sm leading-relaxed text-muted-foreground">
        <section>
          <h2 className="mb-1.5 text-base font-semibold text-foreground">1. Our commitment</h2>
          <p>
            Timely Tutors is committed to safeguarding the welfare of all
            learners, particularly children and vulnerable adults. This policy
            applies to every user of the platform and aligns with UK
            legislation including the Children Act 1989/2004 and Keeping
            Children Safe in Education.
          </p>
        </section>
        <section>
          <h2 className="mb-1.5 text-base font-semibold text-foreground">2. Identity & suitability checks</h2>
          <p>
            All tutors must complete identity verification before accepting
            bookings. Tutors teaching under-18s are strongly encouraged to hold
            an Enhanced DBS certificate. We review applications before approval
            and may reject or suspend accounts at any time.
          </p>
        </section>
        <section>
          <h2 className="mb-1.5 text-base font-semibold text-foreground">3. Communication</h2>
          <p>
            All learner-tutor communication happens on-platform. Minors do not
            hold accounts; their parent or guardian communicates on their
            behalf. Parents control whether a child&apos;s first name is shown
            to tutors and whether tutors may discuss the child in messages.
          </p>
        </section>
        <section>
          <h2 className="mb-1.5 text-base font-semibold text-foreground">4. Reporting concerns</h2>
          <p>
            If you have a concern about any user, report it immediately to
            safety@timelytutors.app or use the in-app support link. We respond
            within one working day and will involve statutory authorities where
            appropriate.
          </p>
        </section>
      </div>
    </div>
  );
}

import type { Metadata } from "next";

export const metadata: Metadata = { title: "Terms of service" };

function Legal({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
      <h1 className="font-display text-3xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-3 text-sm text-muted-foreground">Timely Tutors · Updated November 2025</p>
      <div className="mt-8 space-y-6 text-sm leading-relaxed text-muted-foreground">
        {children}
      </div>
    </div>
  );
}

export default function TermsPage() {
  return (
    <Legal title="Terms of service">
      <section>
        <h2 className="mb-1.5 text-base font-semibold text-foreground">1. The service</h2>
        <p>
          Timely Tutors is a marketplace connecting learners (and their parents
          or guardians) with independent tutors. Tutors are not employees of
          Timely Tutors; lessons are delivered under the tutor&apos;s own
          professional responsibility.
        </p>
      </section>
      <section>
        <h2 className="mb-1.5 text-base font-semibold text-foreground">2. Accounts</h2>
        <p>
          You must be 18 or older to hold an account. Parents and guardians may
          create child profiles and act on a child&apos;s behalf. Keep your
          credentials secure; you are responsible for activity on your account.
        </p>
      </section>
      <section>
        <h2 className="mb-1.5 text-base font-semibold text-foreground">3. Bookings & payment</h2>
        <p>
          Payment is taken at booking via Stripe. The platform retains a
          commission as displayed at checkout. Tutors must be verified before
          accepting bookings. Bookings made with tutors who require approval
          remain pending until accepted.
        </p>
      </section>
      <section>
        <h2 className="mb-1.5 text-base font-semibold text-foreground">4. Cancellations & refunds</h2>
        <p>
          Students receive a 100% refund when cancelling more than 24 hours
          before a lesson, 50% between 24 and 2 hours before, and no refund
          within 2 hours. Tutors who cancel always trigger a full refund.
        </p>
      </section>
      <section>
        <h2 className="mb-1.5 text-base font-semibold text-foreground">5. Conduct</h2>
        <p>
          Harassment, discrimination, or misuse of the platform (including
          exchanging off-platform contact details with minors) leads to
          immediate suspension and may be reported to authorities.
        </p>
      </section>
      <section>
        <h2 className="mb-1.5 text-base font-semibold text-foreground">6. Liability</h2>
        <p>
          To the maximum extent permitted by law, Timely Tutors is not liable
          for the quality of lessons delivered by tutors. Nothing in these
          terms limits liability for fraud or where liability cannot be
          excluded by law.
        </p>
      </section>
    </Legal>
  );
}

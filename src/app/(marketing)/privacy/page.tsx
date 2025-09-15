import type { Metadata } from "next";

export const metadata: Metadata = { title: "Privacy policy" };

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
      <h1 className="font-display text-3xl font-semibold tracking-tight">
        Privacy policy
      </h1>
      <p className="mt-3 text-sm text-muted-foreground">Timely Tutors · Updated November 2025</p>
      <div className="mt-8 space-y-6 text-sm leading-relaxed text-muted-foreground">
        <section>
          <h2 className="mb-1.5 text-base font-semibold text-foreground">1. Who we are</h2>
          <p>
            Timely Tutors Ltd is the data controller for personal data
            processed through this platform, in accordance with the UK GDPR and
            the Data Protection Act 2018.
          </p>
        </section>
        <section>
          <h2 className="mb-1.5 text-base font-semibold text-foreground">2. Data we hold</h2>
          <p>
            Account data (name, email), profile data (biographies, subjects,
            qualifications), child profile data provided by parents (first
            name, date of birth, learning level), booking and payment records,
            on-platform messages, and verification documents.
          </p>
        </section>
        <section>
          <h2 className="mb-1.5 text-base font-semibold text-foreground">3. Payments</h2>
          <p>
            Card details are collected and processed by Stripe, our payment
            processor. We never store raw card numbers; we hold only payment
            references and amounts.
          </p>
        </section>
        <section>
          <h2 className="mb-1.5 text-base font-semibold text-foreground">4. Children&apos;s data</h2>
          <p>
            We minimise the personal data we hold about children and design our
            service around the Age Appropriate Design Code. Parental consent is
            managed per child profile, and children never interact with the
            platform directly.
          </p>
        </section>
        <section>
          <h2 className="mb-1.5 text-base font-semibold text-foreground">5. Your rights</h2>
          <p>
            You may access, correct, export or erase your personal data at any
            time by emailing privacy@timelytutors.app. We respond to all
            subject access requests within 30 days.
          </p>
        </section>
      </div>
    </div>
  );
}

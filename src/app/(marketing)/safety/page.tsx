import type { Metadata } from "next";

export const metadata: Metadata = { title: "Trust & safety" };

export default function SafetyPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
      <h1 className="font-display text-3xl font-semibold tracking-tight">
        Trust & safety
      </h1>
      <p className="mt-3 text-muted-foreground">
        Every decision on Timely Tutors starts with one question: is this safe
        for the learner?
      </p>
      <div className="mt-8 space-y-6 text-sm leading-relaxed">
        {[
          {
            title: "Verified tutors",
            body: "No tutor can accept bookings until they've passed identity verification and submitted supporting documents (photo ID, qualifications, and — strongly encouraged for under-18 tuition — a DBS certificate). Applications are reviewed by a human, not just an algorithm.",
          },
          {
            title: "Protected payments",
            body: "Card payments are processed by Stripe and never touch our servers. Refunds follow a transparent policy: full refunds more than 24 hours ahead, 50% within 24 hours, and a full refund whenever a tutor cancels.",
          },
          {
            title: "Safeguarding by design",
            body: "Children never hold their own accounts. Parents and guardians book, pay, communicate and manage consent on their behalf, and can control exactly what information tutors see. All messaging stays on-platform, with no exchange of personal contact details.",
          },
          {
            title: "Your data, your rights",
            body: "We follow UK GDPR and the Data Protection Act 2018, and we've designed the platform around the Age Appropriate Design Code. You can export or erase your data at any time by contacting support@timelytutors.app.",
          },
        ].map((s) => (
          <section key={s.title}>
            <h2 className="mb-1.5 text-base font-semibold">{s.title}</h2>
            <p className="text-muted-foreground">{s.body}</p>
          </section>
        ))}
      </div>
      <p className="mt-10 rounded-xl border bg-card p-5 text-sm text-muted-foreground shadow-soft">
        Have a safeguarding concern? Email{" "}
        <a href="mailto:safety@timelytutors.app" className="font-medium text-primary hover:underline">
          safety@timelytutors.app
        </a>{" "}
        — it goes straight to our trained safeguarding team.
      </p>
    </div>
  );
}

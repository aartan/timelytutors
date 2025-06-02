import Link from "next/link";
import { Logo } from "@/components/shared/logo";

const COLUMNS = [
  {
    title: "Platform",
    links: [
      { href: "/tutors", label: "Find tutors" },
      { href: "/register", label: "Student sign up" },
      { href: "/register", label: "Parent sign up" },
      { href: "/register", label: "Become a tutor" },
    ],
  },
  {
    title: "Support",
    links: [
      { href: "/safety", label: "Trust & safety" },
      { href: "/#how-it-works", label: "How it works" },
      { href: "/#pricing", label: "Pricing" },
      { href: "/#faq", label: "FAQ" },
    ],
  },
  {
    title: "Legal",
    links: [
      { href: "/privacy", label: "Privacy policy" },
      { href: "/terms", label: "Terms of service" },
      { href: "/safeguarding", label: "Safeguarding" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="border-t bg-card">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-[1.4fr_repeat(3,1fr)]">
          <div>
            <Logo />
            <p className="mt-4 max-w-xs text-sm text-muted-foreground">
              The right tutor, at the right time. Verified tutors for every
              subject, bookable in minutes.
            </p>
            <p className="mt-6 text-xs text-muted-foreground">
              © {new Date().getFullYear()} Timely Tutors Ltd. All rights reserved.
            </p>
          </div>
          {COLUMNS.map((col) => (
            <div key={col.title}>
              <h3 className="text-sm font-semibold">{col.title}</h3>
              <ul className="mt-3.5 space-y-2.5">
                {col.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="mt-10 border-t pt-6 text-xs leading-relaxed text-muted-foreground">
          Timely Tutors is committed to safeguarding. All tutors are identity-checked,
          and we follow UK GDPR, the Data Protection Act 2018 and the Children&apos;s Code
          when handling personal data. If you have a safeguarding concern, email
          safety@timelytutors.app.
        </p>
      </div>
    </footer>
  );
}

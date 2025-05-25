import { StarRating } from "@/components/shared/star-rating";
import { Logo } from "@/components/shared/logo";

export function AuthShell({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      {/* Brand panel */}
      <aside className="relative hidden overflow-hidden border-r bg-card lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div className="bg-dot-grid pointer-events-none absolute inset-0 opacity-40 [mask-image:radial-gradient(ellipse_at_top_left,black,transparent_70%)]" />
        <Logo className="relative" />
        <div className="relative max-w-md">
          <p className="font-display text-3xl leading-snug tracking-tight text-balance">
            &ldquo;The lesson booking flow is the smoothest I&rsquo;ve used —
            and the progress notes keep us on track every week.&rdquo;
          </p>
          <div className="mt-6 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-soft text-sm font-semibold text-primary-soft-foreground">
              SM
            </div>
            <div>
              <p className="text-sm font-medium">Sarah M.</p>
              <p className="text-sm text-muted-foreground">Parent of two GCSE students</p>
            </div>
            <StarRating value={5} className="ml-auto" showValue={false} />
          </div>
        </div>
        <p className="relative text-xs text-muted-foreground">
          © {new Date().getFullYear()} Timely Tutors · The right tutor, at the right time.
        </p>
      </aside>

      {/* Form panel */}
      <main className="flex flex-col px-6 py-10 sm:px-12">
        <div className="mb-10 lg:hidden">
          <Logo />
        </div>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center">
          <div className="mb-8">
            <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
            {description && (
              <p className="mt-1.5 text-sm text-muted-foreground">{description}</p>
            )}
          </div>
          {children}
          {footer && <div className="mt-8 text-center text-sm">{footer}</div>}
        </div>
      </main>
    </div>
  );
}

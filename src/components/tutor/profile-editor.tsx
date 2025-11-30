"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BadgeCheck,
  CheckCircle2,
  FileText,
  Plus,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FieldError } from "@/components/shared/form";
import { cn, uploadErrorMessage } from "@/lib/utils";
import { initials } from "@/lib/format";
import { VERIFICATION_LABELS } from "@/lib/permissions";
import {
  addExperienceAction,
  addQualificationAction,
  deleteExperienceAction,
  deleteQualificationAction,
  deleteVerificationDocAction,
  saveTutorProfileAction,
  saveTutorSubjectsAction,
  submitForVerificationAction,
  uploadVerificationDocAction,
} from "@/lib/actions/tutor-actions";

interface EditorProps {
  user: { name: string; email: string; image: string | null };
  profile: {
    slug: string;
    headline: string | null;
    bio: string | null;
    teachingApproach: string | null;
    experienceYears: number;
    hourlyRate: number;
    lessonDurations: number[];
    bufferMinutes: number;
    noticeHours: number;
    maxAdvanceDays: number;
    teachesOnline: boolean;
    teachesInPerson: boolean;
    inPersonCity: string | null;
    languages: string[];
    requiresApproval: boolean;
    verificationStatus: string;
  };
  subjects: { id: string; name: string; color: string | null }[];
  levels: { id: string; name: string }[];
  selectedSubjects: Record<string, string[]>;
  qualifications: { id: string; title: string; institution: string | null; year: number | null }[];
  experience: { id: string; title: string; organisation: string | null; startYear: number | null; endYear: number | null }[];
  documents: { id: string; type: string; fileName: string }[];
}

const DURATIONS = [30, 45, 60, 90, 120];

export function TutorProfileEditor(props: EditorProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const run = (
    action: (fd: FormData) => Promise<{ ok: boolean; error?: string }>,
    fd: FormData,
    success = "Saved"
  ) => {
    setError(null);
    startTransition(async () => {
      const result = await action(fd);
      if (result.ok) {
        toast.success(success);
        router.refresh();
      } else {
        setError(result.error ?? "Something went wrong.");
      }
    });
  };

  const completion = useMemo(() => {
    const checks = [
      Boolean(props.profile.headline),
      Boolean(props.profile.bio && props.profile.bio.length >= 20),
      props.profile.experienceYears > 0 || props.qualifications.length > 0,
      Object.keys(props.selectedSubjects).length > 0,
      props.documents.length > 0,
      props.profile.verificationStatus === "VERIFIED",
    ];
    const done = checks.filter(Boolean).length;
    return {
      pct: Math.round((done / checks.length) * 100),
      missing: [
        !checks[0] && "Add a headline",
        !checks[1] && "Write a short bio",
        !checks[2] && "Add experience or a qualification",
        !checks[3] && "Choose subjects and levels",
        !checks[4] && "Upload a verification document",
        !checks[5] && "Submit for verification",
      ].filter(Boolean) as string[],
    };
  }, [props]);

  const vStatus = props.profile.verificationStatus;
  const vMeta = VERIFICATION_LABELS[vStatus] ?? VERIFICATION_LABELS.UNVERIFIED;

  return (
    <div className="space-y-6">
      {/* Completion + status */}
      <div className="rounded-xl border bg-card p-5 shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Avatar className="h-12 w-12">
              <AvatarImage src={props.user.image ?? undefined} />
              <AvatarFallback>{initials(props.user.name)}</AvatarFallback>
            </Avatar>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-semibold tracking-tight">{props.user.name}</h1>
                <Badge variant={vMeta.tone}>{vMeta.label}</Badge>
              </div>
              <Link
                href={`/tutors/${props.profile.slug}`}
                className="text-xs text-muted-foreground hover:text-primary hover:underline"
              >
                View public profile →
              </Link>
            </div>
          </div>
          <div className="w-full max-w-xs">
            <div className="mb-1.5 flex justify-between text-xs">
              <span className="font-medium">Profile completion</span>
              <span className="tabular-nums text-muted-foreground">{completion.pct}%</span>
            </div>
            <Progress value={completion.pct} />
          </div>
        </div>
        {completion.missing.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {completion.missing.map((m) => (
              <Badge key={m} variant="warning" className="font-normal">
                {m}
              </Badge>
            ))}
          </div>
        )}
      </div>

      {error && <FieldError message={error} />}

      <Tabs defaultValue="details">
        <TabsList>
          <TabsTrigger value="details">Details</TabsTrigger>
          <TabsTrigger value="subjects">Subjects & levels</TabsTrigger>
          <TabsTrigger value="background">Qualifications & experience</TabsTrigger>
          <TabsTrigger value="verification">Verification</TabsTrigger>
        </TabsList>

        {/* ---------------------------------------------------- Details */}
        <TabsContent value="details">
          <form
            action={(fd) => run(saveTutorProfileAction, fd, "Profile saved")}
            className="space-y-6 rounded-xl border bg-card p-6 shadow-soft"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="name">Full name</Label>
                <Input id="name" name="name" defaultValue={props.user.name} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="headline">Headline</Label>
                <Input
                  id="headline"
                  name="headline"
                  defaultValue={props.profile.headline ?? ""}
                  placeholder="e.g. Maths specialist — GCSE & A-Level"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bio">Bio</Label>
              <Textarea
                id="bio"
                name="bio"
                rows={5}
                defaultValue={props.profile.bio ?? ""}
                placeholder="Introduce yourself: your background, who you teach and what makes your lessons great."
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="approach">Teaching approach</Label>
              <Textarea
                id="approach"
                name="teachingApproach"
                rows={3}
                defaultValue={props.profile.teachingApproach ?? ""}
                placeholder="How do you structure lessons?"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="rate">Hourly rate (£)</Label>
                <Input
                  id="rate"
                  name="hourlyRate"
                  type="number"
                  min={5}
                  max={500}
                  step={1}
                  defaultValue={props.profile.hourlyRate}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="years">Years of experience</Label>
                <Input
                  id="years"
                  name="experienceYears"
                  type="number"
                  min={0}
                  max={60}
                  defaultValue={props.profile.experienceYears}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="languages">Languages (comma separated)</Label>
                <Input
                  id="languages"
                  name="languages"
                  defaultValue={props.profile.languages.join(", ")}
                  placeholder="English, French"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Lesson durations offered</Label>
              <div className="flex flex-wrap gap-2">
                {DURATIONS.map((d) => {
                  const checked = props.profile.lessonDurations.includes(d);
                  return (
                    <label key={d} className="flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-sm">
                      <Checkbox name="lessonDurations" value={d} defaultChecked={checked} />
                      {d} min
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="buffer">Buffer between lessons (min)</Label>
                <Input id="buffer" name="bufferMinutes" type="number" min={0} max={120} defaultValue={props.profile.bufferMinutes} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="notice">Booking notice (hours)</Label>
                <Input id="notice" name="noticeHours" type="number" min={0} max={240} defaultValue={props.profile.noticeHours} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="advance">Book up to (days ahead)</Label>
                <Input id="advance" name="maxAdvanceDays" type="number" min={1} max={120} defaultValue={props.profile.maxAdvanceDays} />
              </div>
            </div>

            <div className="space-y-4 rounded-lg border bg-secondary/30 p-4">
              <label className="flex items-center justify-between gap-3">
                <span className="text-sm font-medium">I teach online</span>
                <Switch name="teachesOnline" defaultChecked={props.profile.teachesOnline} />
              </label>
              <label className="flex items-center justify-between gap-3">
                <span className="text-sm font-medium">I teach in person</span>
                <Switch name="teachesInPerson" defaultChecked={props.profile.teachesInPerson} />
              </label>
              <div className="space-y-1.5">
                <Label htmlFor="city">City (for in-person lessons)</Label>
                <Input id="city" name="inPersonCity" defaultValue={props.profile.inPersonCity ?? ""} />
              </div>
              <label className="flex items-center justify-between gap-3">
                <span className="text-sm">
                  <span className="font-medium">Approve requests manually</span>
                  <span className="block text-xs text-muted-foreground">
                    New bookings stay pending until you accept them.
                  </span>
                </span>
                <Switch name="requiresApproval" defaultChecked={props.profile.requiresApproval} />
              </label>
            </div>

            <Button type="submit" loading={pending}>
              Save details
            </Button>
          </form>
        </TabsContent>

        {/* --------------------------------------------------- Subjects */}
        <TabsContent value="subjects">
          <SubjectsForm
            subjects={props.subjects}
            levels={props.levels}
            selected={props.selectedSubjects}
            onError={setError}
          />
        </TabsContent>

        {/* ------------------------------------------------ Background */}
        <TabsContent value="background">
          <div className="grid gap-6 lg:grid-cols-2">
            <QualificationsPanel
              items={props.qualifications}
              onError={setError}
            />
            <ExperiencePanel items={props.experience} onError={setError} />
          </div>
        </TabsContent>

        {/* ---------------------------------------------- Verification */}
        <TabsContent value="verification">
          <VerificationPanel
            status={vStatus}
            documents={props.documents}
            onError={setError}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Subjects
// ---------------------------------------------------------------------------

function SubjectsForm({
  subjects,
  levels,
  selected,
  onError,
}: {
  subjects: { id: string; name: string; color: string | null }[];
  levels: { id: string; name: string }[];
  selected: Record<string, string[]>;
  onError: (e: string | null) => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [state, setState] = useState<Record<string, string[]>>(selected);

  function toggle(subjectId: string, levelId: string) {
    setState((prev) => {
      const current = prev[subjectId] ?? [];
      const next = current.includes(levelId)
        ? current.filter((l) => l !== levelId)
        : [...current, levelId];
      return { ...prev, [subjectId]: next };
    });
  }

  function save() {
    onError(null);
    const fd = new FormData();
    fd.set("subjects", JSON.stringify(state));
    startTransition(async () => {
      try {
        const result = await saveTutorSubjectsAction(fd);
        if (result.ok) {
          toast.success("Subjects saved");
          router.refresh();
        } else {
          onError(result.error ?? "Couldn't save.");
        }
      } catch {
        onError("Couldn't save subjects — please try again.");
      }
    });
  }

  return (
    <div className="space-y-4 rounded-xl border bg-card p-6 shadow-soft">
      <p className="text-sm text-muted-foreground">
        Choose the subjects you teach and the levels you support for each.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {subjects.map((s) => {
          const chosen = state[s.id] ?? [];
          return (
            <fieldset
              key={s.id}
              className={cn(
                "rounded-lg border p-4 transition-colors",
                chosen.length > 0 ? "border-primary/40 bg-primary-soft/40" : ""
              )}
            >
              <legend className="px-1 text-sm font-semibold">{s.name}</legend>
              <div className="flex flex-wrap gap-1.5">
                {levels.map((l) => (
                  <button
                    key={l.id}
                    onClick={() => toggle(s.id, l.id)}
                    aria-pressed={chosen.includes(l.id)}
                    className={cn(
                      "cursor-pointer rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                      chosen.includes(l.id)
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border text-muted-foreground hover:border-input"
                    )}
                  >
                    {l.name}
                  </button>
                ))}
              </div>
            </fieldset>
          );
        })}
      </div>
      <Button onClick={save} loading={pending}>
        Save subjects
      </Button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Qualifications & experience
// ---------------------------------------------------------------------------

function QualificationsPanel({
  items,
  onError,
}: {
  items: { id: string; title: string; institution: string | null; year: number | null }[];
  onError: (e: string | null) => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function add(fd: FormData) {
    onError(null);
    startTransition(async () => {
      try {
        const result = await addQualificationAction(fd);
        if (result.ok) {
          toast.success("Qualification added");
          router.refresh();
        } else {
          onError(result.error ?? "Couldn't add.");
        }
      } catch {
        onError("Couldn't add the qualification — please try again.");
      }
    });
  }
  function remove(id: string) {
    const fd = new FormData();
    fd.set("id", id);
    startTransition(async () => {
      try {
        await deleteQualificationAction(fd);
        router.refresh();
      } catch {
        toast.error("Couldn't remove — please try again.");
      }
    });
  }

  return (
    <section className="rounded-xl border bg-card p-6 shadow-soft">
      <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold">
        <BadgeCheck className="h-4 w-4 text-success" /> Qualifications
      </h2>
      <ul className="mb-5 space-y-2">
        {items.map((q) => (
          <li key={q.id} className="flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-sm">
            <div>
              <p className="font-medium">{q.title}</p>
              <p className="text-xs text-muted-foreground">
                {[q.institution, q.year].filter(Boolean).join(" · ")}
              </p>
            </div>
            <button
              onClick={() => remove(q.id)}
              className="cursor-pointer text-muted-foreground hover:text-destructive"
              aria-label="Remove qualification"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </li>
        ))}
        {items.length === 0 && (
          <p className="py-3 text-sm text-muted-foreground">No qualifications yet.</p>
        )}
      </ul>
      <form action={add} className="space-y-3 rounded-lg border bg-secondary/30 p-4">
        <Input name="title" placeholder="Qualification, e.g. PGCE Secondary Maths" required />
        <div className="grid grid-cols-2 gap-3">
          <Input name="institution" placeholder="Institution" />
          <Input name="year" type="number" min={1950} max={2030} placeholder="Year" />
        </div>
        <Button type="submit" size="sm" variant="outline" loading={pending}>
          <Plus className="h-3.5 w-3.5" /> Add
        </Button>
      </form>
    </section>
  );
}

function ExperiencePanel({
  items,
  onError,
}: {
  items: { id: string; title: string; organisation: string | null; startYear: number | null; endYear: number | null }[];
  onError: (e: string | null) => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function add(fd: FormData) {
    onError(null);
    startTransition(async () => {
      try {
        const result = await addExperienceAction(fd);
        if (result.ok) {
          toast.success("Experience added");
          router.refresh();
        } else {
          onError(result.error ?? "Couldn't add.");
        }
      } catch {
        onError("Couldn't add the role — please try again.");
      }
    });
  }
  function remove(id: string) {
    const fd = new FormData();
    fd.set("id", id);
    startTransition(async () => {
      try {
        await deleteExperienceAction(fd);
        router.refresh();
      } catch {
        toast.error("Couldn't remove — please try again.");
      }
    });
  }

  return (
    <section className="rounded-xl border bg-card p-6 shadow-soft">
      <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold">
        <FileText className="h-4 w-4 text-primary-soft-foreground" /> Experience
      </h2>
      <ul className="mb-5 space-y-2">
        {items.map((e) => (
          <li key={e.id} className="flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-sm">
            <div>
              <p className="font-medium">{e.title}</p>
              <p className="text-xs text-muted-foreground">
                {e.organisation}
                {e.startYear ? ` · ${e.startYear} – ${e.endYear ?? "present"}` : ""}
              </p>
            </div>
            <button
              onClick={() => remove(e.id)}
              className="cursor-pointer text-muted-foreground hover:text-destructive"
              aria-label="Remove experience"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </li>
        ))}
        {items.length === 0 && (
          <p className="py-3 text-sm text-muted-foreground">No experience listed yet.</p>
        )}
      </ul>
      <form action={add} className="space-y-3 rounded-lg border bg-secondary/30 p-4">
        <Input name="title" placeholder="Role, e.g. Maths Teacher" required />
        <Input name="organisation" placeholder="Organisation" />
        <div className="grid grid-cols-2 gap-3">
          <Input name="startYear" type="number" min={1950} max={2030} placeholder="Start year" />
          <Input name="endYear" type="number" min={1950} max={2030} placeholder="End year (blank = present)" />
        </div>
        <Button type="submit" size="sm" variant="outline" loading={pending}>
          <Plus className="h-3.5 w-3.5" /> Add
        </Button>
      </form>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Verification
// ---------------------------------------------------------------------------

function VerificationPanel({
  status,
  documents,
  onError,
}: {
  status: string;
  documents: { id: string; type: string; fileName: string }[];
  onError: (e: string | null) => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [docType, setDocType] = useState("ID");

  const DOC_LABELS: Record<string, string> = {
    ID: "Photo ID",
    QUALIFICATION: "Qualification certificate",
    DBS: "DBS certificate",
    OTHER: "Other",
  };

  function upload(fd: FormData) {
    onError(null);
    fd.set("docType", docType);
    startTransition(async () => {
      try {
        const result = await uploadVerificationDocAction(fd);
        if (result.ok) {
          toast.success("Document uploaded");
          router.refresh();
        } else {
          onError(result.error ?? "Upload failed.");
        }
      } catch (err) {
        // Transport-level failures (e.g. payload too large) never reach the
        // action — surface them as a friendly message instead of crashing.
        toast.error(uploadErrorMessage(err));
      }
    });
  }

  function remove(id: string) {
    const fd = new FormData();
    fd.set("docId", id);
    startTransition(async () => {
      try {
        await deleteVerificationDocAction(fd);
        router.refresh();
      } catch {
        toast.error("Couldn't remove — please try again.");
      }
    });
  }

  function submit() {
    onError(null);
    startTransition(async () => {
      try {
        const result = await submitForVerificationAction();
        if (result.ok) {
          toast.success("Submitted! We'll review your profile shortly.");
          router.refresh();
        } else {
          onError(result.error ?? "Couldn't submit.");
        }
      } catch {
        onError("Couldn't submit — please try again.");
      }
    });
  }

  return (
    <div className="space-y-6 rounded-xl border bg-card p-6 shadow-soft">
      <div className="flex items-start gap-3">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-success" />
        <div>
          <p className="text-sm font-semibold">Verification</p>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            Every tutor is identity-checked before bookings open. Upload a photo
            ID and your qualifications — DBS certificates are strongly encouraged
            when teaching under-18s.
          </p>
        </div>
      </div>

      <ul className="space-y-2">
        {documents.map((d) => (
          <li key={d.id} className="flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-sm">
            <div className="flex items-center gap-3">
              <Badge variant="soft">{DOC_LABELS[d.type] ?? d.type}</Badge>
              <span className="truncate font-medium">{d.fileName}</span>
            </div>
            <button
              onClick={() => remove(d.id)}
              className="cursor-pointer text-muted-foreground hover:text-destructive"
              aria-label="Remove document"
            >
              <X className="h-4 w-4" />
            </button>
          </li>
        ))}
        {documents.length === 0 && (
          <li className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
            No documents uploaded yet.
          </li>
        )}
      </ul>

      <form action={upload} className="flex flex-wrap items-end gap-3 rounded-lg border bg-secondary/30 p-4">
        <div className="space-y-1.5">
          <Label htmlFor="doc-type">Document type</Label>
          <Select id="doc-type" value={docType} onChange={(e) => setDocType(e.target.value)}>
            {Object.entries(DOC_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </div>
        <label className="cursor-pointer">
          <span className="inline-flex h-9 items-center gap-2 rounded-lg border border-input bg-card px-4 text-sm font-medium shadow-soft hover:bg-secondary">
            <Upload className="h-4 w-4" /> Choose file
          </span>
          <input
            type="file"
            name="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f && f.size > 5 * 1024 * 1024) {
                toast.error("File must be under 5MB");
                e.target.value = "";
                return;
              }
              if (f) e.currentTarget.form?.requestSubmit();
            }}
          />
        </label>
        <p className="text-xs text-muted-foreground">PDF or image, up to 5MB.</p>
      </form>

      {(status === "UNVERIFIED" || status === "REJECTED") && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-warning/30 bg-warning/5 p-4">
          <p className="text-sm">
            {status === "REJECTED"
              ? "Your previous application wasn't approved. Review your details, then resubmit."
              : "Once your profile is complete, submit it for review."}
          </p>
          <Button onClick={submit} loading={pending}>
            <CheckCircle2 className="h-4 w-4" /> Submit for verification
          </Button>
        </div>
      )}
      <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span className="font-medium">Before you submit, make sure you have:</span>
        <span>a headline &amp; bio</span>·<span>subjects &amp; levels</span>·
        <span>
          weekly availability on the{" "}
          <Link
            href="/tutor/calendar"
            className="font-medium text-primary hover:underline"
          >
            Calendar page
          </Link>
        </span>
        ·<span>an ID or DBS document</span>
      </p>
      {status === "PENDING" && (
        <div className="rounded-lg border border-primary/30 bg-primary-soft p-4 text-sm text-primary-soft-foreground">
          Your profile is under review. We&apos;ll notify you as soon as it&apos;s
          approved — typically within 2 working days.
        </div>
      )}
      {status === "VERIFIED" && (
        <div className="flex items-center gap-2 rounded-lg border border-success/30 bg-success/5 p-4 text-sm text-success">
          <BadgeCheck className="h-4 w-4" /> You&apos;re verified and accepting bookings.
        </div>
      )}
    </div>
  );
}

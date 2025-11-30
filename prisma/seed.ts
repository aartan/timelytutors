/* eslint-disable no-console */
import { PrismaClient, Prisma } from "@prisma/client";
import {
  addDays,
  addHours,
  addWeeks,
  setHours,
  setMinutes,
  startOfDay,
} from "date-fns";
import { auth } from "../src/lib/auth";

const db = new PrismaClient();

const DEMO_PASSWORD = "Password123!";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function createUser(input: {
  name: string;
  email: string;
  role: "STUDENT" | "PARENT" | "TUTOR" | "ADMIN";
  image?: string;
}) {
  const res = await auth.api.signUpEmail({
    body: {
      name: input.name,
      email: input.email,
      password: DEMO_PASSWORD,
      role: input.role,
    },
    headers: new Headers(),
    returnHeaders: false,
  });
  const createdUser = (res as { user?: { id: string }; error?: unknown }).user;
  if (!createdUser?.id) {
    console.dir(res, { depth: 6 });
    throw new Error(`Seed: could not create ${input.email}`);
  }
  const user = await db.user.update({
    where: { id: createdUser.id },
    data: {
      emailVerified: true,
      ...(input.image ? { image: input.image } : {}),
    },
  });
  return user;
}

function minutesToLabel(m: number) {
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

function at(day: Date, minute: number): Date {
  return setMinutes(setHours(startOfDay(day), Math.floor(minute / 60)), minute % 60);
}

// ---------------------------------------------------------------------------
// Clean slate
// ---------------------------------------------------------------------------

async function clean() {
  const tables = [
    "AuditLog",
    "Notification",
    "Message",
    "ConversationParticipant",
    "Conversation",
    "Review",
    "Payout",
    "Payment",
    "LessonNote",
    "ProgressRecord",
    "Booking",
    "Favourite",
    "TutorAvailabilityOverride",
    "TutorAvailability",
    "TutorSubjectLevel",
    "TutorSubject",
    "TutorExperience",
    "TutorQualification",
    "VerificationDocument",
    "TutorProfile",
    "ChildSubject",
    "ChildProfile",
    "ParentProfile",
    "StudentProfile",
    "Subject",
    "EducationLevel",
    "PlatformSetting",
    "Session",
    "Account",
    "Verification",
    "User",
  ];
  for (const t of tables) {
    await (db as unknown as Record<string, { deleteMany: () => Promise<unknown> }>)[t].deleteMany();
  }
}

// ---------------------------------------------------------------------------
// Catalogue
// ---------------------------------------------------------------------------

async function seedCatalogue() {
  const subjects = [
    ["Mathematics", "Sigma", "#4f46e5", "From core numeracy to further maths."],
    ["English", "BookOpen", "#dc2626", "Literature, language and essay craft."],
    ["Physics", "Atom", "#0284c7", "Mechanics, waves, electricity and beyond."],
    ["Chemistry", "FlaskConical", "#059669", "Reactions, bonding and organic chemistry."],
    ["Biology", "Leaf", "#16a34a", "Cells, systems and life sciences."],
    ["Computer Science", "Code2", "#7c3aed", "Programming, algorithms and theory."],
    ["French", "Languages", "#f59e0b", "Conversation, grammar and exam prep."],
    ["Spanish", "MessageCircle", "#ea580c", "Conversation, grammar and exam prep."],
    ["Economics", "TrendingUp", "#0d9488", "Micro, macro and exam technique."],
    ["Psychology", "Brain", "#db2777", "Research methods and core approaches."],
    ["History", "Landmark", "#a16207", "Source analysis and essay skills."],
    ["Geography", "Globe2", "#0e7490", "Physical and human geography."],
    ["Music", "Music", "#e11d48", "Theory, performance and composition."],
    ["11+ Entrance", "Award", "#9333ea", "Verbal, non-verbal and maths prep."],
  ] as const;

  let order = 0;
  for (const [name, icon, color, description] of subjects) {
    await db.subject.create({
      data: {
        name,
        slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        icon,
        color,
        description,
        displayOrder: order++,
      },
    });
  }

  const levels = [
    ["Primary", "Ages 5–11"],
    ["KS3", "Ages 11–14"],
    ["GCSE", "Ages 14–16"],
    ["A-Level", "Ages 16–18"],
    ["University", "Undergraduate & beyond"],
    ["Adult Learner", "All ages welcome"],
  ];
  let lorder = 0;
  for (const [name, description] of levels) {
    await db.educationLevel.create({
      data: {
        name,
        slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        sortOrder: lorder++,
      },
    });
  }

  await db.platformSetting.create({
    data: { key: "commissionRate", value: 0.15 as unknown as Prisma.InputJsonValue },
  });

  return {
    subjects: Object.fromEntries((await db.subject.findMany()).map((s) => [s.name, s.id])),
    levels: Object.fromEntries((await db.educationLevel.findMany()).map((l) => [l.name, l.id])),
  };
}

// ---------------------------------------------------------------------------
// Tutors
// ---------------------------------------------------------------------------

interface TutorSeed {
  name: string;
  email: string;
  avatarId: number;
  slug: string;
  headline: string;
  bio: string;
  approach: string;
  experienceYears: number;
  rate: number;
  durations: number[];
  buffer: number;
  notice: number;
  teachesOnline: boolean;
  teachesInPerson: boolean;
  city?: string;
  languages: string[];
  subjects: [string, string[]][];
  qualifications: [string, string, number][];
  experience: [string, string, number, number?][];
  rules: [number, number, number][]; // weekday, startMin, endMin
  verification: "VERIFIED" | "PENDING" | "UNVERIFIED" | "REJECTED";
  requiresApproval?: boolean;
}

const TUTORS: TutorSeed[] = [
  {
    name: "Emma Hartley",
    email: "emma.hartley@timelytutors.test",
    avatarId: 47,
    slug: "emma-hartley",
    headline: "Friendly maths specialist — GCSE & A-Level",
    bio: "I'm a qualified maths teacher with ten years of classroom experience and a passion for making difficult concepts click. I've helped hundreds of students move from anxiety to confidence, with a focus on clear explanations, exam technique and plenty of practice.\n\nLessons are relaxed but purposeful: we build on what you know, tackle the tricky bits step by step, and track progress together.",
    approach: "I start by understanding how you learn best, then tailor every lesson around your goals and gaps. Expect worked examples, active practice and regular check-ins on progress. I keep lesson notes so we always know what to revisit.",
    experienceYears: 10,
    rate: 45,
    durations: [60, 90],
    buffer: 15,
    notice: 12,
    teachesOnline: true,
    teachesInPerson: true,
    city: "Manchester",
    languages: ["English"],
    subjects: [
      ["Mathematics", ["GCSE", "A-Level", "KS3"]],
      ["11+ Entrance", ["Primary"]],
    ],
    qualifications: [
      ["PGCE Secondary Mathematics", "University of Manchester", 2014],
      ["BSc Mathematics (First Class)", "University of Leeds", 2013],
      ["Enhanced DBS Certificate", "Disclosure & Barring Service", 2025],
    ],
    experience: [
      ["Head of Mathematics", "St Mary's Academy, Manchester", 2019, 2024],
      ["Mathematics Teacher", "Westfield High School", 2014, 2019],
    ],
    rules: [
      [1, 960, 1200],
      [2, 960, 1200],
      [3, 960, 1200],
      [6, 540, 780],
    ],
    verification: "VERIFIED",
  },
  {
    name: "James Okafor",
    email: "james.okafor@timelytutors.test",
    avatarId: 12,
    slug: "james-okafor",
    headline: "Physics & chemistry tutor — A-Level specialist",
    bio: "A scientist at heart: I hold a PhD in Physics and currently work in research, tutoring alongside because I love teaching. I specialise in A-Level Physics and Chemistry, including Oxbridge admissions prep and the new practical endorsements.\n\nI'm known for patient explanations, strong diagrams, and helping students see the big picture behind the equations.",
    approach: "Concept first, then practice. Every topic is anchored in a real-world example before we work through exam-style questions. I send short recap notes after each lesson.",
    experienceYears: 7,
    rate: 50,
    durations: [60, 90, 120],
    buffer: 15,
    notice: 24,
    teachesOnline: true,
    teachesInPerson: false,
    languages: ["English"],
    subjects: [
      ["Physics", ["A-Level", "University", "GCSE"]],
      ["Chemistry", ["A-Level", "GCSE"]],
    ],
    qualifications: [
      ["PhD Theoretical Physics", "Imperial College London", 2018],
      ["MSc Chemistry", "University College London", 2013],
    ],
    experience: [
      ["Research Scientist", "National Physics Laboratory", 2018, 2025],
      ["Private Tutor", "Self-employed", 2018],
    ],
    rules: [
      [1, 1020, 1260],
      [3, 1020, 1260],
      [4, 1020, 1260],
      [0, 600, 840],
    ],
    verification: "VERIFIED",
  },
  {
    name: "Priya Sharma",
    email: "priya.sharma@timelytutors.test",
    avatarId: 32,
    slug: "priya-sharma",
    headline: "English literature & language — GCSE to A-Level",
    bio: "I've taught English for eight years and marked for a major exam board, so I know exactly what examiners are looking for. I help students sharpen analysis, structure essays and find their own voice.\n\nMany of my students start feeling 'not an English person' and finish genuinely enjoying the subject.",
    approach: "We read closely, discuss, then write. I give specific, actionable feedback every lesson and build exam practice in from day one.",
    experienceYears: 8,
    rate: 38,
    durations: [45, 60],
    buffer: 10,
    notice: 12,
    teachesOnline: true,
    teachesInPerson: true,
    city: "Birmingham",
    languages: ["English", "Hindi"],
    subjects: [
      ["English", ["GCSE", "A-Level", "KS3"]],
    ],
    qualifications: [
      ["MA English Literature", "University of Warwick", 2016],
      ["PGCE Secondary English", "University of Birmingham", 2017],
    ],
    experience: [
      ["English Teacher", "King Edward VI School", 2017, 2025],
    ],
    rules: [
      [2, 1020, 1200],
      [4, 1020, 1200],
      [5, 900, 1080],
    ],
    verification: "VERIFIED",
  },
  {
    name: "Daniel Reid",
    email: "daniel.reid@timelytutors.test",
    avatarId: 59,
    slug: "daniel-reid",
    headline: "Computer science & coding — from Python to interviews",
    bio: "Ex-Google software engineer with five years of tutoring. I teach Computer Science at GCSE, A-Level and university level, plus practical programming in Python, JavaScript and TypeScript.\n\nWhether you're prepping for exams, coursework, or your first tech interviews, I'll get you writing code with confidence.",
    approach: "Learn by building. We alternate between concept sessions and hands-on projects, with a strong emphasis on debugging skills and clean code.",
    experienceYears: 5,
    rate: 55,
    durations: [60, 90],
    buffer: 15,
    notice: 24,
    teachesOnline: true,
    teachesInPerson: false,
    languages: ["English"],
    subjects: [
      ["Computer Science", ["GCSE", "A-Level", "University", "Adult Learner"]],
    ],
    qualifications: [
      ["BSc Computer Science", "University of Cambridge", 2014],
      ["Certified Kubernetes Administrator", "CNCF", 2022],
    ],
    experience: [
      ["Senior Software Engineer", "Google", 2014, 2019],
      ["Engineering Mentor", "Various startups", 2019, 2025],
    ],
    rules: [
      [0, 780, 1140],
      [2, 1080, 1260],
      [4, 1080, 1260],
      [5, 960, 1200],
    ],
    verification: "VERIFIED",
  },
  {
    name: "Sofia Marchetti",
    email: "sofia.marchetti@timelytutors.test",
    avatarId: 44,
    slug: "sofia-marchetti",
    headline: "Native French & Spanish tutor — all levels",
    bio: "Bonjour ! I'm a native French speaker from Lyon and a qualified Spanish teacher. I've been teaching languages for nine years to everyone from complete beginners to business professionals.\n\nMy lessons are conversation-led and build real fluency, with exam preparation for GCSE and A-Level built in when you need it.",
    approach: "We speak from minute one — gently! Every lesson mixes conversation, listening and grammar in context. You'll get a personalised vocab list after each session.",
    experienceYears: 9,
    rate: 35,
    durations: [30, 60],
    buffer: 5,
    notice: 6,
    teachesOnline: true,
    teachesInPerson: false,
    languages: ["French", "Spanish", "English", "Italian"],
    subjects: [
      ["French", ["GCSE", "A-Level", "Adult Learner", "Primary"]],
      ["Spanish", ["GCSE", "A-Level", "Adult Learner"]],
    ],
    qualifications: [
      ["DELF/DALF Examiner Certification", "CIEP", 2018],
      ["MA Modern Languages", "Université Lumière Lyon 2", 2015],
    ],
    experience: [
      ["Language Teacher", "Alliance Française, London", 2016, 2024],
    ],
    rules: [
      [1, 540, 780],
      [3, 540, 780],
      [5, 540, 780],
      [6, 540, 720],
    ],
    verification: "VERIFIED",
  },
  {
    name: "Tom Whitfield",
    email: "tom.whitfield@timelytutors.test",
    avatarId: 15,
    slug: "tom-whitfield",
    headline: "Biology tutor — GCSE, A-Level & medical admissions",
    bio: "Former medical student turned full-time biology tutor. I specialise in GCSE and A-Level Biology and support prospective medicine and dentistry applicants with BMAT/UCAT prep and personal statements.\n\nI break complex processes into memorable stories and use past-paper practice heavily.",
    approach: "Active recall and spaced repetition form the backbone of my teaching. Every lesson ends with retrieval questions and a personalised homework set.",
    experienceYears: 6,
    rate: 42,
    durations: [60, 90],
    buffer: 10,
    notice: 24,
    teachesOnline: true,
    teachesInPerson: false,
    languages: ["English"],
    subjects: [
      ["Biology", ["GCSE", "A-Level"]],
    ],
    qualifications: [
      ["BSc Biomedical Sciences", "King's College London", 2018],
    ],
    experience: [
      ["Private Biology Tutor", "Self-employed", 2019, 2025],
    ],
    rules: [
      [2, 960, 1200],
      [5, 960, 1200],
    ],
    verification: "VERIFIED",
  },
  {
    name: "Aisha Khan",
    email: "aisha.khan@timelytutors.test",
    avatarId: 25,
    slug: "aisha-khan",
    headline: "Economics & psychology — exam strategy specialist",
    bio: "I hold an MSc in Economics and have spent six years teaching A-Level Economics and Psychology. My students consistently improve by two or more grades, thanks to a relentless focus on exam technique.\n\nI also support university applications with personal statement guidance and admissions test prep.",
    approach: "We build a bank of model answers together. Lessons balance content mastery with timed practice and detailed feedback on written work.",
    experienceYears: 6,
    rate: 48,
    durations: [60],
    buffer: 15,
    notice: 24,
    teachesOnline: true,
    teachesInPerson: true,
    city: "London",
    languages: ["English", "Urdu"],
    subjects: [
      ["Economics", ["A-Level", "University", "Adult Learner"]],
      ["Psychology", ["A-Level"]],
    ],
    qualifications: [
      ["MSc Economics", "London School of Economics", 2019],
      ["BSc Psychology", "University of Bristol", 2017],
    ],
    experience: [
      ["Economics Teacher", "Holland Park School", 2019, 2025],
    ],
    rules: [
      [1, 1080, 1320],
      [4, 1080, 1320],
    ],
    verification: "VERIFIED",
  },
  {
    name: "Oliver Bennett",
    email: "oliver.bennett@timelytutors.test",
    avatarId: 52,
    slug: "oliver-bennett",
    headline: "Primary maths, English & 11+ preparation",
    bio: "I'm a qualified primary school teacher who specialises in building strong foundations in maths and English, and preparing children for 11+ entrance exams.\n\nParents tell me their children genuinely look forward to our sessions — I make learning playful while staying rigorous.",
    approach: "Short, varied activities keep younger learners engaged. I report progress to parents after every lesson and set gentle homework that reinforces confidence.",
    experienceYears: 4,
    rate: 30,
    durations: [30, 60],
    buffer: 10,
    notice: 24,
    teachesOnline: true,
    teachesInPerson: true,
    city: "Leeds",
    languages: ["English"],
    subjects: [
      ["Mathematics", ["Primary", "KS3"]],
      ["English", ["Primary"]],
      ["11+ Entrance", ["Primary"]],
    ],
    qualifications: [
      ["PGCE Primary Education", "University of Leeds", 2021],
    ],
    experience: [
      ["Primary Teacher", "Roundhay Primary School", 2021, 2025],
    ],
    rules: [
      [2, 930, 1110],
      [4, 930, 1110],
      [6, 540, 720],
    ],
    verification: "PENDING",
    requiresApproval: true,
  },
  {
    name: "Marcus Webb",
    email: "marcus.webb@timelytutors.test",
    avatarId: 68,
    slug: "marcus-webb",
    headline: "Music tutor — theory & piano",
    bio: "Piano and music theory teacher based in Bristol. I've taught privately for three years.",
    approach: "Grade exam preparation using the ABRSM syllabus.",
    experienceYears: 3,
    rate: 28,
    durations: [30, 60],
    buffer: 5,
    notice: 24,
    teachesOnline: true,
    teachesInPerson: false,
    languages: ["English"],
    subjects: [["Music", ["GCSE", "Primary"]]],
    qualifications: [["Grade 8 Piano (ABRSM)", "ABRSM", 2022]],
    experience: [["Private Music Tutor", "Self-employed", 2022, 2025]],
    rules: [
      [3, 960, 1140],
    ],
    verification: "REJECTED",
  },
];

// ---------------------------------------------------------------------------
// Students & parent
// ---------------------------------------------------------------------------

const STUDENTS = [
  { name: "Lily Chen", email: "lily.chen@timelytutors.test", avatarId: 11 },
  { name: "Noah Williams", email: "noah.williams@timelytutors.test", avatarId: 8 },
];

const PARENT = { name: "Hannah Brooks", email: "hannah.brooks@timelytutors.test", avatarId: 33 };

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main() {
  console.log("Cleaning database…");
  await clean();

  console.log("Seeding catalogue…");
  const { subjects, levels } = await seedCatalogue();

  console.log("Seeding tutors…");
  const tutorRecords: Record<string, { profileId: string; userId: string }> = {};
  for (const t of TUTORS) {
    const user = await createUser({ name: t.name, email: t.email, role: "TUTOR", image: `https://i.pravatar.cc/300?img=${t.avatarId}` });
    // Upsert: the auth signup hook may already have created a default profile.
    const seedData = {
      slug: t.slug,
      headline: t.headline,
      bio: t.bio,
      teachingApproach: t.approach,
      experienceYears: t.experienceYears,
      hourlyRate: t.rate,
      lessonDurations: t.durations,
      bufferMinutes: t.buffer,
      noticeHours: t.notice,
      teachesOnline: t.teachesOnline,
      teachesInPerson: t.teachesInPerson,
      inPersonCity: t.city ?? null,
      languages: t.languages,
      verificationStatus: t.verification,
      verifiedAt: t.verification === "VERIFIED" ? addWeeks(new Date(), -6) : null,
      requiresApproval: t.requiresApproval ?? false,
    };
    const profile = await db.tutorProfile.upsert({
      where: { userId: user.id },
      create: { userId: user.id, ...seedData },
      update: seedData,
    });
    tutorRecords[t.slug] = { profileId: profile.id, userId: user.id };

    for (const [subjectName, levelNames] of t.subjects) {
      const ts = await db.tutorSubject.create({
        data: { tutorId: profile.id, subjectId: subjects[subjectName] },
      });
      for (const levelName of levelNames) {
        await db.tutorSubjectLevel.create({
          data: { tutorSubjectId: ts.id, educationLevelId: levels[levelName] },
        });
      }
    }
    for (const [title, institution, year] of t.qualifications) {
      await db.tutorQualification.create({
        data: { tutorId: profile.id, title, institution, year },
      });
    }
    for (const [title, organisation, startYear, endYear] of t.experience) {
      await db.tutorExperience.create({
        data: { tutorId: profile.id, title, organisation, startYear, endYear: endYear ?? null },
      });
    }
    for (const [day, startMin, endMin] of t.rules) {
      await db.tutorAvailability.create({
        data: { tutorId: profile.id, dayOfWeek: day, startMinute: startMin, endMinute: endMin },
      });
    }
    // A couple of blocked dates so overrides show up in the calendar.
    await db.tutorAvailabilityOverride.create({
      data: { tutorId: profile.id, date: addDays(new Date(), 14), type: "HOLIDAY", note: "Away" },
    });
  }

  console.log("Seeding students & parent…");
  const lily = await createUser({ name: STUDENTS[0].name, email: STUDENTS[0].email, role: "STUDENT", image: `https://i.pravatar.cc/300?img=${STUDENTS[0].avatarId}` });
  const noah = await createUser({ name: STUDENTS[1].name, email: STUDENTS[1].email, role: "STUDENT", image: `https://i.pravatar.cc/300?img=${STUDENTS[1].avatarId}` });
  // Upsert: the auth signup hook may already have created default profiles.
  await db.studentProfile.upsert({
    where: { userId: lily.id },
    create: { userId: lily.id, headline: "A-Level student aiming for A* in Maths", learningGoals: "Reach A* in A-Level Mathematics and secure a place at a top university for Economics." },
    update: { headline: "A-Level student aiming for A* in Maths", learningGoals: "Reach A* in A-Level Mathematics and secure a place at a top university for Economics." },
  });
  await db.studentProfile.upsert({
    where: { userId: noah.id },
    create: { userId: noah.id, headline: "GCSE student — Physics & Chemistry", learningGoals: "Move from grade 6 to grade 8 in both sciences this year." },
    update: { headline: "GCSE student — Physics & Chemistry", learningGoals: "Move from grade 6 to grade 8 in both sciences this year." },
  });

  const hannah = await createUser({ name: PARENT.name, email: PARENT.email, role: "PARENT", image: `https://i.pravatar.cc/300?img=${PARENT.avatarId}` });
  const parentProfile = await db.parentProfile.upsert({
    where: { userId: hannah.id },
    create: { userId: hannah.id },
    update: {},
  });
  const jack = await db.childProfile.create({
    data: {
      parentId: parentProfile.id,
      firstName: "Jack",
      lastName: "Brooks",
      dateOfBirth: new Date("2013-04-12"),
      educationLevelId: levels["KS3"],
      photoConsent: true,
      messagingEnabled: true,
    },
  });
  const sophie = await db.childProfile.create({
    data: {
      parentId: parentProfile.id,
      firstName: "Sophie",
      lastName: "Brooks",
      dateOfBirth: new Date("2015-09-03"),
      educationLevelId: levels["Primary"],
      photoConsent: false,
      messagingEnabled: false,
    },
  });
  await db.childSubject.createMany({
    data: [
      { childId: jack.id, subjectId: subjects["Mathematics"] },
      { childId: jack.id, subjectId: subjects["English"] },
      { childId: sophie.id, subjectId: subjects["Mathematics"] },
      { childId: sophie.id, subjectId: subjects["11+ Entrance"] },
    ],
  });

  console.log("Seeding admin…");
  const admin = await createUser({ name: "Alex Admin", email: "admin@timelytutors.test", role: "ADMIN" });

  console.log("Seeding bookings, payments & reviews…");
  const emma = tutorRecords["emma-hartley"];
  const james = tutorRecords["james-okafor"];
  const priya = tutorRecords["priya-sharma"];
  const oliver = tutorRecords["oliver-bennett"];
  const tom = tutorRecords["tom-whitfield"];

  interface BookingSeed {
    tutor: { profileId: string; userId: string };
    studentId: string;
    childId?: string;
    subjectId: string;
    levelId?: string;
    mode: "ONLINE" | "IN_PERSON";
    start: Date;
    duration: number;
    status: "COMPLETED" | "CONFIRMED" | "PENDING" | "CANCELLED";
    paid: boolean;
    note?: string;
    review?: { rating: number; content: string };
  }

  const maths = subjects["Mathematics"];
  const physics = subjects["Physics"];
  const english = subjects["English"];
  const elevenPlus = subjects["11+ Entrance"];
  const biology = subjects["Biology"];

  // Build realistic lesson times on each tutor's teaching days.
  const emmaMon = (() => { const d = addDays(new Date(), ((1 - new Date().getDay() + 7) % 7)); return setHours(setMinutes(startOfDay(d), 0), 16); })();
  const bookings: BookingSeed[] = [
    // Lily × Emma — past completed + reviews
    {
      tutor: emma, studentId: lily.id, subjectId: maths, levelId: levels["A-Level"], mode: "ONLINE",
      start: addWeeks(emmaMon, -4), duration: 60, status: "COMPLETED", paid: true,
      review: { rating: 5, content: "Emma is brilliant — she explains A-Level calculus better than anyone. I went from a C to an A in one term!" },
    },
    {
      tutor: emma, studentId: lily.id, subjectId: maths, levelId: levels["A-Level"], mode: "ONLINE",
      start: addWeeks(emmaMon, -3), duration: 60, status: "COMPLETED", paid: true,
      review: { rating: 5, content: "Always prepared, always patient. The lesson notes she leaves are gold for revision." },
    },
    {
      tutor: emma, studentId: lily.id, subjectId: maths, levelId: levels["A-Level"], mode: "ONLINE",
      start: addWeeks(emmaMon, -2), duration: 90, status: "COMPLETED", paid: true,
    },
    {
      tutor: emma, studentId: lily.id, subjectId: maths, levelId: levels["A-Level"], mode: "ONLINE",
      start: addWeeks(emmaMon, -1), duration: 60, status: "COMPLETED", paid: true,
    },
    {
      tutor: emma, studentId: lily.id, subjectId: maths, levelId: levels["A-Level"], mode: "ONLINE",
      start: addWeeks(emmaMon, 0), duration: 60, status: "CONFIRMED", paid: true,
    },
    {
      tutor: emma, studentId: lily.id, subjectId: maths, levelId: levels["A-Level"], mode: "ONLINE",
      start: addWeeks(emmaMon, 1), duration: 60, status: "CONFIRMED", paid: true,
    },
    // Noah × James — physics
    {
      tutor: james, studentId: noah.id, subjectId: physics, levelId: levels["GCSE"], mode: "ONLINE",
      start: addWeeks(addHours(new Date(), 26), 0), duration: 60, status: "CONFIRMED", paid: true,
      note: "Working through electricity topic — past paper questions please.",
    },
    {
      tutor: james, studentId: noah.id, subjectId: physics, levelId: levels["GCSE"], mode: "ONLINE",
      start: addWeeks(addHours(new Date(), 26), -1), duration: 60, status: "COMPLETED", paid: true,
      review: { rating: 5, content: "James makes physics make sense. His diagrams are amazing and I finally get circuits." },
    },
    // Noah × Priya — English
    {
      tutor: priya, studentId: noah.id, subjectId: english, levelId: levels["GCSE"], mode: "ONLINE",
      start: addDays(new Date(), 5), duration: 60, status: "CONFIRMED", paid: true,
    },
    // Hannah (parent) × Emma for Jack — completed + upcoming
    {
      tutor: emma, studentId: hannah.id, childId: jack.id, subjectId: maths, levelId: levels["KS3"], mode: "ONLINE",
      start: addWeeks(emmaMon, -2), duration: 60, status: "COMPLETED", paid: true,
      review: { rating: 5, content: "Jack has grown so much in confidence. Emma keeps us updated after every lesson — as a parent it's exactly what I wanted." },
    },
    {
      tutor: emma, studentId: hannah.id, childId: jack.id, subjectId: maths, levelId: levels["KS3"], mode: "ONLINE",
      start: addWeeks(emmaMon, 0), duration: 60, status: "CONFIRMED", paid: true,
    },
    // Hannah × Oliver for Sophie — pending approval (Oliver requiresApproval)
    {
      tutor: oliver, studentId: hannah.id, childId: sophie.id, subjectId: elevenPlus, levelId: levels["Primary"], mode: "IN_PERSON",
      start: addDays(new Date(), 9), duration: 60, status: "PENDING", paid: true,
      note: "Sophie is shy at first — a gentle intro session would be great.",
    },
    // Hannah × Tom — biology for Jack, cancelled with refund
    {
      tutor: tom, studentId: hannah.id, childId: jack.id, subjectId: biology, levelId: levels["KS3"], mode: "ONLINE",
      start: addWeeks(emmaMon, -6), duration: 60, status: "CANCELLED", paid: true,
    },
  ];

  const commission = 0.15;
  for (const b of bookings) {
    const booking = await db.booking.create({
      data: {
        tutorId: b.tutor.profileId,
        studentId: b.studentId,
        childId: b.childId ?? null,
        subjectId: b.subjectId,
        levelId: b.levelId ?? null,
        mode: b.mode,
        startAt: b.start,
        endAt: addHours(b.start, b.duration / 60),
        durationMinutes: b.duration,
        status: b.status,
        price: 0,
        currency: "GBP",
        notes: b.note ?? null,
        cancelledById: b.status === "CANCELLED" ? hannah.id : null,
        cancelledReason: b.status === "CANCELLED" ? "Plans changed" : null,
        cancelledAt: b.status === "CANCELLED" ? addDays(b.start, -5) : null,
      },
    });

    const hourly = b.tutor === emma ? 45 : b.tutor === james ? 50 : b.tutor === priya ? 38 : b.tutor === oliver ? 30 : 42;
    const price = Math.round(((hourly * b.duration) / 60) * 100) / 100;
    await db.booking.update({ where: { id: booking.id }, data: { price } });

    const payment = await db.payment.create({
      data: {
        bookingId: booking.id,
        payerId: b.studentId,
        amount: price,
        currency: "GBP",
        platformFee: Math.round(price * commission * 100) / 100,
        tutorNet: Math.round(price * (1 - commission) * 100) / 100,
        provider: "sandbox",
        providerRef: "seed",
        status: b.paid ? (b.status === "CANCELLED" ? "REFUNDED" : "PAID") : "PENDING",
        refundedAmount: b.status === "CANCELLED" ? price : 0,
        refundedAt: b.status === "CANCELLED" ? addDays(b.start, -5) : null,
        refundReason: b.status === "CANCELLED" ? "Plans changed" : null,
      },
    });

    if (b.review) {
      await db.review.create({
        data: {
          bookingId: booking.id,
          tutorId: b.tutor.profileId,
          authorId: b.studentId,
          rating: b.review.rating,
          content: b.review.content,
        },
      });
    }

    // Conversations for upcoming lessons
    if (["CONFIRMED", "PENDING"].includes(b.status)) {
      const conversation = await db.conversation.create({
        data: {
          bookingId: booking.id,
          title: `${(await db.subject.findUnique({ where: { id: b.subjectId } }))?.name} lesson`,
        },
      });
      await db.conversationParticipant.createMany({
        data: [
          { conversationId: conversation.id, userId: b.studentId },
          { conversationId: conversation.id, userId: b.tutor.userId },
        ],
      });
      if (b.note) {
        await db.message.create({
          data: {
            conversationId: conversation.id,
            senderId: b.studentId,
            body: b.note,
          },
        });
      }
      await db.message.create({
        data: {
          conversationId: conversation.id,
          senderId: b.tutor.userId,
          body: b.status === "PENDING"
            ? "Thanks for the request! I'll confirm shortly."
            : "Looking forward to the lesson!",
        },
      });
    }
    void payment;
  }

  // A general conversation for Lily
  const lilyConv = await db.conversation.create({
    data: { title: "A-Level maths — exam prep" },
  });
  await db.conversationParticipant.createMany({
    data: [
      { conversationId: lilyConv.id, userId: lily.id },
      { conversationId: lilyConv.id, userId: emma.userId },
    ],
  });
  await db.message.createMany({
    data: [
      {
        conversationId: lilyConv.id,
        senderId: lily.id,
        body: "Hi Emma! I've got my mock next month — could we focus on integration?",
      },
      {
        conversationId: lilyConv.id,
        senderId: emma.userId,
        body: "Of course! I'll prepare some integration by parts practice. See you Monday.",
      },
    ],
  });

  // Favourites
  await db.favourite.createMany({
    data: [
      { userId: lily.id, tutorId: emma.profileId },
      { userId: lily.id, tutorId: james.profileId },
      { userId: hannah.id, tutorId: oliver.profileId },
    ],
  });

  // Progress records for Jack
  await db.progressRecord.createMany({
    data: [
      {
        tutorId: emma.profileId,
        childId: jack.id,
        subjectId: maths,
        title: "Fractions mastered",
        notes: "Jack now converts between fractions, decimals and percentages confidently. Moving on to ratio and proportion.",
        rating: 4,
      },
      {
        tutorId: emma.profileId,
        childId: jack.id,
        subjectId: maths,
        title: "Times tables fluency",
        notes: "Great progress — 9s and 12s are solid now.",
        rating: 5,
      },
    ],
  });

  // Payout history for Emma
  await db.payout.create({
    data: {
      tutorId: emma.profileId,
      amount: 214.2,
      currency: "GBP",
      periodStart: addWeeks(new Date(), -8),
      periodEnd: addWeeks(new Date(), -2),
      status: "PAID",
      processedById: admin.id,
      processedAt: addWeeks(new Date(), -2),
    },
  });

  // Welcome notifications
  await db.notification.createMany({
    data: [
      {
        userId: lily.id,
        type: "SYSTEM",
        title: "Welcome to Timely Tutors 👋",
        body: "Browse verified tutors and book your first lesson in minutes.",
        href: "/tutors",
      },
      {
        userId: hannah.id,
        type: "BOOKING",
        title: "Booking awaiting approval",
        body: "Oliver needs to confirm Sophie's 11+ lesson before it's locked in.",
        href: "/parent/bookings",
      },
      {
        userId: oliver.userId,
        type: "BOOKING",
        title: "New booking request",
        body: "Hannah requested an in-person 11+ lesson for Sophie.",
        href: "/tutor/bookings",
      },
    ],
  });

  console.log("Seed complete.");
  console.log("");
  console.log("Demo accounts (password: Password123!):");
  console.log("  Student:   lily.chen@timelytutors.test");
  console.log("  Parent:    hannah.brooks@timelytutors.test");
  console.log("  Tutor:     emma.hartley@timelytutors.test");
  console.log("  Admin:     admin@timelytutors.test");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());

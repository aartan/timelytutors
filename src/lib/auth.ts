import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { db } from "./db";
import { emailConfigured, env, googleConfigured } from "./env";
import { sendEmail, emailShell, emailButton } from "./email";

const isDevWithoutEmail = process.env.NODE_ENV !== "production" && !emailConfigured;

export const auth = betterAuth({
  appName: "Timely Tutors",
  database: prismaAdapter(db, {
    provider: "postgresql",
  }),
  // In development, Next may pick any free port (3000, 3001, …) — trust all
  // localhost ports so auth never rejects the app's own origin. Production
  // trusts only the configured app URL.
  trustedOrigins:
    process.env.NODE_ENV === "production"
      ? [env.NEXT_PUBLIC_APP_URL]
      : [
          env.BETTER_AUTH_URL,
          env.NEXT_PUBLIC_APP_URL,
          "http://localhost:*",
          "http://127.0.0.1:*",
        ],
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    // In development without Resend there's no way to receive the
    // verification email, so verification is not required and the database
    // hook marks new accounts verified. Production always requires it.
    requireEmailVerification: !isDevWithoutEmail,
    autoSignIn: false,
    sendResetPassword: async ({ user, token }) => {
      const url = `${env.NEXT_PUBLIC_APP_URL}/reset-password?token=${token}`;
      await sendEmail({
        to: user.email,
        subject: "Reset your password — Timely Tutors",
        html: emailShell(
          "Reset your password",
          `<p style="font-size:14px;line-height:1.6;color:#44403c;margin:0 0 20px">We received a request to reset your password. This link expires in an hour.</p>
           ${emailButton(url, "Choose a new password")}
           <p style="font-size:12px;color:#78716c;margin:18px 0 0">If you didn't request this, you can safely ignore this email.</p>`
        ),
      });
      if (!emailConfigured) {
        console.log(`[auth:dev] Password reset link: ${url}`);
      }
    },
  },
  emailVerification: {
    // No verification emails in dev without Resend — the account is simply
    // auto-verified by the database hook below.
    sendOnSignUp: !isDevWithoutEmail,
    sendVerificationEmail: async ({ user, url }) => {
      await sendEmail({
        to: user.email,
        subject: "Verify your email — Timely Tutors",
        html: emailShell(
          "Verify your email address",
          `<p style="font-size:14px;line-height:1.6;color:#44403c;margin:0 0 20px">Thanks for joining Timely Tutors. Please confirm your email address to start booking lessons.</p>
           ${emailButton(url, "Verify email")}
           <p style="font-size:12px;color:#78716c;margin:18px 0 0">If you didn't create an account, you can ignore this email.</p>`
        ),
      });
      if (!emailConfigured) {
        console.log(`[auth:dev] Verification link: ${url}`);
      }
    },
  },
  socialProviders: googleConfigured
    ? {
        google: {
          clientId: env.GOOGLE_CLIENT_ID,
          clientSecret: env.GOOGLE_CLIENT_SECRET,
        },
      }
    : undefined,
  user: {
    additionalFields: {
      role: {
        type: "string",
        required: true,
        defaultValue: "STUDENT",
        input: true,
      },
      suspended: {
        type: "boolean",
        required: false,
        defaultValue: false,
      },
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30,
    updateAge: 60 * 60 * 24,
  },
  databaseHooks: {
    user: {
      create: {
        // In development without Resend, auto-verify so the demo flow works.
        // Production always requires a real verification email.
        after: async (user) => {
          if (isDevWithoutEmail && !user.emailVerified) {
            await db.user.update({
              where: { id: user.id },
              data: { emailVerified: true },
            });
          }
          // Eagerly create role profiles so portal pages and profile tabs
          // work in any order for brand-new accounts.
          try {
            if (user.role === "TUTOR") {
              const nameSlug =
                (user.name ?? "tutor")
                  .toLowerCase()
                  .replace(/[^a-z0-9]+/g, "-")
                  .replace(/^-|-$/g, "") || "tutor";
              await db.tutorProfile.upsert({
                where: { userId: user.id },
                create: {
                  userId: user.id,
                  slug: `${nameSlug}-${user.id.slice(-6)}`,
                  hourlyRate: 30,
                  lessonDurations: [60],
                },
                update: {},
              });
            } else if (user.role === "PARENT") {
              await db.parentProfile.upsert({
                where: { userId: user.id },
                create: { userId: user.id },
                update: {},
              });
            } else if (user.role === "STUDENT") {
              await db.studentProfile.upsert({
                where: { userId: user.id },
                create: { userId: user.id },
                update: {},
              });
            }
          } catch (err) {
            console.error("[auth] could not create role profile:", err);
          }
        },
      },
    },
  },
  plugins: [nextCookies()],
});

export type AuthSession = typeof auth.$Infer.Session;
export type AuthUser = AuthSession["user"];

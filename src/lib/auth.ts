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
    requireEmailVerification: true,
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
    sendOnSignUp: true,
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
        },
      },
    },
  },
  plugins: [nextCookies()],
});

export type AuthSession = typeof auth.$Infer.Session;
export type AuthUser = AuthSession["user"];

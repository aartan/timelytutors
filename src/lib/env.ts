import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  BETTER_AUTH_SECRET: z.string().min(1),
  BETTER_AUTH_URL: z.string().default("http://localhost:3000"),
  NEXT_PUBLIC_APP_URL: z.string().default("http://localhost:3000"),
  STRIPE_SECRET_KEY: z.string().default(""),
  STRIPE_WEBHOOK_SECRET: z.string().default(""),
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: z.string().default(""),
  RESEND_API_KEY: z.string().default(""),
  EMAIL_FROM: z.string().default("Timely Tutors <onboarding@resend.dev>"),
  GOOGLE_CLIENT_ID: z.string().default(""),
  GOOGLE_CLIENT_SECRET: z.string().default(""),
  CRON_SECRET: z.string().default(""),
});

export const env = envSchema.parse(process.env);

/** Whether Stripe is configured — when false, payments run through a
 * clearly-labelled local "sandbox" provider so the full flow still works. */
export const stripeConfigured = env.STRIPE_SECRET_KEY.length > 0;
/** Whether transactional email is enabled (Resend). */
export const emailConfigured = env.RESEND_API_KEY.length > 0;
/** Whether Google OAuth is configured. */
export const googleConfigured =
  env.GOOGLE_CLIENT_ID.length > 0 && env.GOOGLE_CLIENT_SECRET.length > 0;

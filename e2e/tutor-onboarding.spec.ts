import { test, expect, type Page } from "@playwright/test";

/**
 * Fresh-tutor onboarding regression tests.
 * Requires a seeded database (npm run db:seed).
 */

async function registerTutor(page: Page, email: string) {
  await page.goto("/register");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: /^Tutor/ }).click();
  await page.getByLabel("Full name").fill("E2E New Tutor");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("Password123!");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();

  // In dev, email auto-verifies and we land in the tutor portal; in
  // production the user must verify via email first.
  await page.waitForLoadState("networkidle");
  if (await page.getByText("Check your inbox").isVisible().catch(() => false)) {
    await page.goto("/login");
    await page.waitForLoadState("networkidle");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill("Password123!");
    await page.getByRole("button", { name: "Sign in" }).click();
  }
  await page.waitForURL("**/tutor/**");
}

test("new tutor can save subjects before details without crashing", async ({ page }) => {
  const email = `e2e-tutor-${Date.now()}@timelytutors.test`;
  await registerTutor(page, email);

  // Jump straight to the profile editor — no Details saved yet.
  await page.goto("/tutor/profile");
  await page.waitForLoadState("networkidle");

  await page.getByRole("tab", { name: "Subjects & levels" }).click();
  await page
    .getByRole("group", { name: "Mathematics" })
    .getByRole("button", { name: "GCSE" })
    .click();
  await page.getByRole("button", { name: "Save subjects" }).click();

  // This used to crash with "Tutor profile not found".
  await expect(page.getByText("Subjects saved")).toBeVisible();
});

test("verification submit points a fresh tutor at missing pieces", async ({ page }) => {
  const email = `e2e-tutor-${Date.now()}@timelytutors.test`;
  await registerTutor(page, email);

  await page.goto("/tutor/profile");
  await page.waitForLoadState("networkidle");

  await page.getByRole("tab", { name: "Verification" }).click();
  await page.getByRole("button", { name: "Submit for verification" }).click();

  // Friendly, actionable error — mentions the Calendar page for availability.
  await expect(page.getByText(/Almost there — add/)).toBeVisible();
  await expect(page.getByText(/Calendar page/).first()).toBeVisible();
});

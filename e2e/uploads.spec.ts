import { test, expect } from "@playwright/test";

/**
 * Upload flows. Requires a seeded database (npm run db:seed).
 * The server-action body limit is 5MB; these tests exercise files
 * comfortably above the old 1MB default.
 */

async function signInTutor(page: import("@playwright/test").Page) {
  await page.goto("/login");
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Email").fill("emma.hartley@timelytutors.test");
  await page.getByLabel("Password").fill("Password123!");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/tutor");
}

test("tutor uploads a 2MB verification document", async ({ page }) => {
  await signInTutor(page);
  await page.goto("/tutor/profile");
  await page.waitForLoadState("networkidle");

  await page.getByRole("tab", { name: "Verification" }).click();

  // 2MB PNG buffer — above Next's old 1MB default, below our 5MB limit.
  const buffer = Buffer.alloc(2 * 1024 * 1024, 0x41);
  await page
    .locator('input[type="file"][name="file"]')
    .setInputFiles({ name: "big-id.png", mimeType: "image/png", buffer });

  await expect(page.getByText("Document uploaded")).toBeVisible();
  // The list accumulates across runs (re-seed to reset); assert the newest entry.
  await expect(page.getByText("big-id.png").first()).toBeVisible();
});

test("oversized file is rejected before upload", async ({ page }) => {
  await signInTutor(page);
  await page.goto("/tutor/profile");
  await page.waitForLoadState("networkidle");

  await page.getByRole("tab", { name: "Verification" }).click();

  // 6MB buffer — above our 5MB limit, rejected client-side with a toast.
  const buffer = Buffer.alloc(6 * 1024 * 1024, 0x41);
  await page
    .locator('input[type="file"][name="file"]')
    .setInputFiles({ name: "too-big.png", mimeType: "image/png", buffer });

  await expect(page.getByText("File must be under 5MB")).toBeVisible();
});

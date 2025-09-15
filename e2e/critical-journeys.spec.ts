import { test, expect, type Page } from "@playwright/test";

/**
 * Critical user journeys. Requires a seeded database (npm run db:seed)
 * and a running app (the webServer config starts `npm run dev`).
 */

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  // Wait for client hydration before interacting with controlled inputs.
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test.describe("marketing site", () => {
  test("landing page renders with tutors and subjects", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "The right tutor"
    );
    await expect(page.getByText("Popular subjects")).toBeVisible();
    await expect(page.getByText("Meet some of our tutors")).toBeVisible();
  });

  test("tutor search filters results", async ({ page }) => {
    await page.goto("/tutors");
    await page.waitForLoadState("networkidle");

    // On narrow screens the filters live behind the Filters button.
    const isMobile = (page.viewportSize()?.width ?? 1280) < 1024;
    if (isMobile) {
      await page.getByRole("button", { name: /Filters/ }).click();
    }
    await page.getByRole("button", { name: "Mathematics" }).click();
    await expect(page).toHaveURL(/subject=mathematics/);
    await expect(page.getByText("Emma Hartley")).toBeVisible();
  });

  test("tutor profile shows booking card", async ({ page }) => {
    await page.goto("/tutors/emma-hartley");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Emma Hartley"
    );
    await expect(page.getByText("Identity verified")).toBeVisible();
    await expect(
      page.getByRole("link", { name: /Check availability/ })
    ).toBeVisible();
  });
});

test.describe("authentication", () => {
  test("wrong password shows an error", async ({ page }) => {
    await signIn(page, "lily.chen@timelytutors.test", "wrong-password");
    await expect(page.getByText("Email or password is incorrect.")).toBeVisible();
  });

  test("student can sign in and reach their portal", async ({ page }) => {
    await signIn(page, "lily.chen@timelytutors.test", "Password123!");
    await page.waitForURL("**/student");
    await expect(page.getByText("Welcome back, Lily")).toBeVisible();
  });
});

test.describe("student portal", () => {
  test("dashboard shows real upcoming lessons", async ({ page }) => {
    await signIn(page, "lily.chen@timelytutors.test", "Password123!");
    await page.waitForURL("**/student");
    await expect(page.getByRole("link", { name: "Find a tutor" })).toBeVisible();
    await expect(page.getByText("Upcoming lessons").first()).toBeVisible();
    await expect(
      page.getByText("Mathematics with Emma Hartley").first()
    ).toBeVisible();
  });

  test("tutor and student portals are separated by role", async ({ page }) => {
    await signIn(page, "emma.hartley@timelytutors.test", "Password123!");
    await page.waitForURL("**/tutor");
    // A tutor can't reach the student dashboard — they land back in the tutor portal.
    await page.goto("/student");
    await page.waitForURL("**/tutor");
    await expect(page).toHaveURL(/\/tutor$/);
  });
});

test.describe("booking journey", () => {
  test("student books a lesson with the sandbox provider", async ({ page }) => {
    await signIn(page, "noah.williams@timelytutors.test", "Password123!");
    await page.waitForURL("**/student");

    // Start booking Emma.
    await page.goto("/book/emma-hartley");
    await expect(page.getByText("Book with Emma Hartley")).toBeVisible();

    // Details step.
    await page.getByRole("button", { name: "Mathematics" }).first().click();
    await page.getByRole("button", { name: "Choose a time" }).click();

    // Schedule step: pick the first available day with slots, then a slot.
    const firstDay = page.locator('[role="tab"]:not([disabled])').first();
    await expect(firstDay).toBeVisible();
    await firstDay.click();
    const firstTime = page
      .locator("button", { hasText: /^\d{2}:\d{2}$/ })
      .first();
    await expect(firstTime).toBeVisible();
    await firstTime.click();
    await page.getByRole("button", { name: "Review booking" }).click();

    // Review & pay (sandbox).
    await expect(page.getByText("Booking summary")).toBeVisible();
    await expect(page.getByText("Sandbox", { exact: true }).first()).toBeVisible();
    await page.getByRole("button", { name: /Confirm & pay/ }).click();

    // Success screen.
    await expect(page.getByText("Booking confirmed!")).toBeVisible();
  });
});

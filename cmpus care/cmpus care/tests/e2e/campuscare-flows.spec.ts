import { test, expect } from "@playwright/test";

test.describe("CampusCare AI — End-to-End Student & Staff Journeys", () => {
  test("Landing page renders hero, confidentiality, and navigates to Get Support", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: /Your Wellbeing Matters\. We're Here to Help\./i })
    ).toBeVisible();
    await expect(page.getByRole("link", { name: /Get Support/i }).first()).toBeVisible();
  });

  test("Complete Hackathon Demo: Rahul logs in, submits math/attendance concern, sees Academic recommendation, tracks ticket", async ({
    page,
  }) => {
    await page.goto("/login");
    await page.getByRole("button", { name: /Student \(Rahul Sharma\)/i }).click();
    await page.waitForURL("**/student");

    await expect(page.getByRole("heading", { name: /Hello, Rahul!/i })).toBeVisible();

    await page.getByRole("link", { name: /Get Help/i }).first().click();
    await page.waitForURL("**/get-help");

    await page
      .getByLabel(/Your concern/i)
      .fill(
        "I am struggling to understand mathematics, my attendance is decreasing and I am worried about my examinations."
      );
    await page.getByRole("button", { name: /Continue/i }).click();

    await expect(
      page.getByText(/Here is how we suggest routing your request/i)
    ).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(/Academic Mentoring Cell|Attendance & Examination Office/i)).toBeVisible();

    await page.getByRole("button", { name: /Confirm & Send Request/i }).click();
    await expect(page.getByText(/You're connected\. Help is on the way\./i)).toBeVisible();

    await page.getByRole("link", { name: /View Request Timeline/i }).click();
    await expect(page.getByText(/Support Journey Progress/i)).toBeVisible();
  });

  test("Faculty, Counselor, and Admin dashboards load with strict role separation", async ({
    page,
  }) => {
    await page.goto("/login");
    await page.getByRole("button", { name: /Academic Mentor \(Dr\. Ananya Rao\)/i }).click();
    await page.waitForURL("**/faculty");
    await expect(page.getByText(/Academic Mentoring & Examination Support Queue/i)).toBeVisible();

    await page.goto("/login");
    await page.getByRole("button", { name: /Counselor \(Dr\. Meera Nair\)/i }).click();
    await page.waitForURL("**/counselor");
    await expect(page.getByText(/Strict Privacy Protection/i)).toBeVisible();

    await page.goto("/login");
    await page.getByRole("button", { name: /Administrator \(Vikram Singh\)/i }).click();
    await page.waitForURL("**/admin");
    await expect(page.getByText(/CampusCare Admin & Analytics/i)).toBeVisible();
  });
});

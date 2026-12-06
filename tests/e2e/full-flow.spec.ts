import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";

const FICTIONAL_SAMPLE_COMPANIES = new Set([
  "Sample Fintech Labs",
  "Demo Logistics AI",
  "Example HealthTech",
  "Test EduWorks",
]);

test.describe("Founder Reach full user flow (mocked AI & mail)", () => {
  test.beforeAll(async ({ request }) => {
    const adminPassword = process.env.ADMIN_PASSWORD;
    if (!adminPassword) {
      throw new Error("ADMIN_PASSWORD must be set to run E2E test");
    }

    const loginRes = await request.post("/api/admin/login", {
      data: { password: adminPassword },
    });
    expect(loginRes.ok()).toBe(true);

    const sampleCsv = fs.readFileSync(
      path.resolve(process.cwd(), "data/sample-directory.csv"),
      "utf8"
    );
    const importRes = await request.post("/api/admin/import", {
      data: { mode: "commit", csvText: sampleCsv },
    });
    expect(importRes.ok()).toBe(true);
  });

  test.afterAll(async ({ request }) => {
    const adminPassword = process.env.ADMIN_PASSWORD;
    if (!adminPassword) return;

    const loginRes = await request.post("/api/admin/login", {
      data: { password: adminPassword },
    });
    if (!loginRes.ok()) return;

    const companiesRes = await request.get("/api/admin/companies?page=1&pageSize=100");
    if (!companiesRes.ok()) return;
    const json = (await companiesRes.json()) as {
      items: Array<{ id: string; name: string }>;
    };
    for (const company of json.items) {
      if (FICTIONAL_SAMPLE_COMPANIES.has(company.name)) {
        await request.delete(`/api/admin/companies/${company.id}`);
      }
    }
  });

  test("completes Background -> People -> Draft & Test Send -> Tracker -> Delete my data", async ({
    page,
  }) => {
    // Verify phone-width layout on home page has no horizontal overflow
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");
    await expect(
      page.getByText(/Privacy notice before upload/i)
    ).toBeVisible();

    const hasHorizontalOverflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth
    );
    expect(hasHorizontalOverflow).toBe(false);

    // Switch to desktop viewport for main flow
    await page.setViewportSize({ width: 1280, height: 800 });

    // Step 1: Load sample profile
    await page.getByRole("button", { name: "Try with a sample profile" }).click();
    await expect(page.getByText(/Loaded fictional sample profile/i)).toBeVisible();
    await expect(
      page.getByText("IIT Bombay (B.Tech Computer Science, 2027)")
    ).toBeVisible();

    // Navigate to Step 2: Ranked People
    await page
      .getByRole("link", { name: "Continue to Step 2: Ranked People" })
      .click();
    await expect(page).toHaveURL(/\/people$/);

    await expect(page.getByText("Aarav Sample")).toBeVisible();
    await expect(page.getByText("a***v@sample-fintech.example")).toBeVisible();
    await expect(page.getByText("aarav@sample-fintech.example")).toHaveCount(0);

    // Open Aarav Sample's profile
    const aaravCard = page
      .locator("article")
      .filter({ hasText: "Aarav Sample" });
    await aaravCard.getByRole("link", { name: "View Profile" }).click();
    await expect(page).toHaveURL(/\/people\/.+/);

    // Step 3: Generate grounded template draft (AI_PROVIDER=none)
    await page.getByRole("button", { name: "Generate Draft" }).click();
    await expect(page.getByText(/Your Confirmed Facts/i)).toBeVisible();
    await expect(page.getByText(/Stored Recipient Facts/i)).toBeVisible();
    await expect(page.getByLabel(/Email Body/i)).toContainText("Kiran Sample");
    await expect(page.getByLabel(/Email Body/i)).not.toContainText("[Your Name]");

    const subjectInput = page.getByLabel(/Subject/i);
    await subjectInput.fill("Sample Fintech Labs — Summer Internship Inquiry");
    await page.getByRole("button", { name: "Save Edits" }).click();
    await expect(page.getByText("Draft edits saved.")).toBeVisible();

    // Send mocked test email
    await page.getByRole("button", { name: "Send Test Email" }).click();
    await expect(
      page.getByText(/founder was NOT contacted/i)
    ).toBeVisible();

    // Step 4: Open Tracker
    await page.getByRole("link", { name: /Open Step 4: Tracker/i }).click();
    await expect(page).toHaveURL(/\/tracker$/);

    // Verify test_sent does NOT count as contacted
    const totalContactedCard = page
      .locator("div")
      .filter({ hasText: /^Total Contacted\s*\d+$/ })
      .first();
    await expect(totalContactedCard).toContainText("0");

    // Mark manually as Contacted
    await page.getByRole("button", { name: "Mark Contacted" }).click();
    await expect(page.getByText("Tracker entry updated.")).toBeVisible();
    await expect(totalContactedCard).toContainText("1");
    await expect(page.getByText("stage_changed")).toBeVisible();

    // Return to Step 1 and Delete my data (so sample companies can also be cleaned up in afterAll)
    await page.goto("/");
    await page.getByRole("button", { name: "Delete my data" }).click();
    await page.getByRole("button", { name: "Confirm Delete" }).click();
    await expect(
      page.getByText(/workspace profile and facts have been deleted/i)
    ).toBeVisible();
  });
});

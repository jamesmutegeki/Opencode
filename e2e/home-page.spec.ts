import { test, expect } from "@playwright/test";

test.describe("Home page", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");
  });

  test("loads without page errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    // Filter out known framer-motion animation warnings
    const filteredErrors = errors.filter(
      (e) => !e.includes("Offsets must be monotonically") && !e.includes("Offsets must be null or in the range")
    );
    expect(filteredErrors).toHaveLength(0);
  });
});
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("Home page", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("domcontentloaded");
  });

  test("loads without page errors and exposes the main content", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await expect(page.getByRole("heading", { level: 1 })).toBeAttached();
    await expect(page.getByRole("main")).toBeAttached();
    await expect(page.getByRole("button", { name: "Turn on ambient sound" })).toBeVisible();
    expect(errors).toHaveLength(0);
  });

  test("opens the inquiry dialog and keeps invalid input in place", async ({ page }) => {
    await page.getByRole("button", { name: "Ask about dates" }).click();

    const dialog = page.getByRole("dialog", { name: "Ask about dates" });
    await expect(dialog).toBeVisible();

    const accessibilityResults = await new AxeBuilder({ page })
      .include('[role="dialog"]')
      .analyze();
    expect(accessibilityResults.violations).toEqual([]);

    await dialog.getByRole("button", { name: "Check availability" }).click();

    await expect(dialog.getByText("Name is required")).toBeVisible();
    await expect(dialog.getByText("Enter a valid email address")).toBeVisible();
    await expect(dialog.getByLabel("Name")).toBeFocused();
    await expect(dialog).toBeVisible();

    const validationAccessibilityResults = await new AxeBuilder({ page })
      .include('[role="dialog"]')
      .analyze();
    expect(validationAccessibilityResults.violations).toEqual([]);
  });

  test("closes the inquiry dialog with Escape and restores trigger focus", async ({ page }) => {
    const trigger = page.getByRole("button", { name: "Ask about dates" });
    await trigger.click();

    const dialog = page.getByRole("dialog", { name: "Ask about dates" });
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");

    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test("shows the local-only confirmation for a valid inquiry", async ({ page }) => {
    await page.getByRole("button", { name: "Ask about dates" }).click();

    const dialog = page.getByRole("dialog", { name: "Ask about dates" });
    await dialog.getByLabel("Name").fill("Alex Morgan");
    await dialog.getByLabel("Email address").fill("alex@example.com");
    await dialog.getByLabel("Arrival date").fill("2030-06-10");
    await dialog.getByLabel("Departure date").fill("2030-06-14");
    await dialog.getByLabel("Number of guests").fill("2");
    await dialog.getByRole("button", { name: "Check availability" }).click();

    const confirmation = page.getByRole("dialog", { name: "Dates noted" });
    const confirmationHeading = confirmation.getByRole("heading", { name: "Dates noted" });
    await expect(confirmationHeading).toBeVisible();
    await expect(confirmationHeading).toBeFocused();
    await expect
      .poll(async () =>
        confirmationHeading.evaluate((element) => getComputedStyle(element).boxShadow),
      )
      .not.toBe("none");
    await expect(confirmation.getByText(/does not send your inquiry/i)).toBeVisible();

    const confirmationAccessibilityResults = await new AxeBuilder({ page })
      .include('[role="dialog"]')
      .analyze();
    expect(confirmationAccessibilityResults.violations).toEqual([]);
  });

  test("operates the sound control from the keyboard", async ({ page }) => {
    const soundControl = page.getByTestId("sound-toggle");
    await soundControl.focus();
    await expect(soundControl).toBeFocused();
    await page.keyboard.press("Enter");

    await expect
      .poll(async () => {
        const isPressed = (await soundControl.getAttribute("aria-pressed")) === "true";
        return isPressed || (await soundControl.isDisabled());
      })
      .toBe(true);
  });

  test("marks the active room as the current gallery step", async ({ page }) => {
    const gallery = page.locator("#stone-house-details");
    const roomList = gallery.getByRole("list", { name: "Residence rooms" });

    await page.evaluate(async () => {
      await document.fonts.ready;
      const section = document.querySelector<HTMLElement>("#stone-house-details");
      if (section) window.scrollTo(0, section.offsetTop);
    });
    await expect(roomList.getByRole("listitem").first()).toHaveAttribute("aria-current", "step");

    await page.evaluate(() => {
      const section = document.querySelector<HTMLElement>("#stone-house-details");
      if (!section) return;
      const travel = section.offsetHeight - window.innerHeight;
      window.scrollTo(0, section.offsetTop + travel * 0.55);
    });

    await expect(roomList.getByRole("listitem").nth(2)).toHaveAttribute("aria-current", "step");

    const accessibilityResults = await new AxeBuilder({ page }).analyze();
    expect(accessibilityResults.violations).toEqual([]);
  });

  test("does not overflow the viewport on narrow screens", async ({ page }) => {
    const dimensions = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      content: document.documentElement.scrollWidth,
    }));

    expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport + 1);
  });

  test("has no automatically detectable accessibility violations", async ({ page }) => {
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });
});

test.describe("Reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("uses held media and a static room gallery", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("domcontentloaded");

    await expect(page.getByTestId("reduced-motion-still")).toBeVisible();
    await expect(page.getByTestId("static-residence-gallery")).toBeAttached();
    await expect(page.getByTestId("scroll-residence-gallery")).toHaveCount(0);

    await page.getByRole("link", { name: "Explore the house" }).click();
    await expect(page).toHaveURL(/#stone-house-details$/);

    const accessibilityResults = await new AxeBuilder({ page }).analyze();
    expect(accessibilityResults.violations).toEqual([]);
  });
});

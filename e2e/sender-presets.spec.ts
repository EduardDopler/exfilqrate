import { expect, test } from "@playwright/test";

// US-022: Choose a sender preset.
test.describe("Sender presets", () => {
  test("shows presets first with manual settings hidden until chosen", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Sender" }).click();

    for (const preset of ["Reliable", "Balanced", "Fast"]) {
      await expect(
        page.getByRole("button", { name: preset, exact: true }),
      ).toBeVisible();
    }

    const manualToggle = page.getByRole("button", { name: "Manual" });
    await expect(manualToggle).toHaveAttribute("aria-expanded", "false");

    await manualToggle.click();
    await expect(manualToggle).toHaveAttribute("aria-expanded", "true");
  });

  test("marks Aggressive as demanding", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Sender" }).click();

    const aggressive = page.getByRole("button", { name: /Aggressive/ });
    await expect(aggressive).toContainText("demanding");
  });

  test("selects a preset and marks it as the active choice", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Sender" }).click();

    const reliable = page.getByRole("button", { name: "Reliable" });
    await reliable.click();
    await expect(reliable).toHaveAttribute("aria-pressed", "true");
  });
});

import { expect, test } from "@playwright/test";

// US-023: Adjust manual and advanced settings.
test.describe("Manual and advanced settings", () => {
  test("shows barcode format and frame rate once Manual is open", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Sender" }).click();
    await page.getByRole("button", { name: "Manual" }).click();

    await expect(
      page.getByRole("group", { name: "Barcode format" }),
    ).toBeVisible();
    await expect(page.getByLabel("Frame rate (fps)")).toBeVisible();
  });

  test("keeps advanced settings hidden until the Advanced toggle is used", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Sender" }).click();
    await page.getByRole("button", { name: "Manual" }).click();

    await expect(page.getByLabel("ECC level")).toBeHidden();

    await page.getByRole("button", { name: "Advanced" }).click();

    await expect(page.getByLabel("ECC level")).toBeVisible();
    await expect(page.getByLabel("Density level (QR version)")).toBeVisible();
    await expect(page.getByLabel("Header repeat interval")).toBeVisible();
    await expect(page.getByLabel("Redundancy target")).toBeVisible();
    await expect(page.getByLabel("Chunk size (bytes)")).toBeVisible();
  });

  test("moves the selection to Custom when a setting deviates from the active preset", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Sender" }).click();

    const balanced = page.getByRole("button", { name: "Balanced" });
    await expect(balanced).toHaveAttribute("aria-pressed", "true");

    await page.getByRole("button", { name: "Manual" }).click();
    const frameRate = page.getByLabel("Frame rate (fps)");
    await frameRate.fill("3");
    await frameRate.blur();

    await expect(balanced).toHaveAttribute("aria-pressed", "false");
  });

  test("rejects a density level too low to carry a header, keeping the previous value", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Sender" }).click();
    await page.getByRole("button", { name: "Manual" }).click();
    await page.getByRole("button", { name: "Advanced" }).click();

    const densityInput = page.getByLabel("Density level (QR version)");
    const before = await densityInput.inputValue();

    await densityInput.fill("1");
    await densityInput.blur();

    await expect(page.locator(".settings-panel__density-status")).toContainText(
      "ERR_DENSITY_TOO_LOW",
    );
    await expect(densityInput).toHaveValue(before);
  });
});

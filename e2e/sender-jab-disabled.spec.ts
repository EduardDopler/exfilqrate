import { expect, test } from "@playwright/test";

// US-027: Show JAB as a disabled future format.
test.describe("JAB disabled format", () => {
  test("shows JAB as visible but disabled, with QR selectable", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Sender" }).click();
    await page.getByRole("button", { name: "Manual" }).click();

    const qr = page.getByRole("button", { name: "QR", exact: true });
    const jab = page.getByRole("button", { name: "JAB", exact: true });

    await expect(qr).toBeVisible();
    await expect(jab).toBeVisible();
    await expect(qr).toHaveAttribute("aria-pressed", "true");
    await expect(jab).toHaveAttribute("aria-disabled", "true");
  });

  test("explains that JAB arrives in a later version", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Sender" }).click();
    await page.getByRole("button", { name: "Manual" }).click();

    const jab = page.getByRole("button", { name: "JAB", exact: true });
    await expect(jab).toHaveAttribute("title", /later version/);

    const describedbyId = await jab.getAttribute("aria-describedby");
    expect(describedbyId).toBeTruthy();
    await expect(page.locator(`#${describedbyId}`)).toContainText(
      "later version",
    );
  });

  test("rejects selecting JAB with ERR_UNSUPPORTED_FORMAT", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Sender" }).click();
    await page.getByRole("button", { name: "Manual" }).click();

    const jab = page.getByRole("button", { name: "JAB", exact: true });
    await jab.click({ force: true });

    await expect(page.getByRole("alert")).toContainText(
      "ERR_UNSUPPORTED_FORMAT",
    );
  });
});

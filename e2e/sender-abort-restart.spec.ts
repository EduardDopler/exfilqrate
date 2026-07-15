import { expect, test } from "@playwright/test";

// US-025: Abort and restart under a new transfer ID.
test.describe("Abort and restart", () => {
  test("issues a new, different transfer ID when restarting after Stop", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Sender" }).click();
    await page.getByLabel("Text to send").fill("hello broadcast");

    const control = page.getByRole("button", { name: "Start Transfer" });
    await control.click();

    const summary = page.getByRole("region", { name: "Payload summary" });
    await expect(summary).toContainText(/Transfer ID: \d+/);
    const firstIdText = await summary.textContent();
    const firstId = firstIdText?.match(/Transfer ID: (\d+)/)?.[1];
    expect(firstId).toBeTruthy();

    await page.getByRole("button", { name: "Stop Transfer" }).click();
    await expect(
      page.getByRole("button", { name: "Start Transfer" }),
    ).toBeVisible();

    await page.getByRole("button", { name: "Start Transfer" }).click();
    await expect(summary).toContainText(/Transfer ID: \d+/);
    const secondIdText = await summary.textContent();
    const secondId = secondIdText?.match(/Transfer ID: (\d+)/)?.[1];

    expect(secondId).toBeTruthy();
    expect(secondId).not.toBe(firstId);

    // The restarted transfer actually streams again, not just re-reviews.
    const frame = page.getByAltText("Barcode transmission in progress");
    await expect
      .poll(async () => frame.getAttribute("src"), { timeout: 5000 })
      .toMatch(/^data:image\/png/);
  });

  test("restarts with the newly chosen preset after lowering settings", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Sender" }).click();
    await page.getByLabel("Text to send").fill("hello broadcast");

    await page.getByRole("button", { name: "Start Transfer" }).click();
    await page.getByRole("button", { name: "Stop Transfer" }).click();

    // Lower to the most conservative preset before restarting.
    await page.getByRole("button", { name: "Reliable" }).click();
    await expect(
      page.getByRole("button", { name: "Reliable" }),
    ).toHaveAttribute("aria-pressed", "true");

    await page.getByRole("button", { name: "Start Transfer" }).click();

    const frame = page.getByAltText("Barcode transmission in progress");
    await expect
      .poll(async () => frame.getAttribute("src"), { timeout: 5000 })
      .toMatch(/^data:image\/png/);
  });
});

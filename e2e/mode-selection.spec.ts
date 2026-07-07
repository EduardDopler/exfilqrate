import { expect, test } from "@playwright/test";

// US-006: Select Sender or Receiver operation mode.
test.describe("Operation mode selection", () => {
  test("lets the user choose Sender or Receiver mode", async ({ page }) => {
    await page.goto("/");

    const sender = page.getByRole("button", { name: "Sender" });
    const receiver = page.getByRole("button", { name: "Receiver" });
    await expect(sender).toBeVisible();
    await expect(receiver).toBeVisible();

    // Neither mode is pre-selected on load.
    await expect(sender).toHaveAttribute("aria-pressed", "false");
    await expect(receiver).toHaveAttribute("aria-pressed", "false");

    await sender.click();
    await expect(sender).toHaveAttribute("aria-pressed", "true");
    await expect(receiver).toHaveAttribute("aria-pressed", "false");
  });

  test("lets the user switch modes reversibly before a transfer starts", async ({
    page,
  }) => {
    await page.goto("/");

    const sender = page.getByRole("button", { name: "Sender" });
    const receiver = page.getByRole("button", { name: "Receiver" });

    await sender.click();
    await expect(sender).toHaveAttribute("aria-pressed", "true");

    await receiver.click();
    await expect(receiver).toHaveAttribute("aria-pressed", "true");
    await expect(sender).toHaveAttribute("aria-pressed", "false");

    await sender.click();
    await expect(sender).toHaveAttribute("aria-pressed", "true");
    await expect(receiver).toHaveAttribute("aria-pressed", "false");
  });
});

import { expect, test } from "@playwright/test";

// US-009: Clear state with a New Transfer action.
test.describe("New Transfer reset", () => {
  test("clears the selected mode and returns to a ready-to-start state", async ({
    page,
  }) => {
    await page.goto("/");

    const sender = page.getByRole("button", { name: "Sender" });
    const receiver = page.getByRole("button", { name: "Receiver" });
    const newTransfer = page.getByRole("button", { name: "New Transfer" });

    // Nothing to clear yet.
    await expect(newTransfer).toBeDisabled();

    await sender.click();
    await expect(sender).toHaveAttribute("aria-pressed", "true");
    await expect(newTransfer).toBeEnabled();

    await newTransfer.click();

    await expect(sender).toHaveAttribute("aria-pressed", "false");
    await expect(receiver).toHaveAttribute("aria-pressed", "false");
    await expect(newTransfer).toBeDisabled();

    const storageCounts = await page.evaluate(() => ({
      localStorageLength: localStorage.length,
      sessionStorageLength: sessionStorage.length,
    }));
    expect(storageCounts).toEqual({
      localStorageLength: 0,
      sessionStorageLength: 0,
    });

    // The app is fully usable again after the reset.
    await receiver.click();
    await expect(receiver).toHaveAttribute("aria-pressed", "true");
  });
});

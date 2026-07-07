import { expect, test } from "@playwright/test";

// US-008: Reset active transfer state on reload (VR-17 — active state is
// in memory only; nothing persists across a reload).
test.describe("Reset state on reload", () => {
  test("clears the selected mode and leaves no persistent storage after a reload", async ({
    page,
  }) => {
    await page.goto("/");

    const sender = page.getByRole("button", { name: "Sender" });
    const receiver = page.getByRole("button", { name: "Receiver" });

    await sender.click();
    await expect(sender).toHaveAttribute("aria-pressed", "true");

    await page.reload();

    const senderAfterReload = page.getByRole("button", { name: "Sender" });
    const receiverAfterReload = page.getByRole("button", { name: "Receiver" });
    await expect(senderAfterReload).toHaveAttribute("aria-pressed", "false");
    await expect(receiverAfterReload).toHaveAttribute("aria-pressed", "false");

    const storageCounts = await page.evaluate(() => ({
      localStorageLength: localStorage.length,
      sessionStorageLength: sessionStorage.length,
    }));
    expect(storageCounts).toEqual({
      localStorageLength: 0,
      sessionStorageLength: 0,
    });

    // The reset mode is fully usable again, not just visually cleared.
    await receiver.click();
    await expect(receiver).toHaveAttribute("aria-pressed", "true");
  });
});

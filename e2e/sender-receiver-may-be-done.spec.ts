import { expect, test } from "@playwright/test";

// US-026: Signal that the receiver may be done.
test.describe("Receiver-may-be-done hint", () => {
  test("stays hidden until the theoretical estimate's overrun margin has elapsed, then shows an unobtrusive message naming only the receiver as able to confirm", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Sender" }).click();

    const hint = page.getByText("The receiver may be done by now", {
      exact: false,
    });
    await expect(hint).toBeHidden();

    // A tiny payload keeps the Balanced preset's theoretical estimate (and
    // its ~20% overrun margin) well under a couple of seconds. The timeout
    // allows for the 3-second 3-2-1 countdown that now precedes the real
    // stream (the estimate is measured from the real stream's start).
    await page.getByLabel("Text to send").fill("hi");
    await page.getByRole("button", { name: "Start Transfer" }).click();

    await expect(hint).toBeVisible({ timeout: 8000 });
    await expect(hint).toContainText(
      "only the receiver can confirm a transfer completed successfully",
    );
  });

  test("hides the hint again once the transfer is stopped", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Sender" }).click();
    await page.getByLabel("Text to send").fill("hi");
    await page.getByRole("button", { name: "Start Transfer" }).click();

    const hint = page.getByText("The receiver may be done by now", {
      exact: false,
    });
    await expect(hint).toBeVisible({ timeout: 8000 });

    await page.getByRole("button", { name: "Stop Transfer" }).click();
    await expect(hint).toBeHidden();
  });
});

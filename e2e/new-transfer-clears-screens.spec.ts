import { expect, test } from "@playwright/test";

// US-062: New Transfer clears the Sender and Receiver screens.
test.describe("New Transfer clears screen content", () => {
  test("clears the sender's payload and summary on New Transfer", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Sender" }).click();

    const textarea = page.getByLabel("Text to send");
    await textarea.fill("some payload to send");

    const summary = page.getByRole("region", { name: "Payload summary" });
    await expect(summary).toBeVisible();

    await page.getByRole("button", { name: "Start Transfer" }).click();
    await expect(summary).toContainText(/Transfer ID: \d+/);

    await page.getByRole("button", { name: "New Transfer" }).click();

    // Re-enter Sender mode: nothing from the previous transfer remains.
    await page.getByRole("button", { name: "Sender" }).click();
    await expect(textarea).toHaveValue("");
    await expect(summary).toBeHidden();
    await expect(
      page.getByRole("button", { name: "Start Transfer" }),
    ).toBeVisible();
  });

  test("stops an in-progress broadcast on New Transfer", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Sender" }).click();
    await page.getByLabel("Text to send").fill("hello broadcast");
    await page.getByRole("button", { name: "Start Transfer" }).click();

    const frame = page.getByAltText("Barcode transmission in progress");
    await expect
      .poll(async () => frame.getAttribute("src"), { timeout: 5000 })
      .toMatch(/^data:image\/png/);

    await page.getByRole("button", { name: "New Transfer" }).click();

    await page.getByRole("button", { name: "Sender" }).click();
    await expect(frame).toBeHidden();
    await expect(
      page.getByRole("button", { name: "Start Transfer" }),
    ).toBeVisible();
  });

  test("keeps the receiver screen's detection and delivery regions reset after New Transfer", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Receiver" }).click();
    await expect(page.getByRole("region", { name: "Delivery" })).toBeHidden();

    await page.getByRole("button", { name: "New Transfer" }).click();

    await page.getByRole("button", { name: "Receiver" }).click();
    await expect(page.getByRole("region", { name: "Delivery" })).toBeHidden();
  });
});

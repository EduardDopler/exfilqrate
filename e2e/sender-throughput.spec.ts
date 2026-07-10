import { expect, test } from "@playwright/test";

// US-064: Sender offered byte rate readout.
test.describe("Sender offered byte rate", () => {
  test("shows a labelled offered rate while broadcasting, hidden otherwise", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Sender" }).click();

    const rate = page.locator(".broadcast-view__throughput");
    await expect(rate).toBeHidden();

    await page.getByLabel("Text to send").fill("hello broadcast");
    await page.getByRole("button", { name: "Start transfer" }).click();

    await expect(rate).toBeVisible();
    await expect(rate).toContainText("Offered rate:");
    await expect(rate).toContainText("not the receiver's confirmed rate");

    await page.getByRole("button", { name: "Stop transfer" }).click();
    await expect(rate).toBeHidden();
  });
});

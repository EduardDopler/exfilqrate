import { expect, test } from "@playwright/test";

// US-063: Payload change resets a stale review after Stop.
test.describe("Payload change resets a stale review after Stop", () => {
  test("clears the stale review when text is edited after Stop", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Sender" }).click();
    const firstText = "first payload";
    await page.getByLabel("Text to send").fill(firstText);
    await page.getByRole("button", { name: "Start transfer" }).click();

    const review = page.getByRole("region", { name: "Payload review" });
    await expect(review).toBeVisible();
    const firstByteSize = new TextEncoder().encode(firstText).byteLength;
    await expect(review).toContainText(`${firstByteSize} bytes`);

    await page.getByRole("button", { name: "Stop transfer" }).click();
    await expect(review).toBeVisible(); // Still showing the stopped transfer's review.

    await page.getByLabel("Text to send").fill("a different, longer payload");
    await expect(review).toBeHidden();
  });

  test("clears the stale review when a different file is selected after Stop", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Sender" }).click();
    await page.getByRole("button", { name: "File" }).click();
    await page.getByLabel("File to send").setInputFiles({
      name: "first.bin",
      mimeType: "application/octet-stream",
      buffer: Buffer.from([1, 2, 3]),
    });
    await page.getByRole("button", { name: "Start transfer" }).click();

    const review = page.getByRole("region", { name: "Payload review" });
    await expect(review).toBeVisible();

    await page.getByRole("button", { name: "Stop transfer" }).click();
    await page.getByLabel("File to send").setInputFiles({
      name: "second.bin",
      mimeType: "application/octet-stream",
      buffer: Buffer.from([4, 5, 6, 7]),
    });

    await expect(review).toBeHidden();
  });

  test("reviews the current payload with a fresh transfer ID after starting again", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Sender" }).click();
    await page.getByLabel("Text to send").fill("first payload");
    await page.getByRole("button", { name: "Start transfer" }).click();

    const review = page.getByRole("region", { name: "Payload review" });
    const firstTransferId = await review
      .locator("dd")
      .nth(4) // type, characters, size, SHA-256, Transfer ID, protocol version
      .textContent();

    await page.getByRole("button", { name: "Stop transfer" }).click();
    const secondText = "a longer, different payload";
    await page.getByLabel("Text to send").fill(secondText);
    await expect(review).toBeHidden();

    await page.getByRole("button", { name: "Start transfer" }).click();
    await expect(review).toBeVisible();
    const secondByteSize = new TextEncoder().encode(secondText).byteLength;
    await expect(review).toContainText(`${secondByteSize} bytes`);
    const secondTransferId = await review.locator("dd").nth(4).textContent();
    expect(secondTransferId).not.toBe(firstTransferId);
  });
});

import { expect, test } from "@playwright/test";

// US-063: Payload change resets a stale transfer ID after Stop.
test.describe("Payload change resets a stale transfer after Stop", () => {
  test("clears the stale transfer ID when text is edited after Stop", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Sender" }).click();
    const firstText = "first payload";
    await page.getByLabel("Text to send").fill(firstText);
    await page.getByRole("button", { name: "Start Transfer" }).click();

    const summary = page.getByRole("region", { name: "Payload summary" });
    await expect(summary).toContainText(/Transfer ID: \d+/);
    const firstByteSize = new TextEncoder().encode(firstText).byteLength;
    await expect(summary).toContainText(`${firstByteSize} bytes`);

    await page.getByRole("button", { name: "Stop Transfer" }).click();
    // Still showing the stopped transfer's ID until the payload changes.
    await expect(summary).toContainText(/Transfer ID: \d+/);

    await page.getByLabel("Text to send").fill("a different, longer payload");
    await expect(summary).not.toContainText("Transfer ID");
  });

  test("clears the stale transfer ID when a different file is selected after Stop", async ({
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
    await page.getByRole("button", { name: "Start Transfer" }).click();

    const summary = page.getByRole("region", { name: "Payload summary" });
    await expect(summary).toContainText(/Transfer ID: \d+/);

    await page.getByRole("button", { name: "Stop Transfer" }).click();
    await page.getByLabel("File to send").setInputFiles({
      name: "second.bin",
      mimeType: "application/octet-stream",
      buffer: Buffer.from([4, 5, 6, 7]),
    });

    await expect(summary).not.toContainText("Transfer ID");
  });

  test("starts the current payload with a fresh transfer ID after starting again", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Sender" }).click();
    await page.getByLabel("Text to send").fill("first payload");
    await page.getByRole("button", { name: "Start Transfer" }).click();

    const summary = page.getByRole("region", { name: "Payload summary" });
    const firstIdText = await summary.textContent();
    const firstId = firstIdText?.match(/Transfer ID: (\d+)/)?.[1];
    expect(firstId).toBeTruthy();

    await page.getByRole("button", { name: "Stop Transfer" }).click();
    const secondText = "a longer, different payload";
    await page.getByLabel("Text to send").fill(secondText);
    await expect(summary).not.toContainText("Transfer ID");

    await page.getByRole("button", { name: "Start Transfer" }).click();
    const secondByteSize = new TextEncoder().encode(secondText).byteLength;
    await expect(summary).toContainText(`${secondByteSize} bytes`);
    const secondIdText = await summary.textContent();
    const secondId = secondIdText?.match(/Transfer ID: (\d+)/)?.[1];
    expect(secondId).not.toBe(firstId);
  });
});

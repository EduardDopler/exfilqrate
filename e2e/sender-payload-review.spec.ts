import { expect, test } from "@playwright/test";

// US-021: Review the payload before sending.
test.describe("Payload review", () => {
  test("shows character count, byte size, SHA-256, transfer ID, and protocol version for a text payload", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Sender" }).click();

    const text = "café ☕ second line";
    await page.getByLabel("Text to send").fill(text);
    await page.getByRole("button", { name: "Start transfer" }).click();

    const review = page.getByRole("region", { name: "Payload review" });
    await expect(review).toContainText("Payload type");
    await expect(review).toContainText("Text");
    const characterCount = [...text].length;
    await expect(review).toContainText(`Characters${characterCount}`);
    const byteSize = new TextEncoder().encode(text).byteLength;
    await expect(review).toContainText(`Size${byteSize} bytes`);
    await expect(review).toContainText(/SHA-256[0-9a-f]{64}/);
    await expect(review).toContainText(/Transfer ID\d+/);
    await expect(review).toContainText(/Protocol version\d+/);
  });

  test("shows file name, byte size, MIME type, SHA-256, transfer ID, and protocol version for a file payload", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Sender" }).click();
    await page.getByRole("button", { name: "File" }).click();

    const bytes = Buffer.from([0, 1, 2, 253, 254, 255, 42]);
    await page.getByLabel("File to send").setInputFiles({
      name: "notes.bin",
      mimeType: "application/octet-stream",
      buffer: bytes,
    });
    await page.getByRole("button", { name: "Start transfer" }).click();

    const review = page.getByRole("region", { name: "Payload review" });
    await expect(review).toContainText("Payload type");
    await expect(review).toContainText("File");
    await expect(review).toContainText("File namenotes.bin");
    await expect(review).toContainText(`Size${bytes.byteLength} bytes`);
    await expect(review).toContainText("Typeapplication/octet-stream");
    await expect(review).toContainText(/SHA-256[0-9a-f]{64}/);
    await expect(review).toContainText(/Transfer ID\d+/);
    await expect(review).toContainText(/Protocol version\d+/);
  });

  // Also satisfies US-029 (Warn about rapid flashing), which asks for the
  // identical note; no separate implementation was needed.
  test("shows a flashing warning note before transmission", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Sender" }).click();

    await page.getByLabel("Text to send").fill("hello");
    await page.getByRole("button", { name: "Start transfer" }).click();

    const review = page.getByRole("region", { name: "Payload review" });
    await expect(review).toContainText(
      "Warning: rapid flashing may occur during transmission.",
    );
  });
});

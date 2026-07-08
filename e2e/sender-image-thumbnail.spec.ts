import { expect, test } from "@playwright/test";

// US-028: Preview an image thumbnail on preflight.
test.describe("Image thumbnail on preflight", () => {
  test("shows a thumbnail preview for an image file", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Sender" }).click();
    await page.getByRole("button", { name: "File" }).click();

    // A minimal valid 1x1 red PNG.
    const png = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
      "base64",
    );
    await page.getByLabel("File to send").setInputFiles({
      name: "pixel.png",
      mimeType: "image/png",
      buffer: png,
    });
    await page.getByRole("button", { name: "Start transfer" }).click();

    const review = page.getByRole("region", { name: "Payload review" });
    const thumbnail = review.getByAltText("Preview of the selected image");
    await expect(thumbnail).toBeVisible();
    await expect(thumbnail).toHaveJSProperty("naturalWidth", 1);
  });

  test("shows no thumbnail for a non-image file, only metadata", async ({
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
    await expect(
      review.getByAltText("Preview of the selected image"),
    ).toHaveCount(0);
    await expect(review).toContainText("File namenotes.bin");
  });
});

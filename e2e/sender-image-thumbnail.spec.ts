import { expect, test } from "@playwright/test";

// US-028: Preview an image thumbnail next to the file picker.
test.describe("Image thumbnail on preflight", () => {
  test("shows a thumbnail preview as soon as an image file is selected", async ({
    page,
  }) => {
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

    const thumbnail = page.getByAltText("Preview of the selected image");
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

    await expect(
      page.getByAltText("Preview of the selected image"),
    ).toBeHidden();

    const summary = page.getByRole("region", { name: "Payload summary" });
    await expect(summary).toContainText("File namenotes.bin");
  });
});

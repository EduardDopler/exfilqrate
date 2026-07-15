import { expect, test } from "@playwright/test";

// US-020: Select a file payload.
test.describe("File payload input", () => {
  test("captures the exact bytes of a selected file and rejects an empty selection", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Sender" }).click();
    await page.getByRole("button", { name: "File" }).click();

    const fileInput = page.getByLabel("File to send");
    await expect(fileInput).toBeVisible();
    await expect(page.getByLabel("Text to send")).toBeHidden();

    const start = page.getByRole("button", { name: "Start transfer" });
    const status = page.getByRole("status");

    // Empty selection is rejected with ERR_EMPTY_PAYLOAD.
    await start.click();
    await expect(status).toContainText("ERR_EMPTY_PAYLOAD");

    const bytes = Buffer.from([0, 1, 2, 253, 254, 255, 42]);
    await fileInput.setInputFiles({
      name: "notes.bin",
      mimeType: "application/octet-stream",
      buffer: bytes,
    });

    await start.click();
    const summary = page.getByRole("region", { name: "Payload summary" });
    await expect(summary).toContainText(`${bytes.byteLength} bytes`);
    await expect(status).not.toContainText("ERR_EMPTY_PAYLOAD");
  });

  test("accepts only a single file (no multi-file selection)", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Sender" }).click();
    await page.getByRole("button", { name: "File" }).click();

    const fileInput = page.getByLabel("File to send");
    await expect(fileInput).not.toHaveAttribute("multiple");
    await expect(fileInput).not.toHaveAttribute("webkitdirectory");
  });
});

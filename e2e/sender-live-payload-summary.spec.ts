import { expect, test } from "@playwright/test";

// US-060: Live payload summary with a debounced SHA-256.
test.describe("Live payload summary", () => {
  test("shows a live summary as text is typed, settling to a real hash", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Sender" }).click();

    const summary = page.getByRole("region", { name: "Payload summary" });
    await expect(summary).toBeHidden();

    const textarea = page.getByLabel("Text to send");
    const text = "café ☕ second line";
    await textarea.fill(text);

    await expect(summary).toBeVisible();
    const byteSize = new TextEncoder().encode(text).byteLength;
    await expect(summary).toContainText(`${byteSize} bytes`);
    await expect(summary).toContainText("Estimated source symbols");
    await expect(summary).toContainText("Estimated duration");

    // The digest settles to a real value shortly after typing stops,
    // rather than staying "Computing…" forever.
    await expect(summary).not.toContainText("Computing…", { timeout: 5000 });

    // The same box also carries the protocol version and the flashing
    // warning note, both shown as soon as a payload is present rather than
    // waiting for a separate preflight step (US-021's superseding note).
    await expect(summary).toContainText(/Protocol version\d+/);
    await expect(summary).toContainText(
      "Warning: rapid flashing may occur during transmission.",
    );
  });

  test("shows a transfer ID once Start transfer is pressed", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Sender" }).click();

    const summary = page.getByRole("region", { name: "Payload summary" });
    await page.getByLabel("Text to send").fill("hello");
    await expect(summary).not.toContainText("Transfer ID");

    await page.getByRole("button", { name: "Start transfer" }).click();
    await expect(summary).toContainText(/Transfer ID: \d+/);
  });

  test("shows a live summary with file name and MIME type on file selection", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Sender" }).click();
    await page.getByRole("button", { name: "File" }).click();

    const summary = page.getByRole("region", { name: "Payload summary" });
    await expect(summary).toBeHidden();

    const bytes = Buffer.from([0, 1, 2, 253, 254, 255, 42]);
    await page.getByLabel("File to send").setInputFiles({
      name: "notes.bin",
      mimeType: "application/octet-stream",
      buffer: bytes,
    });

    await expect(summary).toBeVisible();
    await expect(summary).toContainText("notes.bin");
    await expect(summary).toContainText("application/octet-stream");
    await expect(summary).toContainText(`${bytes.byteLength} bytes`);
  });

  test("removes the summary rather than showing stale figures once cleared", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Sender" }).click();

    const summary = page.getByRole("region", { name: "Payload summary" });
    const textarea = page.getByLabel("Text to send");

    await textarea.fill("some text");
    await expect(summary).toBeVisible();

    await textarea.fill("");
    await expect(summary).toBeHidden();
  });
});

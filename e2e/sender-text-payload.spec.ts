import { expect, test } from "@playwright/test";

// US-019: Enter a text payload.
test.describe("Text payload input", () => {
  test("captures entered text and rejects an empty payload on start", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Sender" }).click();

    const textarea = page.getByLabel("Text to send");
    await expect(textarea).toBeVisible();

    const start = page.getByRole("button", { name: "Start transfer" });
    const status = page.getByRole("status");

    // Empty payload is rejected with ERR_EMPTY_PAYLOAD.
    await start.click();
    await expect(status).toContainText("ERR_EMPTY_PAYLOAD");

    // Entering text lets the payload be prepared, byte-exact, and shown in
    // the payload summary (US-060/US-021).
    const text = "café ☕ second line";
    await textarea.fill(text);
    await start.click();
    const byteSize = new TextEncoder().encode(text).byteLength;
    const summary = page.getByRole("region", { name: "Payload summary" });
    await expect(summary).toContainText(`${byteSize} bytes`);
    await expect(status).not.toContainText("ERR_EMPTY_PAYLOAD");
  });

  test("hides the sender screen until Sender mode is selected", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByLabel("Text to send")).toBeHidden();

    await page.getByRole("button", { name: "Sender" }).click();
    await expect(page.getByLabel("Text to send")).toBeVisible();
  });
});

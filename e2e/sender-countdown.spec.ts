import { expect, test } from "@playwright/test";

// US-024: A 3-2-1 "get ready" countdown plays before the real broadcast.
test.describe("Sender get-ready countdown", () => {
  test("counts down 3, 2, 1 as QR-styled bitmaps before streaming", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Sender" }).click();
    await page.getByLabel("Text to send").fill("hello broadcast");

    const frame = page.getByAltText("Barcode transmission in progress");
    const countdown = page.locator(".broadcast-view__countdown");

    await page.getByRole("button", { name: "Start Transfer" }).click();

    // The countdown caption appears and steps down through 3, 2, 1. Each
    // step also swaps a QR-styled bitmap into the same frame element the
    // real stream later uses.
    await expect(countdown).toBeVisible();
    await expect(countdown).toContainText("starting in 3");
    await expect(frame).toBeVisible();
    await expect
      .poll(async () => frame.getAttribute("src"))
      .toMatch(/^data:image\/png/);

    await expect(countdown).toContainText("starting in 2", { timeout: 3000 });
    await expect(countdown).toContainText("starting in 1", { timeout: 3000 });

    // Once the countdown finishes it hides, and the real frame loop takes
    // over — the offered-rate readout only appears with the real stream.
    await expect(countdown).toBeHidden({ timeout: 3000 });
    await expect(page.locator(".broadcast-view__throughput")).toBeVisible();
  });

  test("cancels the countdown if the sender presses Stop mid-count", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Sender" }).click();
    await page.getByLabel("Text to send").fill("hello broadcast");

    const countdown = page.locator(".broadcast-view__countdown");
    await page.getByRole("button", { name: "Start Transfer" }).click();
    await expect(countdown).toContainText("starting in 3");

    // Stop while still counting down: the countdown disappears and no real
    // stream ever starts.
    await page.getByRole("button", { name: "Stop Transfer" }).click();
    await expect(countdown).toBeHidden();
    await expect(
      page.getByAltText("Barcode transmission in progress"),
    ).toBeHidden();
    await expect(page.locator(".broadcast-view__throughput")).toBeHidden();
  });
});

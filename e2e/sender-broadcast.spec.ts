import { expect, test } from "@playwright/test";

// US-024: Broadcast the barcode stream.
test.describe("Barcode broadcast", () => {
  test("hides the barcode frame element until a transfer actually starts", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Sender" }).click();

    const frame = page.getByAltText("Barcode transmission in progress");
    await expect(frame).toBeHidden();

    await page.getByLabel("Text to send").fill("hello broadcast");
    await page.getByRole("button", { name: "Start transfer" }).click();
    await expect(frame).toBeVisible();

    await page.getByRole("button", { name: "Stop transfer" }).click();
    await expect(frame).toBeHidden();
  });

  test("begins rendering QR frames as soon as the transfer starts", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Sender" }).click();
    await page.getByLabel("Text to send").fill("hello broadcast");
    await page.getByRole("button", { name: "Start transfer" }).click();

    const frame = page.getByAltText("Barcode transmission in progress");
    await expect
      .poll(async () => frame.getAttribute("src"), { timeout: 5000 })
      .toMatch(/^data:image\/png/);
  });

  test("keeps rendering new frames continuously until stopped", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Sender" }).click();
    await page.getByLabel("Text to send").fill("hello broadcast");
    await page.getByRole("button", { name: "Start transfer" }).click();

    const frame = page.getByAltText("Barcode transmission in progress");
    await expect
      .poll(async () => frame.getAttribute("src"), { timeout: 5000 })
      .toMatch(/^data:image\/png/);
    const first = await frame.getAttribute("src");

    // The default (Balanced) preset renders at 5 fps; header/data frames
    // differ, so within a couple of frame intervals the image must change —
    // proof the loop is still streaming, not a one-shot render.
    await expect
      .poll(async () => frame.getAttribute("src"), { timeout: 5000 })
      .not.toBe(first);
  });

  test("stops rendering once the sender presses Stop", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Sender" }).click();
    await page.getByLabel("Text to send").fill("hello broadcast");
    const control = page.getByRole("button", { name: "Start transfer" });
    await control.click();

    const frame = page.getByAltText("Barcode transmission in progress");
    await expect
      .poll(async () => frame.getAttribute("src"), { timeout: 5000 })
      .toMatch(/^data:image\/png/);

    const stopControl = page.getByRole("button", { name: "Stop transfer" });
    await expect(stopControl).toBeVisible();
    await stopControl.click();
    await expect(
      page.getByRole("button", { name: "Start transfer" }),
    ).toBeVisible();

    const stoppedSrc = await frame.getAttribute("src");
    // Give the loop a few frame intervals' worth of time to prove it does
    // not keep rendering after Stop.
    await page.waitForTimeout(500);
    await expect(frame).toHaveAttribute("src", stoppedSrc ?? "");
  });

  test("keeps streaming changing frames after manually lowering the density level below the current chunk size", async ({
    page,
  }) => {
    // Reproduces a reported bug: Manual + Advanced settings let the density
    // level (QR version) and chunk size be set independently. Lowering the
    // density level while a much larger chunk size carries over from the
    // default preset must not silently drop every data frame — the sender
    // must still see a genuinely changing stream, not one static QR code.
    await page.goto("/");
    await page.getByRole("button", { name: "Sender" }).click();
    await page.getByLabel("Text to send").fill("ABC");

    await page.getByRole("button", { name: "Manual" }).click();
    await page.getByRole("button", { name: "Advanced" }).click();
    const densityInput = page.getByLabel("Density level (QR version)");
    await densityInput.fill("18");
    await densityInput.blur();

    await page.getByRole("button", { name: "Start transfer" }).click();

    const frame = page.getByAltText("Barcode transmission in progress");
    await expect
      .poll(async () => frame.getAttribute("src"), { timeout: 5000 })
      .toMatch(/^data:image\/png/);
    const first = await frame.getAttribute("src");

    await expect
      .poll(async () => frame.getAttribute("src"), { timeout: 5000 })
      .not.toBe(first);
  });
});

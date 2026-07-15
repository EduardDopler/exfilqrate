import { expect, test } from "@playwright/test";

// US-045: Play the calibration training sequence.
test.describe("Calibration training sequence", () => {
  test("shows JAB as unavailable and hides the barcode until started", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Sender" }).click();

    const calibration = page.getByRole("region", { name: "Calibration" });
    await expect(calibration).toContainText("JAB is not supported yet");

    const frame = calibration.getByAltText("Calibration barcode");
    await expect(frame).toBeHidden();
  });

  test("plays a self-describing QR sequence once started, embedding density/ECC/frame index in the status", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Sender" }).click();

    const calibration = page.getByRole("region", { name: "Calibration" });
    await calibration
      .getByRole("button", { name: "Play calibration sequence" })
      .click();

    const frame = calibration.getByAltText("Calibration barcode");
    await expect
      .poll(async () => frame.getAttribute("src"), { timeout: 5000 })
      .toMatch(/^data:image\/png/);

    await expect(
      calibration.locator(".calibration-panel__status"),
    ).toContainText(
      /Lap \d+ — configuration \d+\/\d+, frame \d+\/\d+ — density \d+, ECC [LMQH], \d+ fps/,
    );

    await calibration
      .getByRole("button", { name: "Stop calibration sequence" })
      .click();
    await expect(frame).toBeHidden();
  });

  test("loops the sequence indefinitely instead of stopping, so a late-joining receiver still sees every configuration", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Sender" }).click();

    const calibration = page.getByRole("region", { name: "Calibration" });
    await calibration
      .getByRole("button", { name: "Play calibration sequence" })
      .click();

    const status = calibration.locator(".calibration-panel__status");
    // A full lap of the fixed sweep takes only a few seconds (the fastest
    // configurations run at up to 12 fps); wait for it to wrap around to
    // "Lap 2" rather than stopping on its own after one pass.
    await expect(status).toContainText(/^Lap 2 /, { timeout: 15000 });

    await calibration
      .getByRole("button", { name: "Stop calibration sequence" })
      .click();
  });
});

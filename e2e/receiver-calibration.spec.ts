import { expect, test } from "@playwright/test";

// US-046: Measure and recommend a calibration result.
// US-049: Handle no reliable configuration found.
//
// As with the other receiver tickets, a real end-to-end camera-captured
// training sweep (reading actual rendered calibration QR frames) is
// exercised by recorded video fixtures (EPIC-10, US-054), not here. This
// spec covers the DOM/UI scaffolding: starting a sweep with no frames ever
// decoded (the fake camera device shows a blank/synthetic feed, not a real
// calibration stream) deterministically reaches "no reliable configuration"
// once finished, and the guidance text is shown, display-only.
test.use({
  permissions: ["camera"],
  launchOptions: {
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
    ],
  },
});

test("requests the camera, sweeps, and reports no reliable configuration when nothing was decoded", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Receiver" }).click();

  const calibration = page.getByRole("region", { name: "Calibration" });
  await calibration.getByRole("button", { name: "Start calibration" }).click();

  const video = calibration.locator(".calibration-panel__video");
  await expect(video).toBeVisible();

  const measurements = calibration.locator(
    ".calibration-panel__measurements li",
  );
  await expect(measurements.first()).toBeVisible();

  await calibration.getByRole("button", { name: "Finish sweep" }).click();

  const recommendation = calibration.locator(
    ".calibration-panel__recommendation",
  );
  await expect(recommendation).toHaveAttribute(
    "data-result",
    "ERR_NO_RELIABLE_CONFIG",
  );
  await expect(recommendation).toContainText(
    "improving lighting, moving closer, or holding the camera steadier",
  );
});

test("pauses the normal receiving camera while calibration owns the camera, and resumes it once the sweep finishes", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Receiver" }).click();

  const receiverStatus = page.locator(".receiver-screen__status");
  const receiverVideo = page.locator(".receiver-screen__video");
  await expect(receiverStatus).toHaveAttribute("data-result", "ok");
  await expect(receiverVideo).toBeVisible();

  const calibration = page.getByRole("region", { name: "Calibration" });
  await calibration.getByRole("button", { name: "Start calibration" }).click();

  // Only one camera session is ever active: starting calibration must
  // release the normal receiving camera, not run alongside it.
  await expect(receiverVideo).toBeHidden();
  await expect(receiverStatus).toContainText("paused");
  await expect(calibration.locator(".calibration-panel__video")).toBeVisible();

  await calibration.getByRole("button", { name: "Finish sweep" }).click();

  // Finishing the sweep hands the camera back to normal receiving.
  await expect(receiverVideo).toBeVisible();
  await expect(receiverStatus).toHaveAttribute("data-result", "ok");
  await expect(receiverStatus).toContainText("Camera access granted");
  await expect(calibration.locator(".calibration-panel__video")).toBeHidden();
});

test("cancels an in-progress sweep and releases its camera when switching away from Receiver mode", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Receiver" }).click();

  const calibration = page.getByRole("region", { name: "Calibration" });
  await calibration.getByRole("button", { name: "Start calibration" }).click();

  const calibrationVideo = calibration.locator(".calibration-panel__video");
  await expect(calibrationVideo).toBeVisible();

  await page.getByRole("button", { name: "Sender" }).click();

  // Switching away mid-sweep must not leave calibration's camera running
  // in the background, and must not present a final recommendation from
  // an interrupted sweep (UC-08's minimal guarantee).
  await expect(calibrationVideo).toBeHidden();
  await expect(
    calibration.locator(".calibration-panel__recommendation"),
  ).toBeHidden();

  await page.getByRole("button", { name: "Receiver" }).click();
  await expect(
    calibration.getByRole("button", { name: "Start calibration" }),
  ).toBeVisible();
});

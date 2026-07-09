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

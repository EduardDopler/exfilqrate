import { expect, test } from "@playwright/test";

// US-031: Detect a transfer and display its header.
//
// Feeding a real, camera-captured QR code containing our exact binary wire
// format is exercised by recorded video fixtures (EPIC-10, US-054), not
// here — Chromium's fake-camera device has no way to project our own
// rendered frames as its video source. This spec covers the DOM/UI
// scaffolding: the detection region appears once camera access is granted,
// starts in the "not detected" state, and shows no metadata until a
// transfer is actually detected.
test.use({
  permissions: ["camera"],
  launchOptions: {
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
    ],
  },
});

test("shows a not-detected status and no metadata until a transfer is found", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Receiver" }).click();

  const status = page.locator(".receiver-screen__status");
  await expect(status).toHaveAttribute("data-result", "ok");

  const detectionRegion = page.getByRole("region", {
    name: "Transfer detection",
  });
  await expect(detectionRegion).toBeVisible();
  await expect(
    detectionRegion.locator(".transfer-detection__status"),
  ).toHaveText(/Not detected yet/);
  await expect(
    detectionRegion.locator(".transfer-detection__fields"),
  ).toBeHidden();
});

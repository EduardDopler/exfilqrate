import { expect, test } from "@playwright/test";

// US-034: Show contextual aiming guidance.
//
// As with the other receiver tickets, exercising a real fluctuating decode
// rate needs a genuine camera-captured barcode stream, which is covered by
// recorded video fixtures (EPIC-10, US-054), not here. This spec covers the
// DOM/UI scaffolding: the aiming guidance region appears once camera access
// is granted and reports "not detected" before any barcode has been seen.
test.use({
  permissions: ["camera"],
  launchOptions: {
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
    ],
  },
});

test("shows a not-detected indicator once scanning starts", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Receiver" }).click();

  const status = page.locator(".receiver-screen__status");
  await expect(status).toHaveAttribute("data-result", "ok");

  const aimingRegion = page.getByRole("region", { name: "Aiming guidance" });
  await expect(aimingRegion).toBeVisible();

  const detection = page.locator(".aiming-guidance__detection");
  await expect(detection).toHaveText(/Barcode not detected/, {
    timeout: 5000,
  });
});

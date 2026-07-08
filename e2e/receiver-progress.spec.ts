import { expect, test } from "@playwright/test";

// US-033: Show progress and estimated remaining time.
//
// As with US-031/US-032, feeding a real camera-captured barcode stream is
// exercised by recorded video fixtures (EPIC-10, US-054), not here. This
// spec covers the DOM/UI scaffolding: the progress region stays hidden
// until a transfer is detected, matching "there is nothing to report
// progress on while merely waiting".
test.use({
  permissions: ["camera"],
  launchOptions: {
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
    ],
  },
});

test("keeps the progress region hidden until a transfer is detected", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Receiver" }).click();

  const status = page.locator(".receiver-screen__status");
  await expect(status).toHaveAttribute("data-result", "ok");

  const progressRegion = page.getByRole("region", {
    name: "Transfer progress",
  });
  await expect(progressRegion).toBeHidden();
});

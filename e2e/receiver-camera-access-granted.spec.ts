import { expect, test } from "@playwright/test";

// US-030: Grant camera access with recovery guidance.
test.use({
  permissions: ["camera"],
  launchOptions: {
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
    ],
  },
});

test("starts the live camera feed and lets receiving begin", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Receiver" }).click();

  const status = page.locator(".receiver-screen__status");
  await expect(status).toHaveText(/Camera access granted/);
  await expect(status).toHaveAttribute("data-result", "ok");

  const video = page.locator(".receiver-screen__video");
  await expect(video).toBeVisible();
});

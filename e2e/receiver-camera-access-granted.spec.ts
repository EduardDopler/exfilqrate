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

test("releases the camera when switching away from Receiver mode, and re-requests it when switching back", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Receiver" }).click();

  const video = page.locator(".receiver-screen__video");
  await expect(video).toBeVisible();
  await expect
    .poll(() => video.evaluate((el: HTMLVideoElement) => el.srcObject !== null))
    .toBe(true);

  await page.getByRole("button", { name: "Sender" }).click();

  // Switching away must actually release the stream (not just hide the
  // video) — no hardware access should keep running behind the hidden
  // Receiver screen.
  await expect(video).toBeHidden();
  await expect(video).toHaveJSProperty("srcObject", null);

  await page.getByRole("button", { name: "Receiver" }).click();

  const status = page.locator(".receiver-screen__status");
  await expect(status).toHaveText(/Camera access granted/);
  await expect(video).toBeVisible();
  await expect
    .poll(() => video.evaluate((el: HTMLVideoElement) => el.srcObject !== null))
    .toBe(true);
});

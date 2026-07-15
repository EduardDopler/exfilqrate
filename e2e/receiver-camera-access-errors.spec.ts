import { expect, test } from "@playwright/test";

// US-030: Grant camera access with recovery guidance.
test.describe("Receiver camera access — errors", () => {
  test("shows ERR_CAMERA_ACCESS_DENIED with recovery instructions when denied", async ({
    page,
  }) => {
    // Headless Chromium auto-denies getUserMedia with a real NotAllowedError
    // when no permission decision has been made, but headed Chromium instead
    // shows a real (never-answered) permission prompt and hangs forever —
    // so stub the rejection explicitly to stay deterministic in both modes.
    await page.addInitScript(() => {
      Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
        value: () =>
          Promise.reject(new DOMException("denied", "NotAllowedError")),
      });
    });

    await page.goto("/");
    await page.getByRole("button", { name: "Receiver" }).click();

    const status = page.locator(".receiver-screen__status");
    await expect(status).toHaveAttribute(
      "data-result",
      "ERR_CAMERA_ACCESS_DENIED",
    );
    await expect(status).toContainText("ERR_CAMERA_ACCESS_DENIED");
    await expect(status).toContainText("camera permission");

    await expect(page.locator(".receiver-screen__video")).toBeHidden();
    await expect(page.getByRole("button", { name: /upload/i })).toHaveCount(0);
  });

  test("shows ERR_CAMERA_NOT_FOUND with guidance and no upload fallback", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
        value: () =>
          Promise.reject(new DOMException("no camera", "NotFoundError")),
      });
    });

    await page.goto("/");
    await page.getByRole("button", { name: "Receiver" }).click();

    const status = page.locator(".receiver-screen__status");
    await expect(status).toHaveAttribute("data-result", "ERR_CAMERA_NOT_FOUND");
    await expect(status).toContainText("ERR_CAMERA_NOT_FOUND");
    await expect(status).toContainText("Connect a camera");

    await expect(page.locator(".receiver-screen__video")).toBeHidden();
    await expect(page.getByRole("button", { name: /upload/i })).toHaveCount(0);
  });
});

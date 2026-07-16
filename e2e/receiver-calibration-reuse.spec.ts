import { expect, test } from "@playwright/test";

// US-048: Reuse the last calibration result with expiry.
test.describe("Reuse the last calibration result", () => {
  test("offers to run calibration when no result is stored", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Receiver" }).click();

    const stored = page.locator(".calibration-panel__stored-result");
    await expect(stored).not.toHaveAttribute("data-result", /.+/);
    await expect(stored).toContainText("Calibration is optional");
    await expect(stored).toContainText("run a sweep above");
  });

  test("shows the stored recommendation, its timestamp, and protocol version when valid", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      localStorage.setItem(
        "exfilqrate_calibration_v1",
        JSON.stringify({
          v: 1,
          timestamp: 1_720_000_000_000,
          format: "QR",
          frameRate: 5,
          eccLevel: "Q",
          symbolDensity: 25,
          measuredDecodeRate: 0.97,
          estimatedThroughputBps: 1500,
          recommendedPreset: "Balanced",
        }),
      );
    });
    await page.goto("/");
    await page.getByRole("button", { name: "Receiver" }).click();

    const stored = page.locator(".calibration-panel__stored-result");
    await expect(stored).not.toHaveAttribute("data-result", /.+/);
    await expect(stored).toContainText("Balanced preset");
    await expect(stored).toContainText("protocol v1");
    await expect(stored).toContainText("97% success");
  });

  test("treats a stored result as expired when the protocol version differs", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      localStorage.setItem(
        "exfilqrate_calibration_v1",
        JSON.stringify({
          v: 999,
          timestamp: 1_720_000_000_000,
          format: "QR",
          frameRate: 5,
          eccLevel: "Q",
          symbolDensity: 25,
          measuredDecodeRate: 0.97,
          estimatedThroughputBps: 1500,
          recommendedPreset: "Balanced",
        }),
      );
    });
    await page.goto("/");
    await page.getByRole("button", { name: "Receiver" }).click();

    const stored = page.locator(".calibration-panel__stored-result");
    await expect(stored).toHaveAttribute(
      "data-result",
      "ERR_CALIBRATION_EXPIRED",
    );
    await expect(stored).toContainText("Run calibration again");
  });
});

import { expect, test } from "@playwright/test";

// US-051: Block receiving on protocol mismatch with guidance.
//
// Feeding a real, camera-captured QR code containing an actual
// version-mismatched header is exercised by recorded video fixtures
// (EPIC-10, US-054), not here — Chromium's fake-camera device has no way
// to project our own rendered frames as its video source (same limitation
// noted throughout the receiver e2e specs, e.g. US-031/US-042). This spec
// covers the DOM/UI scaffolding: the protocol-compatibility alert stays
// hidden absent an observed mismatch. Full logic coverage of the mismatch
// detection and messaging lives in `compatibility.test.ts` (Vitest), which
// is the actual test of record for this ticket's Gherkin.
test.use({
  permissions: ["camera"],
  launchOptions: {
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
    ],
  },
});

test("keeps the protocol-compatibility alert hidden absent an observed mismatch", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Receiver" }).click();

  const status = page.locator(".receiver-screen__status");
  await expect(status).toHaveAttribute("data-result", "ok");

  const compatibilityAlert = page.getByRole("alert", {
    name: "Protocol compatibility",
  });
  await expect(compatibilityAlert).toBeHidden();
});

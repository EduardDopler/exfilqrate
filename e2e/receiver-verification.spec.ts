import { expect, test } from "@playwright/test";

// US-042: Verify the reconstructed payload hash.
// US-043: Show a Verified indicator with hash details.
//
// As with the other receiver tickets, a real end-to-end camera-captured
// round trip (reconstruction through to a verified/mismatched hash) is
// exercised by recorded video fixtures (EPIC-10, US-054), not here. This
// spec covers the DOM/UI scaffolding: the verification region — and its
// reveal-and-copy hash details — stay hidden until a transfer actually
// completes; there is nothing to verify while still collecting.
test.use({
  permissions: ["camera"],
  launchOptions: {
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
    ],
  },
});

test("keeps the verification region and hash details hidden until a transfer completes", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Receiver" }).click();

  const status = page.locator(".receiver-screen__status");
  await expect(status).toHaveAttribute("data-result", "ok");

  const verificationRegion = page.getByRole("region", {
    name: "Payload verification",
  });
  await expect(verificationRegion).toBeHidden();

  const details = page.locator(".verification__details");
  await expect(details).toBeHidden();
});

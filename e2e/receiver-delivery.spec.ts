import { expect, test } from "@playwright/test";

// US-038: Deliver verified text.
// US-040: Deliver a verified file.
// US-039: Deliver a verified image.
//
// As with the other receiver tickets, a real end-to-end camera-captured
// round trip (reconstruction through to a verified transfer) is exercised
// by recorded video fixtures (EPIC-10, US-054), not here. This spec covers
// the DOM/UI scaffolding: the delivery region stays hidden until a transfer
// actually completes and passes verification; there is nothing to deliver
// while still collecting.
test.use({
  permissions: ["camera"],
  launchOptions: {
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
    ],
  },
});

test("keeps the delivery region hidden until a transfer is verified", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Receiver" }).click();

  const status = page.locator(".receiver-screen__status");
  await expect(status).toHaveAttribute("data-result", "ok");

  const deliveryRegion = page.getByRole("region", { name: "Delivery" });
  await expect(deliveryRegion).toBeHidden();
});

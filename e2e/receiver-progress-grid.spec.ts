import { expect, test } from "@playwright/test";

// US-036: Show the binary progress grid.
//
// As with US-031/US-032/US-033, feeding a real camera-captured barcode
// stream is exercised by recorded video fixtures (EPIC-10, US-054), not
// here. This spec covers the DOM/UI scaffolding: the grid is hidden while
// no transfer has been detected yet (there is nothing to show a payload
// type for).
test.use({
  permissions: ["camera"],
  launchOptions: {
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
    ],
  },
});

test("keeps the binary progress grid hidden until a file transfer is detected", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Receiver" }).click();

  const status = page.locator(".receiver-screen__status");
  await expect(status).toHaveAttribute("data-result", "ok");

  const grid = page.getByRole("img", { name: /Binary progress grid/ });
  await expect(grid).toBeHidden();
});

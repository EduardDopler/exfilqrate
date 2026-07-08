import { expect, test } from "@playwright/test";

// US-035: Preview partial text before verification.
//
// As with the other receiver tickets, exercising a real, changing partial
// preview needs a genuine camera-captured barcode stream, covered by
// recorded video fixtures (EPIC-10, US-054), not here. This spec covers
// the DOM/UI scaffolding: the preview region stays hidden until a text
// transfer is detected.
test.use({
  permissions: ["camera"],
  launchOptions: {
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
    ],
  },
});

test("keeps the partial text preview hidden until a text transfer is detected", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Receiver" }).click();

  const status = page.locator(".receiver-screen__status");
  await expect(status).toHaveAttribute("data-result", "ok");

  const preview = page.getByRole("region", { name: "Partial text preview" });
  await expect(preview).toBeHidden();
});

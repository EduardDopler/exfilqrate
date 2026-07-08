import { expect, test } from "@playwright/test";

// US-037: Resolve a competing-transfer conflict.
//
// As with the other receiver tickets, feeding real competing camera-
// captured barcode streams is exercised by recorded video fixtures
// (EPIC-10, US-054), not here. This spec covers the DOM/UI scaffolding: the
// conflict prompt stays hidden until a genuine, sustained competing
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

test("keeps the competing-transfer prompt hidden absent a sustained conflict", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Receiver" }).click();

  const status = page.locator(".receiver-screen__status");
  await expect(status).toHaveAttribute("data-result", "ok");

  const conflictPrompt = page.getByRole("alertdialog", {
    name: "Competing transfer",
  });
  await expect(conflictPrompt).toBeHidden();
});

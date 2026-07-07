import { expect, test } from "@playwright/test";

// US-007: Offline-capable PWA caching.
test.describe("Offline PWA", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => navigator.serviceWorker.ready);
    // A same-origin reload while still online lets the service worker take
    // control of this page and finish populating its runtime cache.
    await page.reload();
    await page.evaluate(() => navigator.serviceWorker.ready);
  });

  test("keeps both Sender and Receiver mode functional after going offline", async ({
    page,
    context,
  }) => {
    await context.setOffline(true);
    await page.reload();

    const sender = page.getByRole("button", { name: "Sender" });
    const receiver = page.getByRole("button", { name: "Receiver" });
    await expect(sender).toBeVisible();
    await expect(receiver).toBeVisible();

    await sender.click();
    await expect(sender).toHaveAttribute("aria-pressed", "true");
  });

  test("does not let a stale cached response hide fresh content while online", async ({
    page,
  }) => {
    // Poison the runtime cache for the document URL to simulate a stale,
    // version-mismatched entry left over from an earlier visit.
    await page.evaluate(async () => {
      const cacheNames = await caches.keys();
      for (const name of cacheNames) {
        const cache = await caches.open(name);
        const match = await cache.match(location.href);
        if (match) {
          await cache.put(
            location.href,
            new Response("<html><body>STALE CACHED VERSION</body></html>", {
              headers: { "content-type": "text/html" },
            }),
          );
        }
      }
    });

    await page.reload();

    await expect(page.locator("body")).not.toContainText(
      "STALE CACHED VERSION",
    );
    await expect(
      page.getByRole("heading", { name: "exfilqrate" }),
    ).toBeVisible();
  });
});

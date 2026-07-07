import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

const dirname = path.dirname(fileURLToPath(import.meta.url));
const swPath = path.join(dirname, "../src/app/public/sw.js");
const originalSwSource = readFileSync(swPath, "utf-8");

// US-010: Offer a non-blocking PWA update.
//
// Playwright's route interception does not reach a service worker's own
// update-check fetch (a separate browser-internal request, not one made by
// the page), so this test triggers a real update by briefly rewriting the
// on-disk sw.js — Vite's dev server serves public/ files straight from
// disk, and `registration.update()` always bypasses HTTP caching. The
// marker comment changes only the file's bytes, never its behavior, and
// the original content is restored after the test.
test.describe("Non-blocking PWA update", () => {
  test.afterEach(() => {
    writeFileSync(swPath, originalSwSource);
  });

  test("offers an update without an automatic reload, then applies it on request", async ({
    page,
  }) => {
    await page.goto("/");
    await page.evaluate(() => navigator.serviceWorker.ready);
    // A same-origin reload while still online lets the service worker take
    // control of this page and finish populating its runtime cache.
    await page.reload();
    await page.evaluate(() => navigator.serviceWorker.ready);

    const updateAction = page.getByRole("button", {
      name: "Update available — reload",
    });
    await expect(updateAction).toBeHidden();

    writeFileSync(swPath, `${originalSwSource}\n// e2e update marker\n`);
    await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.getRegistration();
      await registration?.update();
    });

    // The update is offered, but nothing reloads on its own.
    await expect(updateAction).toBeVisible({ timeout: 10_000 });
    await expect(
      page.getByRole("heading", { name: "exfilqrate" }),
    ).toBeVisible();

    await updateAction.click();

    // Applying the update reloads the page once the new worker takes over.
    await page.waitForURL("/");
    await expect(
      page.getByRole("heading", { name: "exfilqrate" }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Sender" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });
});

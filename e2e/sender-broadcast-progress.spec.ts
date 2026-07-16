import { expect, test } from "@playwright/test";

// US-061: Visual sender broadcast progress.
test.describe("Visual sender broadcast progress", () => {
  test("fills the systematic gauge, then shows a looping repair lap indicator", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Sender" }).click();
    // Reliable's small chunk size means a few hundred bytes spans several
    // source symbols, so the systematic pass visibly progresses in steps
    // rather than completing on the very first frame.
    await page.getByRole("button", { name: "Reliable" }).click();
    await page.getByLabel("Text to send").fill("x".repeat(500));

    const gauge = page.locator(".broadcast-progress__systematic");
    const label = page.getByRole("group", {
      name: "Sender broadcast progress (not the receiver's progress)",
    });

    await expect(label).toBeHidden();
    await page.getByRole("button", { name: "Start Transfer" }).click();
    await expect(label).toBeVisible();

    // The gauge fills in proportion to source symbols shown — value climbs
    // above 0 and eventually reaches its max (1) as the systematic pass
    // completes.
    await expect
      .poll(async () => Number(await gauge.getAttribute("value")), {
        timeout: 10000,
      })
      .toBeGreaterThan(0);
    await expect
      .poll(async () => Number(await gauge.getAttribute("value")), {
        timeout: 10000,
      })
      .toBe(1);

    // Once the systematic pass completes, the repair phase shows ongoing,
    // looping activity with a lap indicator rather than appearing stuck.
    const lapLabel = page.locator(".broadcast-progress__lap");
    await expect(lapLabel).toBeVisible({ timeout: 10000 });
    await expect(lapLabel).toContainText("Repair lap");

    // It is clearly labelled as sender-side, not receiver progress.
    await expect(label).toHaveAttribute(
      "aria-label",
      "Sender broadcast progress (not the receiver's progress)",
    );
  });

  test("resets to an empty systematic pass on stop and restart", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Sender" }).click();
    await page.getByLabel("Text to send").fill("hello broadcast");
    await page.getByRole("button", { name: "Start Transfer" }).click();

    const gauge = page.locator(".broadcast-progress__systematic");
    await expect
      .poll(async () => Number(await gauge.getAttribute("value")), {
        timeout: 8000,
      })
      .toBeGreaterThan(0);

    await page.getByRole("button", { name: "Stop Transfer" }).click();
    await page.getByRole("button", { name: "Start Transfer" }).click();

    // A fresh transfer starts its gauge back at an empty systematic pass,
    // not wherever the previous transfer left off.
    await expect(gauge).toHaveAttribute("value", "0");
  });
});

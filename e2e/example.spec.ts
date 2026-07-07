import { expect, test } from "@playwright/test";

// US-005: prove the Playwright toolchain runs a passing example test.
test("home page renders the app name", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#app h1")).toHaveText("exfilqrate");
});

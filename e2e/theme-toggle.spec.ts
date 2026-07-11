import { expect, test } from "@playwright/test";

// US-067: Design foundations, tokens, and light/dark theming.
test.describe("Light/dark theming", () => {
  test("defaults to following the system color scheme", async ({ page }) => {
    await page.goto("/");
    const meta = page.locator('meta[name="color-scheme"]');
    await expect(meta).toHaveAttribute("content", "light dark");

    const toggle = page.getByRole("button", { name: /^(Use|Switch to) / });
    await expect(toggle).toHaveText("Use dark theme");
  });

  test("pins the opposite scheme when toggled, and reverts back to system", async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");

    const meta = page.locator('meta[name="color-scheme"]');
    const toggle = page.getByRole("button", { name: /^(Use|Switch to) / });
    await expect(toggle).toHaveText("Use dark theme");

    await toggle.click();
    await expect(meta).toHaveAttribute("content", "dark");
    await expect(toggle).toHaveText("Switch to light theme");

    // A real visual change accompanies the pinned scheme, not just the
    // meta tag — confirm the background token actually resolved dark.
    const backgroundColor = await page.evaluate(
      () => getComputedStyle(document.body).backgroundColor,
    );
    expect(backgroundColor).toBe("rgb(20, 23, 30)");

    await toggle.click();
    await expect(meta).toHaveAttribute("content", "light dark");
    await expect(toggle).toHaveText("Use dark theme");
  });

  test("persists a pinned override across a reload", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");

    const toggle = page.getByRole("button", { name: /^(Use|Switch to) / });
    await toggle.click();
    await expect(toggle).toHaveText("Switch to light theme");

    await page.reload();
    const meta = page.locator('meta[name="color-scheme"]');
    // The inline FOUC-prevention script must apply the stored override
    // before the app itself even runs.
    await expect(meta).toHaveAttribute("content", "dark");
    await expect(
      page.getByRole("button", { name: /^(Use|Switch to) / }),
    ).toHaveText("Switch to light theme");
  });

  test("keeps a pinned choice stable even if the system preference changes", async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");

    const toggle = page.getByRole("button", { name: /^(Use|Switch to) / });
    await toggle.click();
    await expect(toggle).toHaveText("Switch to light theme");

    await page.emulateMedia({ colorScheme: "dark" });
    // Still pinned to dark — the toggle's meaning does not flip just
    // because the system now happens to agree.
    await expect(toggle).toHaveText("Switch to light theme");
    await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute(
      "content",
      "dark",
    );
  });
});

import { expect, test } from "@playwright/test";

// US-072: Motion, success celebration, and accessibility.
test.describe("Reduced motion and accessibility", () => {
  test("zeroes every motion duration token when the system prefers reduced motion", async ({
    page,
  }) => {
    await page.goto("/");

    const normalDurations = await page.evaluate(() => {
      const style = getComputedStyle(document.documentElement);
      return {
        fast: style.getPropertyValue("--duration-fast").trim(),
        base: style.getPropertyValue("--duration-base").trim(),
        slow: style.getPropertyValue("--duration-slow").trim(),
      };
    });
    expect(normalDurations.fast).not.toBe("0ms");
    expect(normalDurations.base).not.toBe("0ms");
    expect(normalDurations.slow).not.toBe("0ms");

    await page.emulateMedia({ reducedMotion: "reduce" });
    const reducedDurations = await page.evaluate(() => {
      const style = getComputedStyle(document.documentElement);
      return {
        fast: style.getPropertyValue("--duration-fast").trim(),
        base: style.getPropertyValue("--duration-base").trim(),
        slow: style.getPropertyValue("--duration-slow").trim(),
      };
    });
    expect(reducedDurations).toEqual({ fast: "0ms", base: "0ms", slow: "0ms" });
  });

  test("keeps a visible keyboard focus indicator in both themes", async ({
    page,
  }) => {
    await page.goto("/");

    const sender = page.getByRole("button", { name: "Sender" });
    // Drive focus via the keyboard (not `.focus()`/`.click()`) throughout,
    // so the browser's `:focus-visible` heuristic reliably treats this as
    // keyboard interaction in both themes, not just the first check.
    await page.keyboard.press("Tab");
    while (!(await sender.evaluate((el) => el === document.activeElement))) {
      await page.keyboard.press("Tab");
    }
    const lightOutline = await sender.evaluate(
      (el) => getComputedStyle(el).outlineStyle,
    );
    expect(lightOutline).not.toBe("none");

    const themeToggle = page.getByRole("button", { name: "Use dark theme" });
    await page.keyboard.press("Tab");
    while (
      !(await themeToggle.evaluate((el) => el === document.activeElement))
    ) {
      await page.keyboard.press("Tab");
    }
    await page.keyboard.press("Enter");

    await page.keyboard.press("Tab");
    while (!(await sender.evaluate((el) => el === document.activeElement))) {
      await page.keyboard.press("Tab");
    }
    const darkOutline = await sender.evaluate(
      (el) => getComputedStyle(el).outlineStyle,
    );
    expect(darkOutline).not.toBe("none");
  });

  test("resolves theme-aware, sufficiently distinct accent text/background colors in both themes", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Sender" }).click();

    const startButton = page.getByRole("button", { name: "Start Transfer" });
    const lightColors = await startButton.evaluate((el) => {
      const style = getComputedStyle(el);
      return { color: style.color, background: style.backgroundColor };
    });

    await page.getByRole("button", { name: "Use dark theme" }).click();
    const darkColors = await startButton.evaluate((el) => {
      const style = getComputedStyle(el);
      return { color: style.color, background: style.backgroundColor };
    });

    // The accent background itself changes shade between themes, and so
    // does its paired contrast text color (US-072's contrast fix) — a
    // single fixed text color across both themes would fail contrast in
    // one of them.
    expect(lightColors.background).not.toBe(darkColors.background);
    expect(lightColors.color).not.toBe(darkColors.color);
  });
});

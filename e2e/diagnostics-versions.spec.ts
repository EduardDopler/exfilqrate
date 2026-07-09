import { expect, test } from "@playwright/test";

// US-050: Show app and protocol versions in Diagnostics.
test.describe("Diagnostics area", () => {
  test("shows the semantic app version and the integer protocol version separately", async ({
    page,
  }) => {
    await page.goto("/");

    const diagnostics = page.locator("details.diagnostics-panel");
    await diagnostics.locator("summary").click();

    const appVersionTerm = diagnostics.getByText("App version", {
      exact: true,
    });
    const protocolVersionTerm = diagnostics.getByText("Protocol version", {
      exact: true,
    });
    await expect(appVersionTerm).toBeVisible();
    await expect(protocolVersionTerm).toBeVisible();

    // Both dt/dd pairs are distinct DOM nodes — never one concatenated string.
    const appVersionValue = appVersionTerm.locator("+ dd");
    const protocolVersionValue = protocolVersionTerm.locator("+ dd");
    await expect(appVersionValue).toHaveText(/^\d+\.\d+\.\d+/);
    await expect(protocolVersionValue).toHaveText(/^\d+$/);
  });

  test("is visible before choosing a Sender/Receiver mode", async ({
    page,
  }) => {
    await page.goto("/");

    await expect(page.locator("details.diagnostics-panel")).toBeVisible();
    await expect(page.locator("details.diagnostics-panel summary")).toHaveText(
      "About / Diagnostics",
    );
  });
});

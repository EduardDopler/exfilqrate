// @see US-067
import { describe, expect, it } from "vitest";
import { computeEffectiveScheme, toggleOverride } from "./index";

describe("computeEffectiveScheme", () => {
  it("follows the system preference when nothing is pinned", () => {
    expect(computeEffectiveScheme(null, true)).toBe("dark");
    expect(computeEffectiveScheme(null, false)).toBe("light");
  });

  it("returns the pinned override regardless of the system preference", () => {
    expect(computeEffectiveScheme("light", true)).toBe("light");
    expect(computeEffectiveScheme("dark", false)).toBe("dark");
  });
});

describe("toggleOverride", () => {
  it("pins the opposite of the current system preference when nothing is pinned", () => {
    expect(toggleOverride(null, true)).toBe("light");
    expect(toggleOverride(null, false)).toBe("dark");
  });

  it("clears a pinned override back to following the system, regardless of the system preference", () => {
    expect(toggleOverride("light", true)).toBeNull();
    expect(toggleOverride("light", false)).toBeNull();
    expect(toggleOverride("dark", true)).toBeNull();
    expect(toggleOverride("dark", false)).toBeNull();
  });

  it("keeps a pinned choice stable if the system preference changes afterwards", () => {
    // Scenario from modern-web-guidance: system is light, user pins dark
    // (the opposite), then the system switches to dark too — the pinned
    // choice must stay dark, not flip back to "following system."
    const pinned = toggleOverride(null, false);
    expect(pinned).toBe("dark");
    expect(computeEffectiveScheme(pinned, true)).toBe("dark");
  });
});

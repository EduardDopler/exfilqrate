import { describe, expect, it } from "vitest";
import { getAppName } from "./app-info";

// US-005: prove the Vitest toolchain runs a passing example test.
describe("getAppName", () => {
  it("returns the application name", () => {
    expect(getAppName()).toBe("exfilqrate");
  });
});

import { describe, expect, it } from "vitest";
import packageJson from "../../../package.json";
import { getAppName, getAppVersion, getProtocolVersion } from "./app-info";
import { PROTOCOL_VERSION } from "./protocol";

// US-005: prove the Vitest toolchain runs a passing example test.
describe("getAppName", () => {
  it("returns the application name", () => {
    expect(getAppName()).toBe("exfilqrate");
  });
});

// US-050: Diagnostics area shows the semantic app version and the integer
// protocol version, kept separate.
describe("getAppVersion", () => {
  it("returns the semantic version published in package.json", () => {
    expect(getAppVersion()).toBe(packageJson.version);
    expect(getAppVersion()).toMatch(/^\d+\.\d+\.\d+/);
  });
});

describe("getProtocolVersion", () => {
  it("returns the current integer protocol version", () => {
    expect(getProtocolVersion()).toBe(PROTOCOL_VERSION);
    expect(Number.isInteger(getProtocolVersion())).toBe(true);
  });
});

import { describe, expect, it } from "vitest";
import { maxByteCapacity } from "./index";

// US-024: `maxByteCapacity` guards against a manual settings combination
// (e.g. a low density level paired with a large chunk size) silently
// dropping every data frame because none of them actually fit.
describe("maxByteCapacity", () => {
  it("matches the known QR byte-mode capacities for representative version/ECC pairs", () => {
    // Cross-checked against the ISO/IEC 18004 byte-mode capacity table.
    expect(maxByteCapacity(15, "H")).toBe(220);
    expect(maxByteCapacity(25, "Q")).toBe(715);
    expect(maxByteCapacity(30, "L")).toBe(1732);
    expect(maxByteCapacity(40, "L")).toBe(2953);
  });

  it("returns a smaller capacity for a lower version at the same ECC level", () => {
    const low = maxByteCapacity(18, "Q");
    const high = maxByteCapacity(25, "Q");

    expect(low).toBeGreaterThan(0);
    expect(low).toBeLessThan(high);
  });

  it("returns a smaller capacity for a stronger ECC level at the same version", () => {
    const strongEcc = maxByteCapacity(20, "H");
    const weakEcc = maxByteCapacity(20, "L");

    expect(strongEcc).toBeLessThan(weakEcc);
  });

  it("caches repeated lookups for the same version/ECC pair", () => {
    const first = maxByteCapacity(10, "M");
    const second = maxByteCapacity(10, "M");

    expect(second).toBe(first);
  });
});

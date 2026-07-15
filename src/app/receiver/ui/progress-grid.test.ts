// Unit tests for the pure, DOM-free parts of the binary progress grid
// (US-036 reevaluation): the glyph/class mapping and the fact that the
// grid's cell count tracks the transfer's source symbol count `k` rather
// than a fixed size. DOM rendering itself stays covered by
// `e2e/receiver-progress-grid.spec.ts` per AGENTS.md's
// Vitest-logic/Playwright-DOM split.

import { describe, expect, it } from "vitest";
import type { SymbolOrigin } from "../../core/codec/erasure";
import { computeGridCells } from "./progress-grid";

describe("computeGridCells", () => {
  it("maps each origin to its distinct glyph, visible without color", () => {
    const origins: SymbolOrigin[] = ["missing", "direct", "reconstructed"];

    const cells = computeGridCells(origins);

    expect(cells.map((cell) => cell.char)).toEqual(["○", "◆", "●"]);
  });

  it("assigns the matching CSS class alongside each glyph", () => {
    const origins: SymbolOrigin[] = ["missing", "direct", "reconstructed"];

    const cells = computeGridCells(origins);

    expect(cells.map((cell) => cell.className)).toEqual([
      "progress-grid__cell progress-grid__cell--missing",
      "progress-grid__cell progress-grid__cell--direct",
      "progress-grid__cell progress-grid__cell--reconstructed",
    ]);
  });

  it("produces one cell per origin entry, not a fixed count", () => {
    const small = computeGridCells(Array<SymbolOrigin>(3).fill("missing"));
    const large = computeGridCells(Array<SymbolOrigin>(200).fill("missing"));

    expect(small).toHaveLength(3);
    expect(large).toHaveLength(200);
  });

  it("returns no cells for an empty origins list", () => {
    expect(computeGridCells([])).toEqual([]);
  });
});

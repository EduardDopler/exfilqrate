// Binary progress grid presentation (see arc42 05_building_block_view.adoc
// — UI Rendering Core grid mapping; PRD _Progress Visualization_). Renders
// one colored cell per source symbol: grey for missing, blue for a directly
// received source symbol, green for one reconstructed from repair symbols
// (US-018's `SymbolOrigin`). Shown only for file transfers — a preview
// image only appears after verification (US-039), so the grid is the only
// in-progress visualization for binary payloads; text payloads use the
// partial text preview (US-035) instead. Logic lives in `../collection.ts`;
// this module is presentation only. @see US-036

import type { SymbolOrigin } from "../../core/codec/erasure";
import type { TransferCollection } from "../collection";

const ORIGIN_CLASS: Record<SymbolOrigin, string> = {
  missing: "progress-grid__cell--missing",
  direct: "progress-grid__cell--direct",
  reconstructed: "progress-grid__cell--reconstructed",
};

// Distinct glyphs so each symbol's state is visible without relying on
// color coding (US-036 reevaluation): missing is a hollow circle, direct
// is a half-filled circle, reconstructed is a filled circle.
const ORIGIN_CHAR: Record<SymbolOrigin, string> = {
  missing: "\u25CB", // ○
  direct: "\u25D0", // ◐
  reconstructed: "\u25CF", // ●
};

/** A single grid cell's presentation, derived from one `SymbolOrigin`. */
export interface GridCell {
  readonly char: string;
  readonly className: string;
}

/**
 * Maps each origin to its cell glyph and CSS class. Pure and DOM-free so it
 * can be unit-tested (AGENTS.md's Vitest-logic/Playwright-DOM split); one
 * cell is produced per `origins` entry, so the grid's size tracks the
 * transfer's source symbol count `k`, not a fixed constant. @see US-036
 */
export function computeGridCells(
  origins: readonly SymbolOrigin[],
): GridCell[] {
  return origins.map((origin) => ({
    char: ORIGIN_CHAR[origin],
    className: `progress-grid__cell ${ORIGIN_CLASS[origin]}`,
  }));
}

/**
 * Renders the binary progress grid into `container`, replacing any prior
 * content. Only shown for file payloads; hidden entirely for text (US-035
 * covers text's own in-progress preview). Re-renders on every collection
 * update, including the per-frame notifications added by US-033. @see
 * US-036
 */
export function renderProgressGrid(
  container: HTMLElement,
  collection: TransferCollection,
): void {
  container.replaceChildren();
  container.setAttribute("role", "img");
  container.setAttribute(
    "aria-label",
    "Binary progress grid: grey means missing, blue means directly received, green means reconstructed",
  );
  container.className = "progress-grid";

  const render = (): void => {
    const state = collection.getState();
    const isFile = state.status !== "waiting" && state.header.pt === "file";

    container.hidden = !isFile;
    if (!isFile) {
      container.replaceChildren();
      return;
    }

    const { origins } = collection.getProgress();
    container.replaceChildren(
      ...computeGridCells(origins).map(({ char, className }) => {
        const cell = document.createElement("span");
        cell.className = className;
        cell.textContent = char;
        return cell;
      }),
    );
  };

  render();
  collection.subscribe(render);
}

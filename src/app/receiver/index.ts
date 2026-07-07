// Receiver flow orchestration (see arc42 05_building_block_view.adoc — Receiver
// Experience). Owns camera capture, the scan/decode loop, progress reporting,
// and payload delivery. Composes the mode-agnostic building blocks in
// `../core/`. Implemented across EPIC-06 (US-030 onward).
export { renderReceiverScreen } from "./ui/screen";

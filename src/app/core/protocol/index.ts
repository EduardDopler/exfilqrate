// Optical Protocol & Frame Format (see arc42 05_building_block_view.adoc).
// Mode-agnostic building block shared by sender and receiver: header/data frame
// schemas, per-frame checksums, header interleaving, and the single integer
// protocol version. Implemented across EPIC-03 (US-011 onward).
export * from "./header-frame";
export * from "./data-frame";
export * from "./crc32";
export * from "./serialize";
export * from "./checksum";
export * from "./interleave";
export * from "./version";

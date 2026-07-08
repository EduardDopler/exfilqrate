// Binary frame serialization (see SI-1 "the final wire format should favor
// compact binary framing ... The field set is normative, the serialization is
// provisional"). @see US-013 — this fixed byte layout exists only so the
// per-frame checksum has concrete bytes to hash; the exact layout may still
// change once QR byte-mode capacity is exercised for real (EPIC-05/06).
//
// US-024 tightened this layout after measuring it against the presets'
// actual QR byte-mode capacity (US-003): every preset's `chunkSize` leaves
// only a 16-byte margin over its data-frame payload for the rest of the
// frame, once a single source-symbol index is included. To fit that margin:
// - The frame type and protocol version share one byte (`t` in the top bit,
//   `v` in the low 7 bits) rather than a byte each. This provisionally caps
//   the wire `v` at 0-127; the schema itself is unbounded, but a version
//   this small is expected for the foreseeable future.
// - A source-symbol index (`ix` entries) is a uint16, not a uint32: the
//   header's own `sym` (total source symbols) field is documented as
//   `[1, 65535]`, so no index can exceed that range either.
// - The encoded symbol bytes (`d`) carry no length prefix: `d` is always the
//   frame's last field and is always exactly the active header's `symSz`
//   bytes long (the erasure codec never compresses), so a receiver already
//   knows how many trailing bytes to read without an extra field.
import type { HeaderFrame } from "./header-frame";
import type { DataFrame } from "./data-frame";

const ECC_CODES = { L: 0, M: 1, Q: 2, H: 3 } as const;

class ByteWriter {
  private readonly bytes: number[] = [];

  writeUint8(value: number): void {
    this.bytes.push(value & 0xff);
  }

  writeUint16(value: number): void {
    this.bytes.push((value >>> 8) & 0xff, value & 0xff);
  }

  writeUint32(value: number): void {
    this.bytes.push(
      (value >>> 24) & 0xff,
      (value >>> 16) & 0xff,
      (value >>> 8) & 0xff,
      value & 0xff,
    );
  }

  writeBytes(bytes: Uint8Array): void {
    for (const byte of bytes) {
      this.bytes.push(byte);
    }
  }

  /** Writes a UTF-8 string prefixed with its byte length (uint16). */
  writeString(value: string | undefined): void {
    const bytes = new TextEncoder().encode(value ?? "");
    this.writeUint16(bytes.length);
    this.writeBytes(bytes);
  }

  toUint8Array(): Uint8Array {
    return new Uint8Array(this.bytes);
  }
}

/** Packs the frame type ("H"/"D") and protocol version into one byte: the
 * type in the top bit, the version (0-127) in the low 7 bits. */
function writeTypeAndVersion(
  writer: ByteWriter,
  type: "H" | "D",
  version: number,
): void {
  writer.writeUint8(((type === "H" ? 1 : 0) << 7) | (version & 0x7f));
}

/** Encodes a header frame to bytes, with the checksum field always encoded as
 * zero (the checksum is computed over the frame with `c` zeroed). @see US-013 */
export function serializeHeaderFrame(frame: HeaderFrame): Uint8Array {
  const writer = new ByteWriter();
  writeTypeAndVersion(writer, "H", frame.v);
  writer.writeUint32(frame.id);
  writer.writeUint8(frame.pt === "file" ? 1 : 0);
  writer.writeUint32(frame.sz);
  writer.writeString(frame.n);
  writer.writeString(frame.m);
  writer.writeUint16(frame.sym);
  writer.writeUint16(frame.symSz);
  writer.writeString(frame.h);
  writer.writeUint8(frame.fps);
  writer.writeUint8(ECC_CODES[frame.ecc]);
  writer.writeUint32(0); // checksum, always zeroed for hashing
  return writer.toUint8Array();
}

let cachedMinimumHeaderFrameSize: number | undefined;

/**
 * The smallest a serialized header frame can ever be: a text payload (no
 * file name/MIME metadata to add length) with the shortest possible other
 * fields. No QR density/ECC combination that cannot hold at least this many
 * bytes can ever carry a header frame at all, regardless of the payload —
 * used to reject an unusably low density/ECC choice up front rather than
 * silently streaming nothing. @see US-023
 */
export function minimumHeaderFrameSize(): number {
  if (cachedMinimumHeaderFrameSize === undefined) {
    cachedMinimumHeaderFrameSize = serializeHeaderFrame({
      t: "H",
      v: 0,
      id: 1,
      pt: "text",
      sz: 0,
      sym: 1,
      symSz: 1,
      h: "0".repeat(64),
      fps: 1,
      ecc: "L",
      c: 0,
    }).length;
  }
  return cachedMinimumHeaderFrameSize;
}

/** Encodes a data frame to bytes, with the checksum field always encoded as
 * zero (the checksum is computed over the frame with `c` zeroed). The index
 * set (`ix`) is written as a uint8 count followed by that many uint16
 * indices — variable-length, since a repair symbol's degree (and so its
 * index count) varies (SI-1's note on degree-dependent overhead). @see
 * US-013, US-024 */
export function serializeDataFrame(frame: DataFrame): Uint8Array {
  const writer = new ByteWriter();
  writeTypeAndVersion(writer, "D", frame.v);
  writer.writeUint32(frame.id);
  writer.writeUint32(frame.seq);
  writer.writeUint8(frame.ix.length);
  for (const index of frame.ix) {
    writer.writeUint16(index);
  }
  writer.writeBytes(frame.d);
  writer.writeUint32(0); // checksum, always zeroed for hashing
  return writer.toUint8Array();
}

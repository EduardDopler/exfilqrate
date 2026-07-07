// Binary frame serialization (see SI-1 "the final wire format should favor
// compact binary framing ... The field set is normative, the serialization is
// provisional"). @see US-013 — this fixed byte layout exists only so the
// per-frame checksum has concrete bytes to hash; the exact layout may still
// change once QR byte-mode capacity is exercised for real (EPIC-05/06).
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

/** Encodes a header frame to bytes, with the checksum field always encoded as
 * zero (the checksum is computed over the frame with `c` zeroed). @see US-013 */
export function serializeHeaderFrame(frame: HeaderFrame): Uint8Array {
  const writer = new ByteWriter();
  writer.writeUint8(0x48); // "H"
  writer.writeUint32(frame.v);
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

/** Encodes a data frame to bytes, with the checksum field always encoded as
 * zero (the checksum is computed over the frame with `c` zeroed). @see US-013 */
export function serializeDataFrame(frame: DataFrame): Uint8Array {
  const writer = new ByteWriter();
  writer.writeUint8(0x44); // "D"
  writer.writeUint32(frame.v);
  writer.writeUint32(frame.id);
  writer.writeUint32(frame.seq);
  writer.writeUint32(frame.s);
  writer.writeUint32(frame.d.length);
  writer.writeBytes(frame.d);
  writer.writeUint32(0); // checksum, always zeroed for hashing
  return writer.toUint8Array();
}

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
//
// US-031 fixed a bug found while building the receiver's decode path: the
// checksum field (`c`) must carry its real value on the wire so a receiver
// can compare it (SI-1: "computed ... with `c` set to 0 (the receiver
// recomputes and compares)") — `computeChecksum` (checksum.ts) is the only
// place that needs the checksum-basis bytes with `c` zeroed; it now zeroes
// `c` on its own copy before calling these functions, instead of these
// functions always hard-coding zero regardless of the real value. Bytes are
// parsed back with `deserializeHeaderFrame`/`deserializeDataFrame`/
// `decodeFrame`, the inverse of the two serialize functions below.
//   knows how many trailing bytes to read without an extra field.
import type { EccLevel, HeaderFrame, PayloadType } from "./header-frame";
import type { DataFrame } from "./data-frame";

const ECC_CODES = { L: 0, M: 1, Q: 2, H: 3 } as const;
const ECC_CODES_REVERSE: Record<number, EccLevel> = {
  0: "L",
  1: "M",
  2: "Q",
  3: "H",
};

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
  writer.writeUint32(frame.c);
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
  writer.writeUint32(frame.c);
  return writer.toUint8Array();
}

class ByteReader {
  private offset = 0;

  constructor(private readonly bytes: Uint8Array) {}

  private require(length: number): void {
    if (this.offset + length > this.bytes.length) {
      throw new RangeError("unexpected end of frame bytes");
    }
  }

  readUint8(): number {
    this.require(1);
    const value = this.bytes[this.offset] as number;
    this.offset += 1;
    return value;
  }

  readUint16(): number {
    return (this.readUint8() << 8) | this.readUint8();
  }

  readUint32(): number {
    return (
      ((this.readUint8() << 24) |
        (this.readUint8() << 16) |
        (this.readUint8() << 8) |
        this.readUint8()) >>>
      0
    );
  }

  readBytes(length: number): Uint8Array {
    this.require(length);
    const slice = this.bytes.slice(this.offset, this.offset + length);
    this.offset += length;
    return slice;
  }

  readString(): string {
    const length = this.readUint16();
    return new TextDecoder().decode(this.readBytes(length));
  }

  /** Returns every byte from the current position to the end. */
  readRemaining(): Uint8Array {
    const slice = this.bytes.slice(this.offset);
    this.offset = this.bytes.length;
    return slice;
  }
}

/** Reads the type bit (bit 7 of the first byte) without fully parsing the
 * frame, so a receiver can dispatch to the right deserializer. Returns
 * `undefined` for an empty buffer. */
function peekFrameType(bytes: Uint8Array): "H" | "D" | undefined {
  const first = bytes[0];
  if (first === undefined) {
    return undefined;
  }
  return (first & 0x80) !== 0 ? "H" : "D";
}

/**
 * Parses a header frame from its wire bytes (the inverse of
 * `serializeHeaderFrame`). Returns `undefined` for anything that cannot be
 * a well-formed header frame (wrong type bit, truncated bytes, or an
 * unrecognized ECC code) rather than throwing — a receiver's camera feed is
 * an untrusted, noisy channel and a malformed decode must simply be
 * ignored, not crash the scan loop. Field *range* validation (e.g. is `sz`
 * within bounds) is `validateHeaderFrame`'s job, not this function's.
 * @see US-031
 */
export function deserializeHeaderFrame(
  bytes: Uint8Array,
): HeaderFrame | undefined {
  if (peekFrameType(bytes) !== "H") {
    return undefined;
  }
  try {
    const reader = new ByteReader(bytes);
    const typeAndVersion = reader.readUint8();
    const v = typeAndVersion & 0x7f;
    const id = reader.readUint32();
    const pt: PayloadType = reader.readUint8() === 1 ? "file" : "text";
    const sz = reader.readUint32();
    const n = reader.readString();
    const m = reader.readString();
    const sym = reader.readUint16();
    const symSz = reader.readUint16();
    const h = reader.readString();
    const fps = reader.readUint8();
    const ecc = ECC_CODES_REVERSE[reader.readUint8()];
    if (ecc === undefined) {
      return undefined;
    }
    const c = reader.readUint32();

    return { t: "H", v, id, pt, sz, n, m, sym, symSz, h, fps, ecc, c };
  } catch {
    return undefined;
  }
}

/**
 * Parses a data frame from its wire bytes (the inverse of
 * `serializeDataFrame`). The encoded symbol `d` carries no length prefix
 * (it is always the frame's last field before the trailing checksum), so
 * this reads the index set from the front and takes everything remaining,
 * minus the final 4 checksum bytes, as `d`. Returns `undefined` for
 * anything that cannot be a well-formed data frame. @see US-031
 */
export function deserializeDataFrame(bytes: Uint8Array): DataFrame | undefined {
  if (peekFrameType(bytes) !== "D") {
    return undefined;
  }
  try {
    const reader = new ByteReader(bytes);
    const typeAndVersion = reader.readUint8();
    const v = typeAndVersion & 0x7f;
    const id = reader.readUint32();
    const seq = reader.readUint32();
    const ixCount = reader.readUint8();
    const ix: number[] = [];
    for (let i = 0; i < ixCount; i++) {
      ix.push(reader.readUint16());
    }

    const remaining = reader.readRemaining();
    if (remaining.length < 4 || ix.length === 0) {
      return undefined;
    }
    const d = remaining.slice(0, remaining.length - 4);
    if (d.length === 0) {
      return undefined;
    }
    const checksumBytes = remaining.slice(remaining.length - 4);
    const c =
      (((checksumBytes[0] as number) << 24) |
        ((checksumBytes[1] as number) << 16) |
        ((checksumBytes[2] as number) << 8) |
        (checksumBytes[3] as number)) >>>
      0;

    return { t: "D", v, id, seq, ix, d, c };
  } catch {
    return undefined;
  }
}

/**
 * Parses either frame type from its wire bytes, dispatching on the type bit,
 * or returns `undefined` when the bytes cannot be decoded as either. The
 * receiver's scan loop does not know in advance whether a decoded barcode is
 * a header or data frame, so this is the entry point it calls. @see US-031
 */
export function decodeFrame(
  bytes: Uint8Array,
): HeaderFrame | DataFrame | undefined {
  const type = peekFrameType(bytes);
  if (type === "H") {
    return deserializeHeaderFrame(bytes);
  }
  if (type === "D") {
    return deserializeDataFrame(bytes);
  }
  return undefined;
}

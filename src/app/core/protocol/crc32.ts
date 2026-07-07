// Standard table-based CRC-32 (IEEE 802.3 / zlib polynomial 0xEDB88320).
// @see US-013 — the per-frame checksum algorithm shared by header and data
// frames (see checksum.ts's sealFrame/verifyFrameChecksum).

let table: Uint32Array | undefined;

function crcTable(): Uint32Array {
  if (table) {
    return table;
  }
  const generated = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? (0xedb88320 ^ (c >>> 1)) >>> 0 : c >>> 1;
    }
    generated[n] = c;
  }
  table = generated;
  return generated;
}

/** Computes the CRC-32 (IEEE 802.3) checksum of `bytes`. */
export function crc32(bytes: Uint8Array): number {
  const t = crcTable();
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    const byte = bytes[i] as number;
    const entry = t[(crc ^ byte) & 0xff] as number;
    crc = (entry ^ (crc >>> 8)) >>> 0;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

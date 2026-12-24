import { inflateRawSync } from "node:zlib";

/**
 * Word (.docx) files are zip archives, and a zip can be a "bomb": a small file that unpacks
 * to gigabytes. This unpacks every part with a hard budget (stopping the moment it's exceeded)
 * before the Word reader touches the file. It also checks real sizes, since the archive's own
 * table of contents can lie.
 */
export const MAX_UNPACKED_BYTES = 20 * 1024 * 1024;
const MAX_ENTRIES = 1000;

export class ZipBombError extends Error {}

function findEndOfDirectory(buf: Buffer) {
  const from = Math.max(0, buf.length - 22 - 0xffff);
  for (let i = buf.length - 22; i >= from; i--) if (buf.readUInt32LE(i) === 0x06054b50) return i;
  return -1;
}

export function assertSafeZip(data: Uint8Array, maxBytes = MAX_UNPACKED_BYTES) {
  const buf = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
  const eocd = findEndOfDirectory(buf);
  if (eocd < 0) throw new ZipBombError("not a zip");
  const count = buf.readUInt16LE(eocd + 10);
  let at = buf.readUInt32LE(eocd + 16);
  // Zip64 or huge archives: a normal resume never needs these
  if (count === 0xffff || at === 0xffffffff || count > MAX_ENTRIES) throw new ZipBombError("too many parts");

  let budget = maxBytes;
  for (let n = 0; n < count; n++) {
    if (at + 46 > buf.length || buf.readUInt32LE(at) !== 0x02014b50) throw new ZipBombError("broken directory");
    const method = buf.readUInt16LE(at + 10);
    const compressed = buf.readUInt32LE(at + 20);
    const nameLen = buf.readUInt16LE(at + 28);
    const extraLen = buf.readUInt16LE(at + 30);
    const commentLen = buf.readUInt16LE(at + 32);
    const local = buf.readUInt32LE(at + 42);
    if (compressed === 0xffffffff || local === 0xffffffff) throw new ZipBombError("zip64 part");
    if (local + 30 > buf.length || buf.readUInt32LE(local) !== 0x04034b50) throw new ZipBombError("broken part");
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const body = buf.subarray(start, start + compressed);

    let size: number;
    if (method === 0) size = body.length; // stored
    else if (method === 8) {
      try {
        size = inflateRawSync(body, { maxOutputLength: Math.max(1, budget) }).length;
      } catch (err) {
        if ((err as { code?: string }).code === "ERR_BUFFER_TOO_LARGE" || err instanceof RangeError) {
          throw new ZipBombError("unpacks too large");
        }
        throw new ZipBombError("broken part");
      }
    } else throw new ZipBombError("unknown packing");

    budget -= size;
    if (budget < 0) throw new ZipBombError("unpacks too large");
    at += 46 + nameLen + extraLen + commentLen;
  }
}

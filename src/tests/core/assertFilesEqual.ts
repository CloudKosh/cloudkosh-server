import { open } from 'node:fs/promises';

const CHUNK_SIZE = 4096; // 4 KB

export class FileComparisonError extends Error {
  constructor(message, details = {}) {
    super(message);
    this.name = 'FileComparisonError';
    Object.assign(this, details);
  }
}

/**
 * Asserts that two binary files have identical byte contents using 4 KB chunks.
 * Throws a detailed FileComparisonError on any mismatch.
 *
 * @param {string} filePathA
 * @param {string} filePathB
 * @returns {Promise<void>}
 */
export async function assertFilesAreEqual(filePathA, filePathB) {
  let handleA;
  let handleB;

  try {
    [handleA, handleB] = await Promise.all([
      open(filePathA, 'r'),
      open(filePathB, 'r'),
    ]);

    const [statA, statB] = await Promise.all([
      handleA.stat(),
      handleB.stat(),
    ]);

    if (statA.size !== statB.size) {
      throw new FileComparisonError(
        `File size mismatch: "${filePathA}" is ${statA.size} bytes, while "${filePathB}" is ${statB.size} bytes.`,
        {
          reason: 'SIZE_MISMATCH',
          filePathA,
          filePathB,
          sizeA: statA.size,
          sizeB: statB.size,
        }
      );
    }

    const bufferA = Buffer.allocUnsafe(CHUNK_SIZE);
    const bufferB = Buffer.allocUnsafe(CHUNK_SIZE);

    let position = 0;

    while (true) {
      const [readA, readB] = await Promise.all([
        handleA.read(bufferA, 0, CHUNK_SIZE, position),
        handleB.read(bufferB, 0, CHUNK_SIZE, position),
      ]);

      if (readA.bytesRead !== readB.bytesRead) {
        throw new FileComparisonError(
          `Unexpected EOF mismatch at byte offset ${position}: read ${readA.bytesRead} bytes from "${filePathA}" vs ${readB.bytesRead} bytes from "${filePathB}".`,
          {
            reason: 'READ_LENGTH_MISMATCH',
            filePathA,
            filePathB,
            offset: position,
            bytesReadA: readA.bytesRead,
            bytesReadB: readB.bytesRead,
          }
        );
      }

      if (readA.bytesRead === 0) {
        return; // Files are identical
      }

      const sliceA = bufferA.subarray(0, readA.bytesRead);
      const sliceB = bufferB.subarray(0, readB.bytesRead);

      if (!sliceA.equals(sliceB)) {
        // Pinpoint the exact first differing byte inside this 4 KB chunk
        let chunkOffset = 0;
        while (sliceA[chunkOffset] === sliceB[chunkOffset]) {
          chunkOffset++;
        }

        const exactOffset = position + chunkOffset;
        const hexA = sliceA[chunkOffset].toString(16).padStart(2, '0');
        const hexB = sliceB[chunkOffset].toString(16).padStart(2, '0');

        throw new FileComparisonError(
          `Byte mismatch at offset ${exactOffset} (0x${exactOffset.toString(16)}): "${filePathA}" has 0x${hexA}, while "${filePathB}" has 0x${hexB}.`,
          {
            reason: 'CONTENT_MISMATCH',
            filePathA,
            filePathB,
            offset: exactOffset,
            byteA: sliceA[chunkOffset],
            byteB: sliceB[chunkOffset],
          }
        );
      }

      position += readA.bytesRead;
    }
  } finally {
    await Promise.allSettled([
      handleA?.close(),
      handleB?.close(),
    ]);
  }
}

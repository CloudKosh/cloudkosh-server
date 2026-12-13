export interface ByteRange {
  start: number;
  end: number;
  length: number;
}

export class S3RangeError extends Error {
  constructor(
    public code: "InvalidArgument" | "InvalidRange",
    message: string,
    public statusCode: number = 400
  ) {
    super(message);
  }

  toXml(): string {
    return `<?xml version="1.0" encoding="UTF-8"?>
<Error>
  <Code>${this.code}</Code>
  <Message>${this.message}</Message>
</Error>`;
  }
}

/**
 * Parses and validates an S3 `x-amz-copy-source-range` header ("bytes=start-end").
 * Note: Unlike HTTP `Range`, S3 copy ranges require both start and end bytes.
 */
export function parseCopySourceRange(
  rangeHeader: string,
  objectSize: number
): ByteRange {
  // 1. Match strict "bytes=start-end" format (open-ended ranges like "bytes=0-" are invalid in S3 UploadPartCopy)
  const match = /^bytes=(\d+)-(\d+)$/.exec(rangeHeader.trim());
  if (!match) {
    throw new S3RangeError(
      "InvalidArgument",
      "The x-amz-copy-source-range value must be expressed as a byte range: bytes=first-last"
    );
  }

  const start = Number(match[1]);
  const end = Number(match[2]);

  // 2. Validate safe integers and range ordering
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start > end) {
    throw new S3RangeError(
      "InvalidArgument",
      "The x-amz-copy-source-range value is invalid: start byte cannot exceed end byte."
    );
  }

  // 3. Validate against actual source object size (0-indexed inclusive)
  if (objectSize === 0 || end >= objectSize) {
    throw new S3RangeError(
      "InvalidArgument",
      `Range specified is not valid for source object of size: ${objectSize}`
    );
  }

  return {
    start,
    end,
    length: end - start + 1,
  };
}

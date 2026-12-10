import crypto from 'node:crypto';
import { IncomingHttpHeaders } from 'node:http';
import { Readable, Transform } from 'node:stream';
import { styleText } from 'node:util';

export type SecretKeyFactory = (accessKeyId: string) => Promise<string | null | undefined>;

export interface VerifyS3Params {
  method: string;
  url: string;
  headers: IncomingHttpHeaders;
  bodyStream: Readable;
  getSecretAccessKey: SecretKeyFactory;
  basePath?: string;
  trace?: boolean;
}

export type VerifyS3Result =
  | { valid: true; accessKeyId: string; decodedStream: Readable; errorCode?: never }
  | { valid: false; errorCode: 'AccessDenied' | 'InvalidAccessKeyId' | 'SignatureDoesNotMatch'; accessKeyId?: string };

interface SigV4Parts {
  credentialScope: string;
  accessKeyId: string;
  dateStamp: string;
  region: string;
  service: string;
  signedHeaders: string[];
  signature: string;
}

const SIGV2_SUBRESOURCES = new Set([
  'acl', 'lifecycle', 'location', 'logging', 'notification', 'partNumber',
  'policy', 'requestPayment', 'torrent', 'uploadId', 'uploads', 'versionId',
  'versioning', 'versions', 'website', 'delete', 'cors', 'tagging', 'restore',
  'response-content-type', 'response-content-language', 'response-expires',
  'response-cache-control', 'response-content-disposition', 'response-content-encoding',
]);

const UNSIGNED_PAYLOAD_VALUES = new Set([
  'UNSIGNED-PAYLOAD',
  'STREAMING-UNSIGNED-PAYLOAD-TRAILER',
]);

const EMPTY_SHA256 = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';

/**
 * Decodes AWS chunked encoding (`content-encoding: aws-chunked`) into raw file bytes.
 * Strips `<hex-size>[;chunk-signature=...]\r\n<data>\r\n` framing and trailing headers.
 */
export function createAwsChunkedDecoder(): Transform {
  let buffer = Buffer.alloc(0);
  let state: 'SIZE' | 'DATA' | 'DATA_CRLF' | 'TRAILER' = 'SIZE';
  let remainingChunkBytes = 0;

  return new Transform({
    transform(chunk: Buffer, _encoding, callback) {
      buffer = Buffer.concat([buffer, chunk]);

      try {
        while (buffer.length > 0) {
          if (state === 'SIZE') {
            const lineEnd = buffer.indexOf('\r\n');
            if (lineEnd === -1) break;

            const sizeLine = buffer.subarray(0, lineEnd).toString('ascii');
            buffer = buffer.subarray(lineEnd + 2);

            const hexSize = sizeLine.split(';')[0].trim();
            remainingChunkBytes = parseInt(hexSize, 16);

            if (Number.isNaN(remainingChunkBytes)) {
              return callback(new Error(`Invalid aws-chunked size header: "${sizeLine}"`));
            }

            state = remainingChunkBytes === 0 ? 'TRAILER' : 'DATA';
          } else if (state === 'DATA') {
            if (buffer.length < remainingChunkBytes) {
              this.push(buffer);
              remainingChunkBytes -= buffer.length;
              buffer = Buffer.alloc(0);
              break;
            } else {
              this.push(buffer.subarray(0, remainingChunkBytes));
              buffer = buffer.subarray(remainingChunkBytes);
              remainingChunkBytes = 0;
              state = 'DATA_CRLF';
            }
          } else if (state === 'DATA_CRLF') {
            if (buffer.length < 2) break;
            buffer = buffer.subarray(2);
            state = 'SIZE';
          } else if (state === 'TRAILER') {
            const lineEnd = buffer.indexOf('\r\n');
            if (lineEnd === -1) break;
            buffer = buffer.subarray(lineEnd + 2);
          }
        }
        callback();
      } catch (err) {
        callback(err as Error);
      }
    },
    flush(callback) {
      callback();
    },
  });
}

function wrapDecodedStream(headers: IncomingHttpHeaders, bodyStream: Readable): Readable {
  const contentEncoding = (headers['content-encoding'] || '').toLowerCase();
  const payloadHeader = headers['x-amz-content-sha256'] as string | undefined;

  if (
    contentEncoding.includes('aws-chunked') ||
    payloadHeader?.startsWith('STREAMING-')
  ) {
    return bodyStream.pipe(createAwsChunkedDecoder());
  }
  return bodyStream;
}

export async function verifyS3Signature(params: VerifyS3Params): Promise<VerifyS3Result> {
  const { method, url, headers, bodyStream, getSecretAccessKey, basePath, trace = true } = params;
  const authHeader = headers['authorization'];

  if (!authHeader || typeof authHeader !== 'string') {
    if (trace) console.warn(styleText('yellow', '[S3 Trace] Missing or non-string Authorization header'));
    return { valid: false, errorCode: 'AccessDenied' };
  }

  if (authHeader.startsWith('AWS ')) {
    const match = authHeader.match(/^AWS\s+([^:]+):(.+)$/);
    if (!match) {
      if (trace) console.warn(styleText('yellow', `[S3 Trace] Malformed SigV2 Authorization header: ${authHeader}`));
      return { valid: false, errorCode: 'AccessDenied' };
    }

    const [, accessKeyId, incomingSignature] = match;
    const secretAccessKey = await getSecretAccessKey(accessKeyId);
    if (!secretAccessKey) {
      if (trace) console.warn(styleText('yellow', `[S3 Trace] Secret key not found for AccessKeyId: ${accessKeyId}`));
      return { valid: false, errorCode: 'InvalidAccessKeyId', accessKeyId };
    }

    const valid = verifySigV2(method, url, headers, secretAccessKey, incomingSignature.trim(), basePath, trace);
    return valid
      ? { valid: true, accessKeyId, decodedStream: wrapDecodedStream(headers, bodyStream) }
      : { valid: false, errorCode: 'SignatureDoesNotMatch', accessKeyId };
  }

  const parsedAuth = parseSigV4Header(authHeader);
  if (!parsedAuth) {
    if (trace) console.warn(styleText('yellow', `[S3 Trace] Malformed SigV4 Authorization header: ${authHeader}`));
    return { valid: false, errorCode: 'AccessDenied' };
  }

  const secretAccessKey = await getSecretAccessKey(parsedAuth.accessKeyId);
  if (!secretAccessKey) {
    if (trace) console.warn(styleText('yellow', `[S3 Trace] Secret key not found for AccessKeyId: ${parsedAuth.accessKeyId}`));
    return { valid: false, errorCode: 'InvalidAccessKeyId', accessKeyId: parsedAuth.accessKeyId };
  }

  const valid = await verifySigV4(method, url, headers, bodyStream, parsedAuth, secretAccessKey, basePath, trace);
  return valid
    ? { valid: true, accessKeyId: parsedAuth.accessKeyId, decodedStream: wrapDecodedStream(headers, bodyStream) }
    : { valid: false, errorCode: 'SignatureDoesNotMatch', accessKeyId: parsedAuth.accessKeyId };
}

async function verifySigV4(
  method: string,
  url: string,
  headers: IncomingHttpHeaders,
  bodyStream: Readable,
  parsedAuth: SigV4Parts,
  secretAccessKey: string,
  basePath?: string,
  trace?: boolean
): Promise<boolean> {
  const upperMethod = method.toUpperCase();
  const payloadHashHeader = headers['x-amz-content-sha256'] as string | undefined;
  let payloadHash: string;
  const hints: string[] = [];

  if (payloadHashHeader && UNSIGNED_PAYLOAD_VALUES.has(payloadHashHeader)) {
    payloadHash = payloadHashHeader;
  } else if (upperMethod === 'GET' || upperMethod === 'HEAD' || upperMethod === 'DELETE') {
    // Bodyless methods always have an empty payload in S3; avoid reading bodyStream
    // in case a framework/proxy already ended it or attached listeners.
    payloadHash = payloadHashHeader || EMPTY_SHA256;
    if (payloadHashHeader && payloadHashHeader !== EMPTY_SHA256) {
      hints.push(`Unexpected x-amz-content-sha256="${payloadHashHeader}" on ${upperMethod} request.`);
    }
  } else {
    payloadHash = await hashStream(bodyStream);
    if (payloadHashHeader && payloadHashHeader !== payloadHash) {
      hints.push(`Payload SHA256 mismatch! Header x-amz-content-sha256="${payloadHashHeader}" vs computed stream hash="${payloadHash}".`);
      if (trace) logSigV4Trace({ method, url, headers, parsedAuth, canonicalRequest: '(aborted at payload hash)', stringToSign: '(aborted)', hints });
      return false;
    }
  }

  const parsedUrl = new URL(url, `http://${headers.host || 'localhost'}`);
  const canonicalUri = parsedUrl.pathname
    .split('/')
    .map((s) => encodeURIComponent(decodeURIComponent(s)).replace(/[!'()*]/g, hexEncode))
    .join('/');

  if (basePath && !parsedUrl.pathname.startsWith(basePath)) {
    hints.push(`Incoming URL "${parsedUrl.pathname}" does not start with basePath "${basePath}".`);
  }

  const queryEntries: [string, string][] = [];
  parsedUrl.searchParams.forEach((v, k) => queryEntries.push([awsUriEncode(k), awsUriEncode(v)]));
  queryEntries.sort((a, b) => (a[0] === b[0] ? a[1].localeCompare(b[1]) : a[0].localeCompare(b[0])));
  const canonicalQueryString = queryEntries.map(([k, v]) => `${k}=${v}`).join('&');

  const normalizedHeaders: Record<string, string> = {};
  for (const [k, v] of Object.entries(headers)) {
    if (v !== undefined) {
      normalizedHeaders[k.toLowerCase()] = (Array.isArray(v) ? v.join(',') : v).trim().replace(/\s+/g, ' ');
    }
  }

  const sortedSigned = [...parsedAuth.signedHeaders].sort();
  for (const h of sortedSigned) {
    if (!(h in normalizedHeaders)) {
      hints.push(`Signed header "${h}" listed in SignedHeaders was missing from incoming HTTP headers.`);
    }
  }

  if (headers['x-forwarded-host'] && normalizedHeaders['host'] !== headers['x-forwarded-host']) {
    hints.push(`Reverse proxy detected: host="${normalizedHeaders['host']}" vs x-forwarded-host="${headers['x-forwarded-host']}".`);
  }

  const canonicalHeaders = sortedSigned.map((h) => `${h}:${normalizedHeaders[h] ?? ''}\n`).join('');
  const signedHeadersStr = sortedSigned.join(';');

  const canonicalRequest = [
    upperMethod,
    canonicalUri,
    canonicalQueryString,
    canonicalHeaders,
    signedHeadersStr,
    payloadHash,
  ].join('\n');

  const amzDate = (headers['x-amz-date'] || headers['date']) as string;
  if (!amzDate) {
    if (trace) console.warn(styleText('yellow', '[S3 Trace] Missing both x-amz-date and date headers'));
    return false;
  }

  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    parsedAuth.credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const kDate = hmacSha256(Buffer.from(`AWS4${secretAccessKey}`, 'utf8'), parsedAuth.dateStamp);
  const kRegion = hmacSha256(kDate, parsedAuth.region);
  const kService = hmacSha256(kRegion, parsedAuth.service);
  const signingKey = hmacSha256(kService, 'aws4_request');

  const expectedSignature = hmacSha256Hex(signingKey, stringToSign);
  const matched = timingSafeCompare(expectedSignature, parsedAuth.signature, trace);

  if (!matched && trace) {
    if (hints.length === 0) {
      hints.push('Canonical structure looks valid. Verify that secretAccessKey matches the client secret.');
    }
    logSigV4Trace({ method, url, headers, parsedAuth, canonicalRequest, stringToSign, hints });
  }

  return matched;
}

function logSigV4Trace(info: {
  method: string;
  url: string;
  headers: IncomingHttpHeaders;
  parsedAuth: SigV4Parts;
  canonicalRequest: string;
  stringToSign: string;
  hints: string[];
}) {
  console.log(styleText('cyan', '\n================ [S3 SigV4 Verification Trace] ================'));
  console.log(styleText('bold', 'Request:'), `${info.method} ${info.url}`);
  console.log(styleText('bold', 'Credential Scope:'), info.parsedAuth.credentialScope);
  console.log(styleText('bold', 'Signed Headers:'), info.parsedAuth.signedHeaders.join(';'));
  console.log(styleText('bold', 'Incoming Headers:'), JSON.stringify(info.headers, null, 2));
  console.log(styleText('bold', '\n--- Canonical Request ---\n') + info.canonicalRequest);
  console.log(styleText('bold', '\n--- String to Sign ---\n') + info.stringToSign);
  if (info.hints.length > 0) {
    console.log(styleText('yellow', '\n--- Diagnostic Hints ---'));
    info.hints.forEach((hint, i) => console.log(styleText('yellow', `${i + 1}. ${hint}`)));
  }
  console.log(styleText('cyan', '==============================================================\n'));
}

function parseSigV4Header(header: string): SigV4Parts | null {
  const match = header.match(/^AWS4-HMAC-SHA256\s+Credential=([^,]+),\s*SignedHeaders=([^,]+),\s*Signature=([a-f0-9]+)$/i);
  if (!match) return null;

  const [, credential, signedHeadersRaw, signature] = match;
  const parts = credential.split('/');
  if (parts.length !== 5) return null;

  const [accessKeyId, dateStamp, region, service] = parts;
  return {
    credentialScope: `${dateStamp}/${region}/${service}/aws4_request`,
    accessKeyId,
    dateStamp,
    region,
    service,
    signedHeaders: signedHeadersRaw.toLowerCase().split(';'),
    signature: signature.toLowerCase(),
  };
}

function verifySigV2(
  method: string,
  url: string,
  headers: IncomingHttpHeaders,
  secretAccessKey: string,
  incomingSignature: string,
  basePath?: string,
  trace?: boolean
): boolean {
  const contentMd5 = (headers['content-md5'] as string) || '';
  const contentType = (headers['content-type'] as string) || '';
  const date = headers['x-amz-date'] ? '' : ((headers['date'] as string) || '');

  const amzHeaders: Record<string, string[]> = {};
  for (const [key, val] of Object.entries(headers)) {
    const lowerKey = key.toLowerCase();
    if (lowerKey.startsWith('x-amz-') && val !== undefined) {
      amzHeaders[lowerKey] = amzHeaders[lowerKey] || [];
      const values = Array.isArray(val) ? val : [val];
      amzHeaders[lowerKey].push(...values.map((v) => v.trim().replace(/\s+/g, ' ')));
    }
  }

  const canonicalAmzHeaders = Object.keys(amzHeaders)
    .sort()
    .map((k) => `${k}:${amzHeaders[k].join(',')}\n`)
    .join('');

  const parsedUrl = new URL(url, `http://${headers.host || 'localhost'}`);
  const subresources: string[] = [];
  parsedUrl.searchParams.forEach((v, k) => {
    if (SIGV2_SUBRESOURCES.has(k)) subresources.push(v ? `${k}=${v}` : k);
  });
  subresources.sort();

  let resourcePath = parsedUrl.pathname;
  if (basePath && resourcePath.startsWith(basePath)) {
    resourcePath = resourcePath.slice(basePath.length) || '/';
  }

  const canonicalResource = resourcePath + (subresources.length ? `?${subresources.join('&')}` : '');
  const stringToSign = [method.toUpperCase(), contentMd5, contentType, date, canonicalAmzHeaders + canonicalResource].join('\n');
  const expectedSignature = crypto.createHmac('sha1', secretAccessKey).update(stringToSign, 'utf8').digest('base64');

  const matched = timingSafeCompare(expectedSignature, incomingSignature, trace);
  if (!matched && trace) {
    console.log(styleText('cyan', '\n================ [S3 SigV2 Verification Trace] ================'));
    console.log(styleText('bold', 'Canonical Resource:'), canonicalResource);
    console.log(styleText('bold', '--- String to Sign ---\n') + JSON.stringify(stringToSign));
    console.log(styleText('cyan', '==============================================================\n'));
  }

  return matched;
}

function timingSafeCompare(a: string, b: string, trace?: boolean): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  const r = bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
  if (!r && trace) {
    console.error(styleText('red', `[S3 Trace] Signature mismatch: expected "${a}" !== received "${b}"`));
  }
  return r;
}

function hashStream(stream: Readable): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', reject);
  });
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac('sha256', key).update(data, 'utf8').digest();
}

function hmacSha256Hex(key: Buffer | string, data: string): string {
  return crypto.createHmac('sha256', key).update(data, 'utf8').digest('hex');
}

function sha256Hex(data: string): string {
  return crypto.createHash('sha256').update(data, 'utf8').digest('hex');
}

function awsUriEncode(str: string): string {
  return encodeURIComponent(str).replace(/[!'()*]/g, hexEncode);
}

function hexEncode(char: string): string {
  return '%' + char.charCodeAt(0).toString(16).toUpperCase();
}

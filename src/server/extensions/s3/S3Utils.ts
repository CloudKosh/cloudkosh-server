import crypto from 'node:crypto';
import { IncomingHttpHeaders } from 'node:http';
import { Readable } from 'node:stream';
import { styleText } from 'node:util';

export type SecretKeyFactory = (accessKeyId: string) => Promise<string | null | undefined>;

export interface VerifyS3Params {
  method: string;
  url: string;
  headers: IncomingHttpHeaders;
  bodyStream: Readable;
  getSecretAccessKey: SecretKeyFactory;
  basePath?: string;
}

export type VerifyS3Result = { valid: true; accessKeyId: string, errorCode?: never }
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

export async function verifyS3Signature(params: VerifyS3Params): Promise<VerifyS3Result> {
  const { method, url, headers, bodyStream, getSecretAccessKey, basePath } = params;
  const authHeader = headers['authorization'];

  if (!authHeader || typeof authHeader !== 'string') {
    return { valid: false, errorCode: 'AccessDenied' };
  }

  if (authHeader.startsWith('AWS ')) {
    const match = authHeader.match(/^AWS\s+([^:]+):(.+)$/);
    if (!match) return { valid: false, errorCode: 'AccessDenied' };

    const [, accessKeyId, incomingSignature] = match;
    const secretAccessKey = await getSecretAccessKey(accessKeyId);
    if (!secretAccessKey) return { valid: false, errorCode: 'InvalidAccessKeyId', accessKeyId };

    const valid = verifySigV2(method, url, headers, secretAccessKey, incomingSignature.trim(), basePath);
    return valid
      ? { valid: true, accessKeyId }
      : { valid: false, errorCode: 'SignatureDoesNotMatch', accessKeyId };
  }

  const parsedAuth = parseSigV4Header(authHeader);
  if (!parsedAuth) return { valid: false, errorCode: 'AccessDenied' };

  const secretAccessKey = await getSecretAccessKey(parsedAuth.accessKeyId);
  if (!secretAccessKey) {
    return { valid: false, errorCode: 'InvalidAccessKeyId', accessKeyId: parsedAuth.accessKeyId };
  }

  const valid = await verifySigV4(method, url, headers, bodyStream, parsedAuth, secretAccessKey);
  return valid
    ? { valid: true, accessKeyId: parsedAuth.accessKeyId }
    : { valid: false, errorCode: 'SignatureDoesNotMatch', accessKeyId: parsedAuth.accessKeyId };
}

async function verifySigV4(
  method: string,
  url: string,
  headers: IncomingHttpHeaders,
  bodyStream: Readable,
  parsedAuth: SigV4Parts,
  secretAccessKey: string
): Promise<boolean> {
  const payloadHashHeader = headers['x-amz-content-sha256'] as string | undefined;
  let payloadHash: string;

  if (payloadHashHeader === 'UNSIGNED-PAYLOAD') {
    payloadHash = 'UNSIGNED-PAYLOAD';
  } else {
    payloadHash = await hashStream(bodyStream);
    if (payloadHashHeader && payloadHashHeader !== payloadHash) return false;
  }

  const parsedUrl = new URL(url, `http://${headers.host || 'localhost'}`);
  const canonicalUri = parsedUrl.pathname
    .split('/')
    .map((s) => encodeURIComponent(decodeURIComponent(s)).replace(/[!'()*]/g, hexEncode))
    .join('/');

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
  const canonicalHeaders = sortedSigned.map((h) => `${h}:${normalizedHeaders[h] ?? ''}\n`).join('');
  const signedHeadersStr = sortedSigned.join(';');

  const canonicalRequest = [
    method.toUpperCase(),
    canonicalUri,
    canonicalQueryString,
    canonicalHeaders,
    signedHeadersStr,
    payloadHash,
  ].join('\n');

  const amzDate = (headers['x-amz-date'] || headers['date']) as string;
  if (!amzDate) return false;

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

  return timingSafeCompare(hmacSha256Hex(signingKey, stringToSign), parsedAuth.signature);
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
  basePath?: string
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

  return timingSafeCompare(expectedSignature, incomingSignature);
}

function timingSafeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  const r = bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
  if(!r) {
    console.error(styleText("red", `Signature does not match "${a}" !== "${b}"`))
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

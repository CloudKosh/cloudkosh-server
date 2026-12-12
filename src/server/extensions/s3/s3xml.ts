import { XMLBuilder, XMLParser } from 'fast-xml-parser';

const builder = new XMLBuilder({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  format: false, // Set to true during debugging for pretty-printed XML
  suppressEmptyNode: false,
});

export function s3xmlParse(text: string) {
  const parser = new XMLParser({
    ignoreAttributes: false,    // Keep attributes (prefixed with "@_" by default)
    attributeNamePrefix: '@_'   // Optional: customize or set to "" to remove prefix
  });
  return parser.parse(text);
}

const XML_HEADER = '<?xml version="1.0" encoding="UTF-8"?>';
const S3_XMLNS = 'http://amazonaws.com';

export function buildS3Xml(rootElement: string, payload: Record<string, unknown>): string {
  const xmlBody = builder.build({
    [rootElement]: {
      '@_xmlns': S3_XMLNS,
      ...payload,
    },
  });
  return `${XML_HEADER}${xmlBody}`;
}

export function buildS3ErrorXml(code: string, message: string, resource?: string): string {
  return builder.build({
    '?xml': { '@_version': '1.0', '@_encoding': 'UTF-8' },
    Error: {
      Code: code,
      Message: message,
      ...(resource ? { Resource: resource } : {}),
    },
  });
}

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
/** @param {unknown} value */
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');

/** Identity follows the authorized final representation, without machine roots,
 * origin/port or discovery order. Query participates in identity, never in output text.
 * @param {string} uri @param {string} rootUri
 */
export function referenceDocumentId(uri, rootUri) {
  const target = new URL(uri),
    root = new URL(rootUri);
  const directory = root.pathname.slice(0, root.pathname.lastIndexOf('/') + 1);
  const relative = target.pathname.startsWith(directory);
  const locator =
    target.protocol === 'file:'
      ? {
          kind: 'file',
          path: path
            .relative(path.dirname(fileURLToPath(root)), fileURLToPath(target))
            .replaceAll(path.sep, '/')
            .normalize('NFC')
        }
      : {
          kind: 'url',
          relative,
          path: relative ? target.pathname.slice(directory.length) : target.pathname,
          query: target.search
        };
  return `ref:${digest(locator)}`;
}

/** @param {string} documentId @param {string} pointer */
export const referenceTargetKey = (documentId, pointer) => `target-${digest([documentId, pointer])}`;

/** Encode a decoded JSON Pointer exactly once, including literal %, # and Unicode.
 * @param {string} sourceId @param {string} pointer
 */
export const frozenReference = (sourceId, pointer) =>
  `urn:nds-api:source:${sourceId}#${encodeURIComponent(pointer).replaceAll('%2F', '/')}`;

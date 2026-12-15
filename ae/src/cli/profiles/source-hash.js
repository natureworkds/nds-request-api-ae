import { readFileSync } from 'node:fs';
import { basename } from 'node:path/posix';
import { sha256 } from '../foundation/local-files.js';
import { stableJSON } from '../sources/source-normalize.js';

/** Paths resolve from profiles/. Keep the original logical names as hash keys.
 * @param {readonly string[]} files */
export function sourceHash(files) {
  const hashes = new Map();
  for (const file of files) {
    const name = basename(file);
    if (hashes.has(name)) throw new Error('Duplicate profile input: ' + name);
    const source = readFileSync(new URL(file, import.meta.url), 'utf8');
    hashes.set(name, sha256(source.replace(/\r\n?/gu, '\n')));
  }
  return sha256(stableJSON(Object.fromEntries(hashes)));
}

import { createHash } from 'node:crypto';
import path from 'node:path';

// Only immutable historical reports may use the relocation index. Current docs must link directly.
export function archivedLinks(index) {
  const entries = new Map();
  for (const row of index.split('\n')) {
    if (!/^\|\s*\[/u.test(row)) continue;
    const [report, oldName, target, digest] = row.split('|').slice(1).map(field => field.trim());
    const file = report.match(/\(\.\.\/verification\/([\w.-]+\.md)\)$/u)?.[1];
    const source = oldName?.slice(1, -1);
    const current = target?.match(/\(\.\.\/\.\.\/((?:tests|scripts|ae\/src\/client\/core)\/[\w./-]+)\)$/u)?.[1];
    const hash = digest?.match(/[a-f0-9]{64}/u)?.[0];
    if (
      !file ||
      !hash ||
      !current ||
      current.includes('..') ||
      !source ||
      path.posix.basename(source) !== path.posix.basename(current)
    )
      throw new Error('Invalid archived link: ' + row);
    const key = ['docs/verification/' + file, hash, source].join('|');
    if (entries.has(key)) throw new Error('Duplicate archived link: ' + key);
    entries.set(key, current);
  }
  return (file, content, source) => {
    if (!file.startsWith('docs/verification/')) return;
    const hash = createHash('sha256').update(content.replaceAll('\r\n', '\n')).digest('hex');
    return entries.get([file, hash, source].join('|'));
  };
}

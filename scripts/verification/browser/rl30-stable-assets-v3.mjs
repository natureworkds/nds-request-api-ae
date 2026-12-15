import assert from 'node:assert/strict';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';

// Prepare the union before writing: conflicting same-name bytes must never be hidden.
export async function prepareStableAssets(directories, destination) {
  const files = new Map();
  const digest = bytes => createHash('sha256').update(bytes).digest('hex');
  for (const [index, directory] of directories.entries()) {
    async function visit(relative) {
      for (const item of await readdir(path.join(directory, 'assets', relative), { withFileTypes: true })) {
        const name = path.posix.join(relative, item.name);
        assert.ok(!item.isSymbolicLink(), 'No symlinks in frozen assets');
        if (item.isDirectory()) await visit(name);
        else {
          assert.ok(item.isFile());
          const body = await readFile(path.join(directory, 'assets', name));
          const sha256 = digest(body);
          const previous = files.get(name);
          if (previous) assert.equal(previous.sha256, sha256, 'Conflicting frozen asset: ' + name);
          files.set(name, { body, sha256, sources: [...(previous?.sources ?? []), index] });
        }
      }
    }
    await visit('');
  }
  const manifest = [];
  for (const [name, file] of [...files].sort(([a], [b]) => a.localeCompare(b, 'en'))) {
    const target = path.join(destination, 'assets', name);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, file.body);
    assert.equal(digest(await readFile(target)), file.sha256);
    manifest.push({ path: 'assets/' + name, bytes: file.body.length, sha256: file.sha256, sources: file.sources });
  }
  return { mode: 'union-assets-only', files: manifest, sha256: digest(JSON.stringify(manifest)) };
}

import { auditedPath, checkCliLayout } from './cli-layout.mjs';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';

/** Enumerate the actual archive, never assume a fixed number of client modules. */
export async function auditClientTarball(file, extraPaths = []) {
  const listing = await auditTarball(file);
  const clients = listing.files
    .filter(name => /^package\/dist\/client\/.*\.js$/u.test(name))
    .map(name => name.slice('package/'.length));
  assert.ok(clients.length > 0, 'No published client modules');
  return auditTarball(file, [...new Set([...clients, ...extraPaths.map(name => auditedPath(listing.version, name))])]);
}

export async function auditTarball(file, hashFiles = []) {
  const compressed = await readFile(file),
    tar = gunzipSync(compressed),
    entries = new Map();
  for (let offset = 0; offset + 512 <= tar.length; ) {
    const header = tar.subarray(offset, offset + 512);
    if (header.every(value => value === 0)) break;
    const value = (start, size) =>
      header
        .subarray(start, start + size)
        .toString()
        .replace(/\0.*$/s, '');
    const name = value(0, 100),
      prefix = value(345, 155),
      size = parseInt(value(124, 12).trim() || '0', 8);
    assert(Number.isSafeInteger(size) && size >= 0, 'Invalid tar entry size');
    const full = prefix ? prefix + '/' + name : name;
    assert(!full.split('/').includes('..') && !full.startsWith('/'), 'Unsafe tar path');
    assert(!['1', '2'].includes(value(156, 1)), 'No links in published package');
    if (value(156, 1) !== 'x' && value(156, 1) !== 'g')
      entries.set(full, tar.subarray(offset + 512, offset + 512 + size));
    offset += 512 + Math.ceil(size / 512) * 512;
  }
  const pkg = JSON.parse(entries.get('package/package.json').toString());
  checkCliLayout(pkg, entries);
  for (const name of [
    'src/index.js',
    'src/install.js',
    'src/uninstall.js',
    'src/prompts.js',
    'src/runtime/host-config.js',
    'src/runtime/extension-boot.js',
    'dist/client/quasar.js',
    'dist/client/quasar.d.ts',
    'dist/client/quasar-boot.js',
    'dist/client/quasar-boot.d.ts',
    'dist/client/index.js',
    'dist/client/index.d.ts',
    'dist/client/core.js',
    'dist/client/core.d.ts',
    'dist/client/version.js',
    'README.md',
    'LICENSE',
    'NOTICE'
  ])
    assert(entries.has('package/' + name), 'Missing published entry ' + name);
  for (const [name, value] of Object.entries(pkg.exports)) {
    const targets = typeof value === 'string' ? [value] : Object.values(value);
    for (const target of targets)
      assert(
        typeof target === 'string' && entries.has('package/' + target.replace(/^\.\//u, '')),
        'Missing declared export ' + name
      );
  }
  for (const name of entries.keys())
    assert(
      !/(^|\/)(node_modules|playground|tests|\.env|\.npmrc|\.git|\.workbuddy)(\/|$)/.test(name),
      'Private artifact ' + name
    );
  assert.equal(pkg.main, 'src/index.js');
  assert.deepEqual(Object.keys(pkg.peerDependencies), ['@quasar/app-vite']);
  assert.equal(pkg.peerDependencies['@quasar/app-vite'], '^3.10.2');
  assert.equal(
    entries
      .get('package/dist/client/version.js')
      .toString()
      .match(/runtimeVersion\s*=\s*(['"])([^'"]+)\1/)?.[2],
    pkg.version
  );
  for (const [name, content] of entries)
    if (name.endsWith('.js') && name.includes('/dist/client/') && name !== 'package/dist/client/quasar-boot.js')
      assert(!/(?:#q-app|@quasar\/app-vite|from\s*['"]@\/)/.test(content.toString()), 'Browser import leaks CLI/host');
  return {
    file,
    version: pkg.version,
    files: [...entries.keys()],
    sha256: createHash('sha256').update(compressed).digest('hex'),
    ...(hashFiles.length
      ? {
          hashes: Object.fromEntries(
            hashFiles.map(name => {
              assert(entries.has('package/' + name), 'Missing audited file ' + name);
              return [
                name,
                createHash('sha256')
                  .update(entries.get('package/' + name))
                  .digest('hex')
              ];
            })
          )
        }
      : {})
  };
}

import assert from 'node:assert/strict';
import { readFile, writeFile, copyFile, readdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import path from 'node:path';
assert.equal(process.versions.node, '22.22.2');
const root = path.resolve(import.meta.dirname, '..'),
  fixture = 'tests/fixtures/entry-retention-types-v3.ts.txt';
const bytes = await readFile(path.join(root, fixture)),
  hash = b => createHash('sha256').update(b).digest('hex');
async function productHashes(base) {
  const result = {};
  async function visit(dir) {
    for (const e of await readdir(dir, { withFileTypes: true })) {
      const f = path.join(dir, e.name);
      if (e.isDirectory()) await visit(f);
      else result[path.relative(base, f)] = hash(await readFile(f));
    }
  }
  await visit(path.join(base, 'dist'));
  return result;
}
const specified = process.argv.slice(2);
const explicit = specified[0] === '--profile';
if (explicit) assert.equal(specified.length, 2);
const kinds = explicit
  ? []
  : specified.length
    ? specified
    : ['late', 'templ-late', 'auth', 'total', 'stream-budget', 'resource-heap'];
for (const kind of kinds) assert.match(kind, /^[a-z0-9-]+$/u);
const profiles = explicit
  ? [specified[1]]
  : kinds.map(kind => 'tests/fixtures/entry-alpha9-' + kind + '-profile-v3.json');
for (const file of profiles)
  assert.match(
    file,
    explicit
      ? /^(?:tests\/fixtures\/entry-[a-z0-9-]+-profile-v3|\.workbuddy\/[a-z0-9-]+)\.json$/u
      : /^tests\/fixtures\/entry-[a-z0-9-]+-profile-v3\.json$/u
  );
const firstProfile = JSON.parse(await readFile(path.join(root, profiles[0]), 'utf8'));
const result = {
  version: 1,
  date: firstProfile.date ?? '2026-11-16',
  fixture,
  fixtureSha256: hash(bytes),
  negativeCasesPerGroup: (bytes.toString().match(/@ts-expect-error/gu) ?? []).length,
  groups: [],
  completed: false
};
try {
  for (const profileFile of profiles) {
    const profile = JSON.parse(await readFile(path.join(root, profileFile), 'utf8')),
      base = path.join(root, profile.output);
    const before = await productHashes(base);
    await copyFile(path.join(root, fixture), path.join(base, 'retention-types.ts'));
    await writeFile(
      path.join(base, 'tsconfig.retention-types.json'),
      JSON.stringify(
        {
          compilerOptions: {
            noEmit: true,
            strict: true,
            skipLibCheck: true,
            target: 'ES2022',
            module: 'ESNext',
            moduleResolution: 'Bundler',
            lib: ['ES2022', 'DOM', 'DOM.Iterable']
          },
          files: ['retention-types.ts']
        },
        null,
        2
      ) + '\n'
    );
    const args = [path.join(base, 'node_modules/typescript/bin/tsc'), '--project', 'tsconfig.retention-types.json'];
    const output = execFileSync(process.execPath, args, { cwd: base, encoding: 'utf8' });
    assert.deepEqual(await productHashes(base), before);
    const kind = explicit
      ? path.basename(profileFile).replace(/^entry-|-profile-v3\.json$/gu, '')
      : kinds[result.groups.length];
    result.groups.push({ kind, command: ['node', ...args], exitCode: 0, output, productionHashes: before });
  }
  result.completed = true;
} catch (error) {
  result.failure = {
    message: error.message,
    stack: error.stack,
    stdout: error.stdout?.toString(),
    stderr: error.stderr?.toString()
  };
  throw error;
} finally {
  const clean = s =>
    s.replaceAll(root, '<AE>').replaceAll('/Users/bobliuhuan/coding/ruoyi-migrate-study/nds-web-templ', '<TEMPL>');
  await writeFile(
    path.join(root, firstProfile.typeRecordOutput ?? 'docs/verification/dev16-alpha9-retention-types-20261116.json'),
    clean(JSON.stringify(result, null, 2)) + '\n'
  );
}
console.log(
  JSON.stringify({
    groups: result.groups.length,
    negativeCasesPerGroup: result.negativeCasesPerGroup,
    productionUnchanged: true,
    completed: true
  })
);

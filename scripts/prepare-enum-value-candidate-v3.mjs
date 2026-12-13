import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile, realpath } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { createRebuildHost, setupSource } from './distribution/rebuild-host.mjs';
import { command } from './distribution/rebuild-process.mjs';
import { auditTarball } from './distribution/audit.mjs';

assert.equal(process.version, 'v22.22.2');
const { values } = parseArgs({
  options: { artifact: { type: 'string' }, sha256: { type: 'string' }, output: { type: 'string' } }
});
assert.ok(values.artifact && values.sha256 && values.output, 'Pass --artifact, recorded --sha256 and new --output');
assert.match(values.sha256, /^[a-f0-9]{64}$/u);
const root = path.resolve(import.meta.dirname, '..'),
  base = path.resolve(values.output);
assert.ok(base.startsWith(path.join(root, '.workbuddy') + path.sep));
await mkdir(base);
const info = await auditTarball(path.resolve(values.artifact));
assert.match(info.version, /^3\.0\.0-(alpha\.13|rc\.1)$/u, 'Unsupported candidate version: ' + info.version);
assert.equal(info.sha256, values.sha256);
const files = info.files
  .filter(file => /^(package\/dist\/client\/|package\/src\/cli\/)/u.test(file))
  .map(file => file.slice(8));
const audit = await auditTarball(info.file, [...files, 'README.md']);
const record = { version: info.version, sha256: info.sha256, hosts: [], commands: [], completed: false };
try {
  for (const ts of [true, false]) {
    const host = path.join(base, ts ? 'Independent TS host with spaces' : 'Independent JS host with spaces');
    await createRebuildHost(host, info.file, ts, 9580 + (ts ? 0 : 1), 9582);
    const run = async args => {
      const result = await command(host, args, path.join(base, 'install-logs', ts ? 'ts' : 'js'));
      record.commands.push({ ts, args, code: result.code, log: path.relative(root, result.file) });
      return result;
    };
    await run(['install', '--offline', '--no-frozen-lockfile']);
    for (let index = 0; index < 2; index++) await run(['exec', 'quasar', 'ext', 'invoke', 'nds-request-api']);
    await writeFile(path.join(host, 'src/nds-request.config.' + (ts ? 'ts' : 'js')), setupSource(ts));
    await run(['exec', 'quasar', 'ext', 'invoke', 'nds-request-api']);
    await run(['exec', 'nds-api', 'pull']);
    await run(['exec', 'nds-api', 'apply']);
    await run(['typecheck']);
    await run(['build']);
    const installed = await realpath(path.join(host, 'node_modules/quasar-app-extension-nds-request-api'));
    assert.ok(installed.startsWith(host + path.sep));
    for (const [file, sha] of Object.entries(audit.hashes))
      assert.equal(
        createHash('sha256')
          .update(await readFile(path.join(installed, file)))
          .digest('hex'),
        sha,
        file
      );
    record.hosts.push({
      host,
      installed,
      ts,
      auditedFiles: Object.keys(audit.hashes).length,
      lockSha256: createHash('sha256')
        .update(await readFile(path.join(host, 'pnpm-lock.yaml')))
        .digest('hex')
    });
    await writeFile(path.join(base, 'installed.json'), JSON.stringify(record, null, 2) + '\n');
    console.log(ts ? 'TS candidate installed' : 'JS candidate installed');
  }
  record.completed = true;
} catch (error) {
  record.failure = String(error);
  throw error;
} finally {
  await writeFile(path.join(base, 'installed.json'), JSON.stringify(record, null, 2) + '\n');
}

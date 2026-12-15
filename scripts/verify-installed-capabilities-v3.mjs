import assert from 'node:assert/strict';
import { readFile, writeFile, realpath } from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { root } from './distribution/process.mjs';
import { command } from './distribution/rebuild-process.mjs';
import { auditTarball } from './distribution/audit.mjs';
import { nestedSpec, nestedResponse } from '../tests/fixtures/cli/generation/nested-projection-v3.mjs';
import { helperSpec } from '../tests/fixtures/runtime/helpers-generated-v3.mjs';
import { withWs } from '../tests/fixtures/runtime/ws-runtime-v3.mjs';

// Continue an already prepared real-tarball run, never silently pack a second archive.
assert.equal(process.versions.node, '22.22.2');
const sessionFile = path.join(root, '.workbuddy/install-v3/session.json');
const session = JSON.parse(await readFile(sessionFile, 'utf8'));
const metadata = JSON.parse(await readFile(path.join(root, 'ae/package.json'), 'utf8'));
assert.equal(session.version, metadata.version);
assert.equal(session.phase, 'prepared');
assert.equal((await auditTarball(session.artifact.file)).sha256, session.artifact.sha256);
const results = [];
await withWs(async f => {
  const json = (res, body) => {
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(body));
  };
  f.overrides.set('/union', async (_req, res) => {
    json(res, { data: { value: 'installed', kind: 's' } });
  });
  f.overrides.set('/optional', (_req, res) => json(res, {}));
  f.overrides.set('/nullable', (_req, res) => json(res, { data: null }));
  f.overrides.set('/write', (req, res) => {
    assert.match(req.headers['idempotency-key'], /^[A-Za-z0-9._:-]{3,255}$/u);
    json(res, { data: { value: 'written', kind: 's' } });
  });
  f.overrides.set('/events', (_req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/event-stream' });
    f.responses.add(res);
    res.on('close', () => f.responses.delete(res));
    res.write('data: installed-sse\n\n');
  });
  for (const host of session.hosts) {
    const archive = await auditTarball(path.join(host.root, 'vendor/request.tgz'));
    assert.equal(archive.sha256, session.artifact.sha256);
    assert.ok((await realpath(host.installed)).startsWith((await realpath(host.root)) + path.sep));
    const spec = nestedSpec();
    spec.security = [];
    const write = helperSpec().paths['/write'].post;
    write.tags = ['checks'];
    write.responses[200].content['application/json'].schema = { $ref: '#/components/schemas/Nested' };
    spec.paths['/write'] = { post: write };
    spec.paths['/events'] = {
      get: {
        operationId: 'watch',
        tags: ['checks'],
        responses: {
          200: { description: 'installed stream', content: { 'text/event-stream': { schema: { type: 'string' } } } }
        }
      }
    };
    await writeFile(path.join(host.root, 'capabilities-spec.json'), JSON.stringify(spec, null, 2) + '\n');
    const configFile = path.join(host.root, 'nds-api.config.json');
    const config = JSON.parse(await readFile(configFile, 'utf8'));
    const planned = {
      id: 'capabilities',
      origin: 'backend',
      output: 'src/api/capabilities',
      spec: { type: 'file', path: 'capabilities-spec.json' },
      response: nestedResponse
    };
    const existing = config.sources.find(source => source.id === 'capabilities');
    if (existing) assert.deepEqual(existing, planned, 'Do not overwrite an unexpected fixture configuration');
    else config.sources.push(planned);
    await writeFile(configFile, JSON.stringify(config, null, 2) + '\n');
    const commands = existing
      ? [['exec', 'nds-api', 'generate', '--source', 'capabilities']]
      : [
          ['exec', 'nds-api', 'pull', '--source', 'capabilities'],
          ['exec', 'nds-api', 'apply', '--source', 'capabilities']
        ];
    for (const args of commands) await command(host.root, args, host.logs);
    let usage = await readFile(path.join(root, 'tests/fixtures/cli/usage/nested-projection-usage.ts.txt'), 'utf8');
    usage = usage.replace("'./src/api/factory'", "'./api/factory'").replace('.push.checks', '.capabilities.checks');
    await writeFile(path.join(host.root, 'src/capabilities-usage.ts'), usage);
    const probe = path.join(host.root, 'installed-capabilities-probe.ts');
    await writeFile(probe, await readFile(path.join(root, 'tests/fixtures/host/installed-capabilities-probe.ts.txt')));
    await command(host.root, ['typecheck'], host.logs);
    await command(host.root, ['build'], host.logs);
    const before = f.requests.length,
      beforeWs = f.upgrades.length;
    const execution = await promisify(execFile)(
      process.execPath,
      ['--import', path.join(root, 'node_modules/tsx/dist/loader.mjs'), probe, f.baseURL],
      { cwd: host.root, env: process.env, timeout: 30000, maxBuffer: 1024 * 1024 }
    );
    await writeFile(path.join(host.logs, 'installed-capabilities-probe.txt'), execution.stdout + execution.stderr);
    assert.equal(execution.stderr, '');
    const result = JSON.parse(execution.stdout.trim());
    for (const key of ['projection', 'rawHttp', 'batch', 'idempotencyHeader', 'sse', 'websocket'])
      assert.equal(result[key], true);
    assert.equal(f.requests.length - before, 9);
    assert.equal(f.upgrades.length - beforeWs, 1);
    assert.ok(f.upgrades.at(-1).accepted);
    host.checks.installedCapabilities = true;
    results.push({
      language: host.ts ? 'TS' : 'JS',
      checks: result,
      httpRequests: 9,
      acceptedWebSockets: 1,
      installed: host.installed
    });
  }
  await writeFile(
    path.join(session.directory, 'capabilities-network.json'),
    JSON.stringify(
      {
        // Ticket values and raw query/connection identifiers never enter persistent evidence.
        requests: f.requests.map(({ path, method }) => ({ path, method })),
        upgrades: f.upgrades.map(({ path, accepted, credentialHeader }) => ({ path, accepted, credentialHeader })),
        messageCount: f.messages.length,
        tickets: f.issued.size
      },
      null,
      2
    ) + '\n'
  );
});
session.capabilities = results;
await writeFile(sessionFile, JSON.stringify(session, null, 2) + '\n');
await writeFile(
  path.join(session.directory, 'capabilities.json'),
  JSON.stringify(
    {
      version: session.version,
      sha256: session.artifact.sha256,
      results,
      scope:
        'Prepared independent JS/TS hosts; installed Node22 protocol and compiler evidence only. Browser, HMR/removal recheck, templ and platform remain pending.'
    },
    null,
    2
  ) + '\n'
);
console.log(
  JSON.stringify({
    version: session.version,
    sha256: session.artifact.sha256,
    hosts: results.length,
    scope: 'installed-Node22-partial'
  })
);

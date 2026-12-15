import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { cliFixture } from '../cli/workflow/cli-host-v3.mjs';
import { recoverySpec } from './recovery-spec-v3.mjs';
import { verifyGeneratedUsage } from '../cli/usage/generator-integrity-v3.mjs';
import { sha256 } from '../../../ae/src/cli/foundation/local-files.js';
const execute = promisify(execFile),
  repository = fileURLToPath(new URL('../../../', import.meta.url));
export async function recoveryCliEvidence() {
  return cliFixture(async ({ root, config, writeConfig, invoke, capture }) => {
    for (const [i, source] of config.sources.entries()) {
      source.origin = i ? 'b' : 'a';
      source.grouping = { by: 'single' };
      await writeFile(path.join(root, source.id + '.json'), JSON.stringify(recoverySpec(source.id)));
    }
    await writeConfig();
    for (const command of ['pull', 'apply']) {
      const result = await invoke([command]);
      assert.equal(result.code, 0, result.stderr);
    }
    const before = await capture(),
      types = await verifyGeneratedUsage(root, 'recovery-usage.ts.txt', ['body', 'full']);
    const requests = [],
      servers = [];
    let writes = 0;
    for (const source of ['orders', 'reports']) {
      const server = http.createServer(async (req, res) => {
        const chunks = [];
        for await (const chunk of req) chunks.push(chunk);
        const route = new URL(req.url, 'http://fixture.invalid').pathname;
        res.setHeader('Content-Type', 'application/json');
        if (route === '/fixture-state') {
          res.end(JSON.stringify({ business: requests.filter(r => !r.control).length }));
          return;
        }
        if (route === '/refresh') {
          requests.push({ source, control: true, method: req.method, hadAuthentication: !!req.headers.authorization });
          res.end('{"token":"new-fixture"}');
          return;
        }
        const accepted = req.headers.authorization === 'Bearer new-fixture';
        const body = Buffer.concat(chunks).toString();
        requests.push({
          source,
          route,
          method: req.method,
          accepted,
          body,
          hasIdempotencyKey: !!req.headers['idempotency-key']
        });
        if (!accepted || route.endsWith('/unknown')) {
          res.writeHead(401).end(JSON.stringify({ code: route.endsWith('/unknown') ? 'UNKNOWN' : 'EXPIRED', source }));
          return;
        }
        const amount = body ? JSON.parse(body).amount : 0;
        if (req.method === 'POST') writes++;
        res.end(JSON.stringify({ ok: true, source, amount }));
      });
      await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
      servers.push(server);
    }
    try {
      await writeFile(
        path.join(root, '.nds-api/recovery-call.mjs'),
        await readFile(new URL('recovery-call-v3.mjs.txt', import.meta.url))
      );
      const result = await execute(
        process.execPath,
        [
          '--import',
          pathToFileURL(path.join(repository, 'node_modules/tsx/dist/loader.mjs')).href,
          path.join(root, '.nds-api/recovery-call.mjs'),
          ...servers.map(s => `http://127.0.0.1:${s.address().port}/runtime`)
        ],
        { cwd: root, timeout: 30000, maxBuffer: 2 * 1024 * 1024 }
      );
      const host = JSON.parse(result.stdout);
      assert.equal(host.refreshes, 5);
      assert.equal(requests.length, 18);
      assert.equal(writes, 1);
      assert.equal(requests.filter(r => r.control).length, 5);
      assert.ok(requests.filter(r => r.control).every(r => !r.hadAuthentication));
      assert.deepEqual(await capture(), before);
      const generated = {};
      for (const source of config.sources)
        generated[source.id] = sha256(await readFile(path.join(root, source.output, source.id + '.ts')));
      const manifest = JSON.parse(await readFile(path.join(root, 'src/api/nds-api.manifest.json'), 'utf8'));
      return {
        host,
        requests,
        writes,
        types,
        generated,
        profiles: manifest.profiles,
        formalAndBaselineUnchanged: true,
        scope:
          'Real CLI/Orval/strict TS and source-linked Node22 host with independent refresh Fetch; no new tarball/browser/templ/stream acceptance'
      };
    } finally {
      for (const server of servers) {
        server.closeAllConnections();
        await new Promise(resolve => server.close(resolve));
      }
    }
  });
}

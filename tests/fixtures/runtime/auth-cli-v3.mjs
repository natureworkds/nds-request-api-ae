import assert from 'node:assert/strict';
import { writeFile, readFile } from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import { promisify } from 'node:util';
import { execFile } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { cliFixture } from '../cli/workflow/cli-host-v3.mjs';
import { authSpec } from './auth-spec-v3.mjs';
import { verifyGeneratedUsage } from '../cli/usage/generator-integrity-v3.mjs';
import { sha256 } from '../../../ae/src/cli/foundation/local-files.js';
const execute = promisify(execFile),
  repository = fileURLToPath(new URL('../../../', import.meta.url));
export async function authCliEvidence() {
  return cliFixture(async ({ root, config, writeConfig, invoke, capture }) => {
    for (const [index, source] of config.sources.entries()) {
      source.origin = index ? 'b' : 'a';
      source.grouping = { by: 'single' };
      source.operationPolicy = {
        'GET /named': { auth: { provider: 'operation' } },
        'GET /policy-none': { auth: 'none' }
      };
      await writeFile(path.join(root, source.id + '.json'), JSON.stringify(authSpec(source.id, !index)));
    }
    await writeFile(
      path.join(root, 'shared-auth.json'),
      JSON.stringify({ Bearer: { type: 'http', scheme: 'bearer' } })
    );
    await writeConfig();
    for (const command of ['pull', 'apply']) {
      const result = await invoke([command]);
      assert.equal(result.code, 0, result.stderr);
    }
    const before = await capture();
    const types = await verifyGeneratedUsage(root, 'auth-usage.ts.txt', ['body', 'full']);
    const requests = [],
      servers = [];
    for (const source of ['orders', 'reports']) {
      const server = http.createServer((req, res) => {
        const url = new URL(req.url, 'http://fixture.invalid'),
          route = url.pathname.replace('/runtime', '');
        const authorization = req.headers.authorization,
          key = req.headers['x-fixture-key'],
          query = url.searchParams.get('unusual-credential');
        let valid = false;
        if (['/anonymous', '/policy-none'].includes(route)) valid = !authorization && !key && !query;
        else if (route === '/and') valid = key === 'global-' + source && query === 'global-' + source && !authorization;
        else if (route === '/choice') valid = key === 'global-' + source && !authorization;
        else if (route === '/scope')
          valid = authorization === (source === 'orders' ? 'DPoP ' : 'Bearer ') + 'global-' + source;
        else if (route === '/named')
          valid = ['named', 'single'].some(role => authorization === 'Bearer ' + role + '-' + source);
        else if (route === '/secure')
          valid = ['global', 'single', 'manual'].some(role => authorization === 'Bearer ' + role + '-' + source);
        requests.push({
          source,
          path: url.pathname,
          method: req.method,
          authorized: valid,
          authScheme: authorization?.split(' ')[0] ?? null,
          hasHeaderKey: !!key,
          hasQueryKey: !!query
        });
        res.setHeader('Content-Type', 'application/json');
        if (!valid || req.headers['x-force-reject']) {
          res.writeHead(401).end(JSON.stringify({ code: 'AUTH_FAILED' }));
          return;
        }
        res.end(JSON.stringify({ ok: true, source }));
      });
      await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
      servers.push(server);
    }
    try {
      await writeFile(
        path.join(root, '.nds-api/auth-call.mjs'),
        await readFile(new URL('auth-call-v3.mjs.txt', import.meta.url))
      );
      const called = await execute(
        process.execPath,
        [
          '--import',
          pathToFileURL(path.join(repository, 'node_modules/tsx/dist/loader.mjs')).href,
          path.join(root, '.nds-api/auth-call.mjs'),
          ...servers.map(server => `http://127.0.0.1:${server.address().port}/runtime`)
        ],
        { cwd: root, timeout: 30000, maxBuffer: 2 * 1024 * 1024 }
      );
      const evidence = JSON.parse(called.stdout);
      assert.equal(requests.length, 24);
      assert.ok(requests.every(row => row.authorized));
      assert.deepEqual(await capture(), before);
      const generated = {};
      const adopted = {};
      for (const id of ['orders', 'reports'])
        generated[id] = sha256(await readFile(path.join(root, 'src/api', id, id + '.ts')));
      for (const id of ['orders', 'reports']) {
        const meta = JSON.parse(await readFile(path.join(root, '.nds-api/baseline', id, 'meta.json'), 'utf8'));
        adopted[id] = {
          specSha256: meta.specSha256,
          sourceSha256: meta.sourceSha256,
          generationInputsSha256: meta.generationInputsSha256
        };
      }
      const manifest = JSON.parse(await readFile(path.join(root, 'src/api/nds-api.manifest.json'), 'utf8'));
      return {
        types,
        requests,
        ...evidence,
        generated,
        adopted,
        profiles: manifest.profiles,
        formalAndBaselineUnchanged: true,
        scope: 'source-linked Node22 hosts; no browser cookie/recovery/tarball/templ acceptance'
      };
    } finally {
      for (const server of servers) {
        server.closeAllConnections();
        await new Promise(resolve => server.close(resolve));
      }
    }
  });
}

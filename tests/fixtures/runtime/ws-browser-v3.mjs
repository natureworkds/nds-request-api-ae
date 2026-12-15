import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { withWs, deferred } from './ws-runtime-v3.mjs';
import { streamProject, repository } from './stream-generated-v3.mjs';
import { wsHostSpec } from './ws-generated-v3.mjs';

// Interactive loopback verification fixture. No Playwright API or installed-candidate claim.
const require = createRequire(new URL('../../../playground/package.json', import.meta.url));
const quasar = require.resolve('@quasar/app-vite/package.json');
const { createServer } = await import(pathToFileURL(createRequire(quasar).resolve('vite')).href);
const evidence = path.join(repository, '.workbuddy/rebuild-ws-v3/browser-evidence.json');
await withWs(async f => {
  const project = await streamProject(wsHostSpec()),
    stop = deferred();
  let vite;
  try {
    await project.generate();
    const stats = () => ({
      requests: f.requests.filter(x => !['/stats', '/results', '/stop'].includes(x.path)).length,
      expiredRequests: f.requests.filter(
        x => ['/http', '/events', '/expired'].includes(x.path) && x.credential === 'old'
      ).length,
      issued: f.issued.size,
      accepted: f.upgrades.filter(x => x.accepted).length,
      rejected: f.upgrades.filter(x => !x.accepted).length,
      sockets: f.sockets.size,
      sse: f.responses.size,
      allQueriesTicketOnly: f.upgrades.every(x => x.keys.join(',') === 'ticket,connectionId' && !x.credentialHeader)
    });
    f.overrides.set('/stats', (req, res) =>
      res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(stats()))
    );
    f.overrides.set('/results', async (req, res, entry) => {
      await writeFile(evidence, JSON.stringify(entry.body, null, 2) + '\n');
      res.end('{}');
    });
    f.overrides.set('/stop', (req, res) => {
      res.end('{}');
      stop.resolve();
    });
    const source = await readFile(new URL('./ws-browser-v3.html', import.meta.url), 'utf8');
    await writeFile(
      path.join(project.root, 'index.html'),
      source
        .replaceAll('__SDK_ROOT__', '/@fs/' + path.join(repository, 'ae/dist/client'))
        .replaceAll('__API_FACTORY__', '/@fs/' + path.join(project.root, 'src/api/factory.ts'))
        .replaceAll('__PROTOCOL_BASE__', f.baseURL)
    );
    vite = await createServer({
      root: project.root,
      configFile: false,
      server: { host: '127.0.0.1', port: 0, hmr: false, fs: { allow: [repository, project.root] } }
    });
    await vite.listen();
    const result = { url: vite.resolvedUrls.local[0], protocolBase: f.baseURL, evidence };
    await writeFile(
      path.join(repository, '.workbuddy/rebuild-ws-v3/browser-server.json'),
      JSON.stringify(result, null, 2) + '\n'
    );
    process.stdout.write(JSON.stringify(result) + '\n');
    process.once('SIGINT', () => stop.resolve());
    await stop.promise;
  } finally {
    await vite?.close();
    await project.dispose();
  }
});

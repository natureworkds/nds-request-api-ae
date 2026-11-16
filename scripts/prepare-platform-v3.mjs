import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile, copyFile, realpath } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { root } from './distribution/process.mjs';
import { command } from './distribution/rebuild-process.mjs';
import { createRebuildHost } from './distribution/rebuild-host.mjs';
import { auditTarball } from './distribution/audit.mjs';
import { entryRuntimeSpec } from '../tests/fixtures/entry-runtime-spec-v3.mjs';
assert.equal(process.versions.node, '22.22.2');
const base = path.join(root, '.workbuddy/platform-alpha8-20261116');
async function configureCsp(host) {
  const file = path.join(host, 'src-ssr/server.ts');
  const source = await readFile(file, 'utf8');
  if (source.includes('connectSrc:')) return;
  assert.ok(source.includes('app.use(helmet());'));
  await writeFile(
    file,
    source.replace(
      'app.use(helmet());',
      `app.use(helmet({contentSecurityPolicy:{directives:{connectSrc:["'self'",'http://127.0.0.1:9560','http://127.0.0.1:9561','ws://127.0.0.1:9560'],upgradeInsecureRequests:null}}}));`
    )
  );
}
async function productionDependencies(host) {
  const r = await command(
    path.join(host, 'dist/ssr'),
    ['install', '--prod', '--no-frozen-lockfile'],
    path.join(base, 'logs')
  );
  return { code: r.code, file: r.file };
}
if (process.argv.includes('--production-deps')) {
  const file = path.join(base, 'prepare.json');
  const p = JSON.parse(await readFile(file, 'utf8'));
  p.productionDependencies = await productionDependencies(p.host);
  await writeFile(file, JSON.stringify(p, null, 2) + '\n');
  process.exit(0);
}
if (process.argv.includes('--rebuild')) {
  const file = path.join(base, 'prepare.json');
  const p = JSON.parse(await readFile(file, 'utf8'));
  await configureCsp(p.host);
  p.rebuild = [];
  for (const args of [['typecheck'], ['exec', 'quasar', 'build', '-m', 'ssr']]) {
    const r = await command(p.host, args, path.join(base, 'logs'));
    p.rebuild.push({ args, code: r.code, file: r.file });
  }
  p.productionDependencies = await productionDependencies(p.host);
  await writeFile(file, JSON.stringify(p, null, 2) + '\n');
  process.exit(0);
}
await mkdir(base);
const state = JSON.parse(await readFile(path.join(root, '.workbuddy/install-v3/session.json'), 'utf8'));
const artifact = await auditTarball(state.artifact.file, [
  'dist/client/runtime.js',
  'dist/client/quasar-boot.js',
  'dist/client/core/state.js'
]);
assert.equal(artifact.sha256, '64d10ecb4776d363a10308613d741537810850e276d4b5a92689400e597e1499');
const host = path.join(base, 'SSR host with spaces'),
  logs = path.join(base, 'logs');
await createRebuildHost(host, artifact.file, true, 9570, 9560);
const commands = [];
const run = async args => {
  const r = await command(host, args, logs);
  commands.push({ args, code: r.code, file: r.file });
};
await run(['install', '--no-frozen-lockfile']);
await run(['exec', 'quasar', 'mode', 'add', 'ssr', '--webserver', 'express']);
await configureCsp(host);
await run(['exec', 'quasar', 'ext', 'invoke', 'nds-request-api']);
await writeFile(path.join(host, 'api-spec.json'), JSON.stringify(entryRuntimeSpec(), null, 2) + '\n');
await run(['exec', 'nds-api', 'pull']);
await run(['exec', 'nds-api', 'apply']);
await writeFile(
  path.join(host, 'src/router/index.ts'),
  `import {defineRouter} from '#q-app';
import {createRouter,createMemoryHistory,createWebHistory} from 'vue-router';
export default defineRouter(()=>createRouter({history:import.meta.env.SSR?createMemoryHistory():createWebHistory(),routes:[{path:'/',component:()=>import('../pages/Home.vue')}]}));\n`
);
await copyFile(path.join(root, 'tests/fixtures/platform-client-v3.ts.txt'), path.join(host, 'src/platform-client.ts'));
await copyFile(path.join(root, 'tests/fixtures/platform-page-v3.vue'), path.join(host, 'src/pages/Home.vue'));
await writeFile(
  path.join(host, 'src/nds-request.config.ts'),
  `import {defineNdsRequestConfig} from 'quasar-app-extension-nds-request-api/quasar';
import {createBearerAuthProvider} from 'quasar-app-extension-nds-request-api/auth';
import {metrics} from './platform-client';
export default defineNdsRequestConfig({configure(){
 if(typeof window==='undefined')throw new Error('Server read client config');metrics.configure++;
 return {origins:[{tag:'backend',baseURL:'http://127.0.0.1:9560/runtime/'}],auth:{inheritOrigins:['backend'],fallback:{type:'http',scheme:'bearer'},provider:createBearerAuthProvider({readSnapshot(){if(typeof window==='undefined')throw new Error('Server read credentials');metrics.credentials++;return {token:'synthetic-global'};}})}};
}});\n`
);
await run(['exec', 'quasar', 'prepare']);
await run(['typecheck']);
await run(['exec', 'quasar', 'build', '-m', 'ssr']);
const deployed = await productionDependencies(host);
const installed = await realpath(path.join(host, 'node_modules/quasar-app-extension-nds-request-api'));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
for (const [f, h] of Object.entries(artifact.hashes)) assert.equal(hash(await readFile(path.join(installed, f))), h);
const profile = {
  output: '.workbuddy/platform-alpha8-20261116',
  controlPort: 9561,
  streamPressure: true,
  clientOrigin: 'http://127.0.0.1:9570'
};
await writeFile(path.join(base, 'protocol.json'), JSON.stringify(profile, null, 2) + '\n');
await writeFile(
  path.join(base, 'prepare.json'),
  JSON.stringify(
    {
      date: '2026-11-16',
      node: process.version,
      artifact,
      host,
      installed,
      commands,
      productionDependencies: deployed,
      lock: hash(await readFile(path.join(host, 'pnpm-lock.yaml')))
    },
    null,
    2
  ) + '\n'
);
console.log(JSON.stringify({ host, sha256: artifact.sha256, commands: commands.length }));

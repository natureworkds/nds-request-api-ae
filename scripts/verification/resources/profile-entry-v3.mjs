import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile, symlink } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { gzipSync, brotliCompressSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { auditTarball } from '../../distribution/audit.mjs';

// Explicit host path; no package install, source adoption, or SDK lazy export.
assert.equal(process.versions.node, '22.22.2');
const host = path.resolve(process.argv[2]);
const root = path.resolve(import.meta.dirname, '../../..');
const dataset = process.argv[3]
  ? JSON.parse(await readFile(path.resolve(process.argv[3]), 'utf8'))
  : {
      output: '.workbuddy/dev16-20261109',
      sourceId: 'ruoyi',
      group: 'default',
      operation: 'getCaptcha',
      description: 'Existing generated demo(3)/ruoyi(2), not full service',
      orders: [['demo', 'ruoyi']]
    };
for (const key of ['sourceId', 'group', 'operation']) assert.match(dataset[key], /^[a-zA-Z_$][\w$]*$/u);
const base = path.resolve(root, dataset.output);
assert.ok(base.startsWith(path.join(root, '.workbuddy') + path.sep));
assert.ok(
  dataset.orders.every(
    order => order.length === 2 && new Set(order).size === 2 && order.every(id => ['demo', 'ruoyi'].includes(id))
  )
);
const full = dataset.sourceId;
const lazySelect =
  dataset.loader === 'isolated'
    ? `const loaders={demo:()=>import('./api/demo/index').then(m=>m.demo),ruoyi:()=>import('./api/${full}/index').then(m=>m.${full})};
const cache=new Map();const select=id=>{if(!cache.has(id))cache.set(id,loaders[id]());return cache.get(id)};`
    : `const cache=new Map();const select=id=>{if(!cache.has(id))cache.set(id,id==='demo'?import('./api/demo/index').then(m=>m.demo):import('./api/${full}/index').then(m=>m.${full}));return cache.get(id)};`;
const candidate = dataset.candidate ?? {
  tarball: 'vendor/nds-request-api-3.0.0-alpha.7.tgz',
  sha256: 'bcb193e88e369fad6a0bce87ea2ba466a6c74c7270926b0c5cc521efba0a5328'
};
assert.match(candidate.tarball, /^vendor\/[a-zA-Z0-9._-]+\.tgz$/u);
const artifact = await auditTarball(path.join(host, candidate.tarball));
const { sha256 } = artifact;
assert.equal(sha256, candidate.sha256);
const { build } = await import(pathToFileURL(path.join(host, 'node_modules/vite/dist/node/index.js')).href);
const common = `import {initNdsRequest} from 'quasar-app-extension-nds-request-api';
await initNdsRequest({origins:[{tag:'api',baseURL:'/api/',auth:'none'},{tag:'ruoyi',baseURL:'/ruoyi/',auth:'none'}]});
document.querySelector('#status').textContent='ready';
`;
const actions = `for(const id of ['demo','ruoyi'])document.getElementById(id).onclick=async()=>{try{
const client=await select(id);const value=id==='demo'?await client.example.getEcho({label:'profile'}):await client.${dataset.group}.${dataset.operation}();
document.querySelector('#result').textContent=JSON.stringify({source:id,body:value});
}catch(error){document.querySelector('#result').textContent=String(error);}};`;
const entries = {
  baseline: common,
  static: `import {api} from './api/index';\n${common}\nconst select=async id=>id==='demo'?api.demo:api.${full};\n${actions}`,
  source: `import {demo} from './api/demo/index';\n${common}\nconst select=async id=>id==='demo'?demo:(await import('./api/${full}/index')).${full};\n${actions}`,
  lazy: `${common}\n${lazySelect}\n${actions}`
};
const results = {};
for (const [name, source] of Object.entries(entries)) {
  const directory = path.join(base, name);
  await mkdir(directory, { recursive: true });
  for (const [target, destination] of [
    [path.join(host, 'node_modules'), 'node_modules'],
    [path.join(host, 'src/api'), 'api']
  ]) {
    await symlink(target, path.join(directory, destination), 'dir').catch(error => {
      if (error.code !== 'EEXIST') throw error;
    });
  }
  await writeFile(
    path.join(directory, 'index.html'),
    `<html><body><p id="status">loading</p><button id="demo">demo</button><button id="ruoyi">ruoyi</button><pre id="result"></pre><script>window.profileOrders=${JSON.stringify(dataset.orders)}</script><script type="module" src="/entry.ts"></script></body></html>`
  );
  await writeFile(path.join(directory, 'entry.ts'), source);
  let chunks = [];
  await build({
    root: directory,
    configFile: false,
    logLevel: 'warn',
    build: { target: 'es2022', minify: true, manifest: true },
    plugins: [
      {
        name: 'measure-production-chunks',
        generateBundle(_options, bundle) {
          chunks = Object.values(bundle)
            .filter(item => item.type === 'chunk')
            .map(item => ({
              file: item.fileName,
              entry: item.isEntry,
              imports: item.imports,
              dynamicImports: item.dynamicImports,
              bytes: Buffer.byteLength(item.code),
              gzip: gzipSync(item.code).length,
              brotli: brotliCompressSync(item.code).length,
              modules: Object.keys(item.modules).map(file => file.replaceAll(host, '<HOST>'))
            }));
        }
      }
    ]
  });
  // Vite may finalize preload helpers after generateBundle; measure shipped bytes.
  for (const chunk of chunks) {
    const bytes = await readFile(path.join(directory, 'dist', chunk.file));
    chunk.bytes = bytes.length;
    chunk.gzip = gzipSync(bytes).length;
    chunk.brotli = brotliCompressSync(bytes).length;
    chunk.sha256 = createHash('sha256').update(bytes).digest('hex');
  }
  const closure = new Set();
  const visit = file => {
    if (closure.has(file)) return;
    closure.add(file);
    for (const child of chunks.find(chunk => chunk.file === file)?.imports ?? []) visit(child);
  };
  for (const chunk of chunks.filter(chunk => chunk.entry)) visit(chunk.file);
  results[name] = {
    chunks,
    initial: Object.fromEntries(
      ['bytes', 'gzip', 'brotli'].map(key => [
        key,
        chunks.filter(chunk => closure.has(chunk.file)).reduce((sum, chunk) => sum + chunk[key], 0)
      ])
    ),
    total: Object.fromEntries(
      ['bytes', 'gzip', 'brotli'].map(key => [key, chunks.reduce((sum, chunk) => sum + chunk[key], 0)])
    ),
    sourceSha256: createHash('sha256').update(source).digest('hex')
  };
}
const record = {
  version: 1,
  date: dataset.date ?? '2026-11-09',
  sha256,
  datasetConfig: dataset,
  toolchain: {
    node: process.version,
    vite: JSON.parse(await readFile(path.join(host, 'node_modules/vite/package.json'), 'utf8')).version
  },
  dataset: dataset.description,
  results,
  scope:
    'Production size/import graph only. Browser evidence is recorded separately. No SDK lazy export or default change.'
};
await writeFile(path.join(base, 'results.json'), JSON.stringify(record, null, 2) + '\n');
console.log(
  JSON.stringify(
    Object.fromEntries(
      Object.entries(results).map(([key, value]) => [key, { initial: value.initial, total: value.total }])
    )
  )
);

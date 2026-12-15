import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { root } from './process.mjs';
export async function createFixture(host, tarball, version) {
  await cp(path.join(root, 'playground'), host, {
    recursive: true,
    filter: file => !['node_modules', '.quasar', 'dist', '.workbuddy'].includes(path.basename(file))
  });
  const file = path.join(host, 'package.json');
  const pkg = JSON.parse(await readFile(file, 'utf8'));
  const versions = { '@quasar/extras': '2.1.0', quasar: '2.35.0', vue: '3.5.34', '@quasar/app-vite': '3.10.2' };
  for (const field of ['dependencies', 'devDependencies'])
    for (const [name, value] of Object.entries(pkg[field] ?? {}))
      if (value === 'catalog:') pkg[field][name] = versions[name];
  await mkdir(path.join(host, 'vendor'), { recursive: true });
  await cp(tarball, path.join(host, 'vendor/request.tgz'));
  pkg.devDependencies['quasar-app-extension-nds-request-api'] = 'file:vendor/request.tgz';
  pkg.devDependencies.sass = '1.99.0';
  pkg.devDependencies.typescript = '6.0.3';
  pkg.devDependencies['vue-tsc'] = '3.2.8';
  pkg.scripts = { ...pkg.scripts, prepare: 'quasar prepare --silent', typecheck: 'vue-tsc --noEmit' };
  pkg.packageManager = 'pnpm@10.29.2';
  await writeFile(file, JSON.stringify(pkg, null, 2) + '\n');
  await cp(path.join(root, 'patches'), path.join(host, 'patches'), { recursive: true });
  await writeFile(
    path.join(host, 'pnpm-workspace.yaml'),
    "packages: []\npatchedDependencies:\n  '@quasar/app-vite@3.10.2': patches/@quasar__app-vite@3.10.2.patch\nonlyBuiltDependencies:\n  - '@parcel/watcher'\n  - esbuild\n  - lightningcss\n  - rolldown\n"
  );
  await writeFile(path.join(host, '.npmrc'), 'registry=https://registry.npmjs.org/\n');
  await cp(path.join(root, 'tests/fixtures/runtime/runtime-page.vue'), path.join(host, 'src/pages/index/(index).vue'));
  await writeFile(
    path.join(host, 'quasar.config.ts'),
    "import {defineConfig} from '#q-app';\nexport default defineConfig(()=>({boot:[],css:['app.scss'],extras:[],build:{filenameBasedRouting:true,vueRouterMode:'history',typescript:{strict:true,vueShim:true}},devServer:{open:false,host:'127.0.0.1',port:9530,proxy:{'/protocol':{target:'http://127.0.0.1:9531',changeOrigin:true,ws:true,rewrite:path=>path.replace(/^\\/protocol/,'')}}}}));\n"
  );
  const html = path.join(host, 'index.html');
  await writeFile(
    html,
    (await readFile(html, 'utf8')).replace("connect-src 'self'", "connect-src 'self' ws://127.0.0.1:9530")
  );
  await mkdir(path.join(host, 'scripts'), { recursive: true });
  await writeFile(
    path.join(host, 'scripts/verify-runtime.mjs'),
    "import assert from 'node:assert/strict';\nimport {fileURLToPath} from 'node:url';\nimport path from 'node:path';\nconst root=process.cwd();\nfor(const name of ['quasar-app-extension-nds-request-api','quasar-app-extension-nds-request-api/core','quasar-app-extension-nds-request-api/sse','quasar-app-extension-nds-request-api/ws']){\n const url=import.meta.resolve(name);assert(fileURLToPath(url).startsWith(path.join(root,'node_modules')+path.sep));await import(name);\n}\nconst sdk=await import('quasar-app-extension-nds-request-api');assert.equal(sdk.runtimeVersion," +
      JSON.stringify(version) +
      ");\nconst api=new sdk.NdsAPI({origins:[{tag:'api',baseURL:'http://127.0.0.1:9531/'}]});assert.equal(api.getActiveCount(),0);assert.equal(typeof sdk.createHttp(api).get,'function');api.destroy();\nconsole.log('Own tarball ESM root/core/sse/ws and runtime version verified');\n"
  );
}
const kept = [
  'quasar.config.ts',
  'index.html',
  'src/pages/index/(index).vue',
  'scripts/verify-runtime.mjs',
  'public/user-kept.txt'
];
export async function hashes(host) {
  return Object.fromEntries(
    await Promise.all(
      kept.map(async file => [
        file,
        createHash('sha256')
          .update(await readFile(path.join(host, file)))
          .digest('hex')
      ])
    )
  );
}

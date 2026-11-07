import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { root } from './distribution/process.mjs';
import { setupSource } from './distribution/rebuild-host.mjs';
const state = JSON.parse(await readFile(path.join(root, '.workbuddy/install-v3/session.json'), 'utf8'));
const [kind, version] = process.argv.slice(2);
assert.ok(['ts', 'js'].includes(kind));
assert.ok(['v1', 'v2', 'v3', 'slow', 'manual', 'manual-touch'].includes(version));
const host = state.hosts.find(h => h.ts === (kind === 'ts'));
if (version.startsWith('manual')) {
  await writeFile(
    host.configFile,
    "import {defineNdsRequestConfig} from 'quasar-app-extension-nds-request-api/quasar';\nexport default defineNdsRequestConfig({mode:'manual'});\n" +
      (version === 'manual-touch' ? '// edited declaration; borrowed default stays owned by host\n' : '')
  );
  if (version === 'manual') {
    await writeFile(
      path.join(host.root, 'src/boot/manual.js'),
      `import {initNdsRequest,getNdsRequest,destroyNdsRequest} from 'quasar-app-extension-nds-request-api';
export default async ({app})=>{const instance=await initNdsRequest({origins:[{tag:'backend',baseURL:'/protocol/manual'}]});
const release=()=>{try{if(getNdsRequest()===instance)destroyNdsRequest();else instance.destroy();}catch{instance.destroy();}};
app.onUnmount(release);if(import.meta.hot)import.meta.hot.dispose(release);};\n`
    );
    const conf = path.join(host.root, 'quasar.config.' + (host.ts ? 'ts' : 'js'));
    await writeFile(conf, (await readFile(conf, 'utf8')).replace('boot:[]', "boot:['manual']"));
  }
} else await writeFile(host.configFile, setupSource(host.ts, version));
console.log(JSON.stringify({ kind, version, configuration: host.configFile }));

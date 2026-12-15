import { mkdir, writeFile, cp } from 'node:fs/promises';
import path from 'node:path';
import { root } from './process.mjs';
import { gitTextRules } from '../../tests/fixtures/cli/workflow/git-text-v3.mjs';

export async function createRebuildHost(host, tarball, ts, devPort, backendPort) {
  await mkdir(path.join(host, 'vendor'), { recursive: true });
  await cp(tarball, path.join(host, 'vendor/request.tgz'));
  const pkg = {
    name: ts ? 'nds-independent-ts' : 'nds-independent-js',
    version: '1.0.0',
    private: true,
    type: 'module',
    imports: { '#q-app': '@quasar/app-vite' },
    packageManager: 'pnpm@10.29.2',
    scripts: {
      prepare: 'quasar prepare --silent',
      build: 'quasar build',
      typecheck: `vue-tsc --noEmit -p ${ts ? 'tsconfig' : 'jsconfig'}.json`
    },
    dependencies: { quasar: '2.35.0', vue: '3.5.34', 'vue-router': '5.0.7' },
    devDependencies: {
      '@quasar/app-vite': '3.10.2',
      'quasar-app-extension-nds-request-api': 'file:vendor/request.tgz',
      sass: '1.99.0',
      typescript: '6.0.3',
      'vue-tsc': '3.2.8',
      '@types/node': '22.20.5'
    }
  };
  await writeFile(path.join(host, 'package.json'), JSON.stringify(pkg, null, 2) + '\n');
  await cp(path.join(root, 'patches'), path.join(host, 'patches'), { recursive: true });
  await writeFile(
    path.join(host, 'pnpm-workspace.yaml'),
    "packages: []\npatchedDependencies:\n  '@quasar/app-vite@3.10.2': patches/@quasar__app-vite@3.10.2.patch\nonlyBuiltDependencies:\n  - '@parcel/watcher'\n  - esbuild\n  - lightningcss\n  - rolldown\n"
  );
  await writeFile(path.join(host, 'quasar.extensions.json'), '{"nds-request-api":{}}\n');
  await writeFile(path.join(host, '.gitattributes'), gitTextRules);
  await writeFile(
    path.join(host, `${ts ? 'tsconfig' : 'jsconfig'}.json`),
    JSON.stringify(
      {
        extends: './.quasar/tsconfig.json',
        compilerOptions: { strict: true, allowJs: true, checkJs: false, skipLibCheck: true }
      },
      null,
      2
    )
  );
  await writeFile(
    path.join(host, 'quasar.config.' + (ts ? 'ts' : 'js')),
    `import {defineConfig} from '#q-app';
export default defineConfig(()=>({boot:[],css:[],extras:[],build:{vueRouterMode:'history',typescript:{strict:true,vueShim:true}},devServer:{open:false,host:'127.0.0.1',port:${devPort},proxy:{'/protocol':{target:'http://127.0.0.1:${backendPort}',changeOrigin:true,rewrite:p=>p.replace(/^\\/protocol/,'')}}}}));
`
  );
  for (const dir of ['src/router', 'src/pages', 'src/boot', 'public'])
    await mkdir(path.join(host, dir), { recursive: true });
  await writeFile(
    path.join(host, 'index.html'),
    '<!doctype html><html><head><meta charset="utf-8"><title>NDS install verification</title><link rel="icon" href="data:,"></head><body><!-- quasar:entry-point --></body></html>\n'
  );
  await writeFile(path.join(host, 'src/App.vue'), '<template><router-view /></template>\n');
  await writeFile(
    path.join(host, 'src/router/index.' + (ts ? 'ts' : 'js')),
    "import {defineRouter} from '#q-app';\nimport {createRouter,createWebHistory} from 'vue-router';\nexport default defineRouter(()=>createRouter({history:createWebHistory(),routes:[{path:'/',component:()=>import('../pages/Home.vue')}]}));\n"
  );
  await writeFile(path.join(host, 'src/pages/Home.vue'), pageSource);
  const responseSchema = { type: 'object', required: ['value'], properties: { value: { type: 'string' } } };
  const response = { description: 'ok', content: { 'application/json': { schema: responseSchema } } };
  const operation = { operationId: 'read', security: [], responses: { 200: response } };
  const spec = {
    openapi: '3.1.0',
    info: { title: 'Installed boot fixture', version: '1' },
    paths: { '/read': { get: operation } }
  };
  await writeFile(path.join(host, 'api-spec.json'), JSON.stringify(spec));
  await writeFile(
    path.join(host, 'nds-api.config.json'),
    JSON.stringify(
      {
        version: 1,
        sources: [
          {
            id: 'sample',
            origin: 'backend',
            spec: { type: 'file', path: 'api-spec.json' },
            output: 'src/api/sample',
            grouping: { by: 'single' }
          }
        ]
      },
      null,
      2
    )
  );
  await writeFile(path.join(host, 'public/user-kept.txt'), 'User-owned fixture; never removed by the extension.\n');
}
export function setupSource(ts, version = 'v1') {
  return `import {defineNdsRequestConfig} from 'quasar-app-extension-nds-request-api/quasar';
export default defineNdsRequestConfig({async configure(ctx){
  if(!ctx.app||!ctx.router||!ctx.signal)throw new Error('Missing real boot context');
  window.dispatchEvent(new CustomEvent('fixture-configuring',{detail:'${version}'}));
  ${version === 'slow' ? "await new Promise(resolve=>window.addEventListener('fixture-finish-slow',resolve,{once:true}));" : ''}
  return {origins:[{tag:'backend',baseURL:'/protocol/${version}'}]};
}});
`;
}
export const pageSource = `<script setup>
import {ref,onUnmounted} from 'vue';
import {api} from '../api';
import {createGeneratedApi} from '../api/factory';
import {getNdsRequest,getNdsRequestState,createNdsAPI,ApiError} from 'quasar-app-extension-nds-request-api';
const result=ref('idle'),state=ref(getNdsRequestState()),owned=ref(''),isolated=ref('absent'),error=ref(''),previous=ref('none'),configuring=ref('initial');
let other,lastDefault;
const configuringListener=event=>configuring.value=event.detail;window.addEventListener('fixture-configuring',configuringListener);
function refresh(){state.value=getNdsRequestState();try{const current=getNdsRequest();if(lastDefault&&current!==lastDefault)previous.value=lastDefault.state;lastDefault=current;owned.value=current.id;}catch{owned.value='none';}}
async function read(){try{result.value=(await api.sample.default.read()).value;error.value='';}catch(e){error.value=ApiError.is(e)?e.errorCode:'unknown';}refresh();}
async function separate(){other?.destroy();other=await createNdsAPI({origins:[{tag:'backend',baseURL:'/protocol/isolated'}]});isolated.value=(await createGeneratedApi(other).sample.default.read()).value;refresh();}
function destroy(){getNdsRequest().destroy();refresh();}
function releaseSlow(){window.dispatchEvent(new CustomEvent('fixture-finish-slow'));}
async function readOther(){try{isolated.value=(await createGeneratedApi(other).sample.default.read()).value;}catch(e){error.value=ApiError.is(e)?e.errorCode:'unknown';}}
onUnmounted(()=>{other?.destroy();window.removeEventListener('fixture-configuring',configuringListener);});refresh();
</script>
<template><main><h1>NDS installed SDK</h1><p data-testid="state">{{state}}</p><p data-testid="instance">{{owned}}</p><p data-testid="previous">{{previous}}</p><p data-testid="configuring">{{configuring}}</p><p data-testid="result">{{result}}</p><p data-testid="isolated">{{isolated}}</p><p data-testid="error">{{error}}</p><button @click="read">Read generated API</button><button @click="refresh">Inspect instance</button><button @click="separate">Create isolated instance</button><button @click="destroy">Destroy default</button><button @click="readOther">Read isolated API</button><button @click="releaseSlow">Release slow configure</button></main></template>
`;

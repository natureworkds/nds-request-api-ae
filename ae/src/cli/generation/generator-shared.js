import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { generatedHeader as header } from '../model/generated-layout.js';
const sdk = 'quasar-app-extension-nds-request-api';
/** @param {string} from @param {string} to */
export const relativeImport = (from, to) => {
  const value = path.posix.relative(path.posix.dirname(from), to).replace(/\.ts$/u, '');
  return value.startsWith('.') ? value : './' + value;
};
/** Only compose explicitly supplied actual source facts; never load config, source or baseline N.
 * @param {{source:{id:string,output:string},sourceKey:string}[]} generated @param {string} stageRoot
 */
export async function writeSharedEntries(generated, stageRoot) {
  await mkdir(path.join(stageRoot, 'src/api'), { recursive: true });
  const sources = JSON.stringify(generated.map(item => item.source.id));
  const imports = generated
    .map(
      (item, index) =>
        `import {${item.sourceKey} as source${index}} from ${JSON.stringify(relativeImport('src/api/index.ts', path.posix.join(item.source.output, 'index.ts')))};`
    )
    .join('\n');
  const factoryImports = generated
    .map(
      (item, index) =>
        `import {createSourceApi as createSource${index}} from ${JSON.stringify(relativeImport('src/api/factory.ts', path.posix.join(item.source.output, 'index.ts')))};`
    )
    .join('\n');
  await writeFile(
    path.join(stageRoot, 'src/api/index.ts'),
    `${header}import {frozenRecord} from './bind';\n${imports}\nexport const $sources=Object.freeze(${sources} as const);\nexport const api=frozenRecord({${generated.map((item, index) => `${JSON.stringify(item.sourceKey)}:source${index}`).join(',')},$sources});\n`
  );
  await writeFile(
    path.join(stageRoot, 'src/api/factory.ts'),
    `${header}import {createHttp} from '${sdk}';\nimport type {NdsAPI} from '${sdk}';\nimport {frozenRecord} from './bind';\n${factoryImports}\nexport function createGeneratedApi(instance:NdsAPI){createHttp(instance);return frozenRecord({${generated.map((item, index) => `${item.sourceKey}:createSource${index}(instance)`).join(',')},$sources:Object.freeze(${sources} as const)});}\nexport type GeneratedApi=ReturnType<typeof createGeneratedApi>;\n`
  );
}

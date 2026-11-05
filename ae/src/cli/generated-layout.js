/** One Node-side owner for generated file roles; this is not a runtime registry. */
export const manifestPath = 'src/api/nds-api.manifest.json';
export const sharedFileKinds = Object.freeze({
  'src/api/bind.ts': 'binding',
  'src/api/index.ts': 'root-entry',
  'src/api/factory.ts': 'factory'
});
/** @param {{id:string,output:string}} source @returns {Record<string,import('./manifest-types.js').GeneratedFile['kind']>} */
export const sourceFileKinds = source => ({
  [`${source.output}/${source.id}.ts`]: 'orval-client',
  [`${source.output}/mutator.ts`]: 'mutator',
  [`${source.output}/index.ts`]: 'source-entry'
});

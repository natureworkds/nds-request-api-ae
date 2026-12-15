import assert from 'node:assert/strict';

// Older candidates keep their own archive contract. Never infer layout from file presence.
const flat = version => /^3\.0\.0-(?:alpha\.\d+|rc\.1)$/u.test(version);
const locations = {
  'generator.js': 'generation',
  'comparison-view.js': 'comparison',
  'client-type-surface.js': 'analysis/client',
  'client-type-compare.js': 'analysis/client',
  'client-type-probes.js': 'analysis/client',
  'client-type-report.js': 'reports'
};

/** Historical verification commands refer to logical modules by their original names. */
export function auditedPath(version, path) {
  if (flat(version) || !path.startsWith('src/cli/')) return path;
  const name = path.slice('src/cli/'.length);
  return Object.hasOwn(locations, name) ? 'src/cli/' + locations[name] + '/' + name : path;
}

export function checkCliLayout(pkg, entries) {
  if (flat(pkg.version)) return;
  assert.equal(pkg.bin?.['nds-api'], 'src/cli/bin.js');
  const prefix = 'package/src/cli/';
  const required = [
    'bin.js',
    'vendor-types.d.ts',
    'commands/runner.js',
    'commands/command-coordinator.js',
    'generation/generator.js',
    'analysis/host/host-impact-worker.js',
    'analysis/client/client-type-worker.js',
    'profiles/source-hash.js',
    'sources/custom/custom-definition.schema.json',
    'sources/response.schema.json',
    'reports/change-report.schema.json',
    ...['bind', 'invocation', 'stream', 'serialize', 'parameters', 'body', 'projection'].map(
      name => 'generation/templates/' + name + '.template.ts.txt'
    )
  ];
  for (const file of required) assert(entries.has(prefix + file), 'Missing published CLI file ' + file);
  for (const file of entries.keys()) {
    if (!file.startsWith(prefix)) continue;
    const name = file.slice(prefix.length);
    assert(name.includes('/') || name === 'bin.js' || name === 'vendor-types.d.ts', 'Unexpected flat CLI file ' + file);
  }
}

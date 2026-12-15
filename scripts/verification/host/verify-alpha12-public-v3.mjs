import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { readFile, writeFile, copyFile, unlink, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { auditClientTarball } from '../../distribution/audit.mjs';
import { localGitEnvironment } from '../../distribution/local-git-environment.mjs';

assert.equal(process.version, 'v22.22.2');
const { values: cli } = parseArgs({
  options: { output: { type: 'string' }, sha256: { type: 'string' }, session: { type: 'string' } }
});
const root = process.cwd(),
  base = cli.output ?? '.workbuddy/alpha12-public-20261127';
await mkdir(base, { recursive: true });
const json = async file => JSON.parse(await readFile(file, 'utf8'));
const digest = async file =>
  createHash('sha256')
    .update(await readFile(file))
    .digest('hex');
const state = await json(cli.session ?? '.workbuddy/install-v3/session.json');
assert.equal(state.phase, 'prepared');
const artifact = await auditClientTarball(state.artifact.file);
assert.equal(artifact.sha256, cli.sha256 ?? 'f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590');
const env = { ...localGitEnvironment().env, npm_config_offline: 'true' };
const record = {
  version: '1.0',
  date: new Date().toISOString().slice(0, 10),
  candidate: artifact,
  hosts: [],
  completed: false
};
for (const host of state.hosts) {
  const label = host.ts ? 'ts' : 'js';
  const item = { label, root: host.root, commands: [] };
  record.hosts.push(item);
  function command(args, name, expected = 0) {
    const r = spawnSync('pnpm', args, {
      cwd: host.root,
      env,
      encoding: 'utf8',
      timeout: 180000,
      maxBuffer: 8 * 1024 * 1024
    });
    const log = path.join(base, label + '-' + name + '.log');
    const text = (r.stdout ?? '') + (r.stderr ?? '');
    writeFileSync(log, text);
    item.commands.push({ args, code: r.status, expected, log });
    assert.equal(expected === 'failure' ? r.status !== 0 : r.status === expected, true, text.slice(-2000));
    return text;
  }
  const probe = path.join(host.root, 'public-symbols.mjs');
  await copyFile('tests/fixtures/host/install-public-alpha12-v3.mjs.txt', probe);
  item.values = JSON.parse(
    execFileSync(process.execPath, [probe], {
      cwd: host.root,
      env: { ...process.env, NDS_EXPECTED_VERSION: artifact.version },
      encoding: 'utf8'
    })
  );
  const ts = createRequire(path.join(host.root, 'package.json'))('typescript');
  const declared = {};
  for (const name of ['core', 'errors', 'auth', 'policies', 'helpers', 'streams', 'generated', 'quasar']) {
    const file = 'docs/development/request-api-ae-public-' + name + '.d.ts';
    const source = ts.createSourceFile(file, await readFile(file, 'utf8'), ts.ScriptTarget.Latest, true);
    declared[name] = source.statements
      .filter(
        node =>
          node.modifiers?.some(m => m.kind === ts.SyntaxKind.ExportKeyword) &&
          (ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node) || ts.isClassDeclaration(node))
      )
      .map(node => node.name.text);
  }
  const expectations = {
    '': [...declared.core, ...declared.errors, ...declared.policies, ...declared.helpers],
    '/core': [...declared.core, ...declared.errors],
    '/auth': declared.auth,
    '/generated': declared.generated,
    '/quasar': declared.quasar,
    '/sse': ['StreamState', 'ReconnectPolicy', 'SseEvent', 'SseOptions', 'SseCallOptions', 'SseClient'],
    '/ws': ['StreamState', 'ReconnectPolicy', 'WsData', 'WsTicketConfig', 'WsOptions', 'WsClient']
  };
  const consumer = path.join(host.root, 'public-types.ts');
  await writeFile(
    consumer,
    Object.keys(expectations)
      .map((entry, i) => `import * as M${i} from 'quasar-app-extension-nds-request-api${entry}'; void M${i};`)
      .join('\n')
  );
  const program = ts.createProgram([consumer], {
    noEmit: true,
    strict: true,
    skipLibCheck: true,
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    types: []
  });
  const diagnostics = ts.getPreEmitDiagnostics(program);
  assert.equal(
    diagnostics.length,
    0,
    diagnostics.map(d => ts.flattenDiagnosticMessageText(d.messageText, '\n')).join('\n')
  );
  const checker = program.getTypeChecker(),
    source = program.getSourceFile(consumer);
  item.types = [];
  for (const [i, [entry, required]] of Object.entries(expectations).entries()) {
    const node = source.statements.filter(ts.isImportDeclaration)[i];
    const symbol = checker.getSymbolAtLocation(node.importClause.namedBindings.name);
    const actual = checker.getExportsOfModule(checker.getAliasedSymbol(symbol)).map(s => s.name);
    const missing = required.filter(name => !actual.includes(name));
    item.types.push({ entry: entry || '.', required, actual, missing });
  }
  const testSource = await readFile('tests/integration/integration-v3-files.test.mjs', 'utf8');
  let adapted = testSource.replace(
    "new URL('../../ae/dist/client/quasar-boot.js', import.meta.url).pathname",
    JSON.stringify(path.join(host.installed, 'dist/client/quasar-boot.js'))
  );
  for (const file of [
    'src/install.js',
    'src/uninstall.js',
    'src/index.js',
    'src/runtime/host-config.js',
    'src/runtime/extension-boot.js'
  ])
    adapted = adapted.replaceAll('../../ae/' + file, pathToFileURL(path.join(host.installed, file)).href);
  adapted = adapted.replaceAll(
    '../../ae/dist/client/quasar-boot.js',
    pathToFileURL(path.join(host.installed, 'dist/client/quasar-boot.js')).href
  );
  const hookFile = path.join(host.root, 'installed-hooks.test.mjs');
  await writeFile(hookFile, adapted);
  item.hookFixtureSha256 = await digest('tests/integration/integration-v3-files.test.mjs');
  const hookRun = spawnSync(process.execPath, ['--test', hookFile], {
    cwd: host.root,
    encoding: 'utf8',
    timeout: 30000
  });
  const tap = (hookRun.stdout ?? '') + (hookRun.stderr ?? '');
  await writeFile(path.join(base, label + '-hooks.tap'), tap);
  assert.match(tap, /# fail 0\b/u);
  item.hookTests = Number(/# pass (\d+)/u.exec(tap)[1]);
  const alternate = path.join(host.root, 'src/nds-request.config.' + (host.ts ? 'js' : 'ts'));
  await assert.rejects(readFile(alternate), { code: 'ENOENT' });
  const originalHash = await digest(host.configFile);
  const sentinel = 'throw new Error("host module must not execute during diagnosis");\n';
  await writeFile(alternate, sentinel, { flag: 'wx' });
  try {
    for (const action of [
      ['exec', 'quasar', 'build'],
      ['exec', 'quasar', 'ext', 'invoke', 'nds-request-api']
    ]) {
      const text = command(action, action.includes('build') ? 'dual-build' : 'dual-invoke', 'failure');
      assert.match(text, /同时存在/u);
      assert.ok(!text.includes('Error: host module must not execute during diagnosis'));
      assert.equal(await digest(host.configFile), originalHash);
      assert.equal(await readFile(alternate, 'utf8'), sentinel);
    }
  } finally {
    await unlink(alternate);
  }
  command(['build'], 'restored-build');
  item.restoredConfigSha256 = await digest(host.configFile);
  assert.equal(item.restoredConfigSha256, originalHash);
}
record.completed = record.hosts.every(host => host.types.every(row => row.missing.length === 0));
await writeFile(base + '/public-result.json', JSON.stringify(record, null, 2) + '\n');
console.log(
  JSON.stringify(
    record.hosts.map(host => ({
      label: host.label,
      hookTests: host.hookTests,
      typesMissing: host.types
        .filter(row => row.missing.length)
        .map(row => ({ entry: row.entry, missing: row.missing }))
    }))
  )
);
assert.equal(record.completed, true, 'Missing frozen public type names; see public-result.json');

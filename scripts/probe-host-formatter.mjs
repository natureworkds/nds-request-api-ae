import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { tmpdir } from 'node:os';
const require = createRequire(import.meta.url);
const packageFile = require.resolve('oxfmt/package.json');
const cli = path.join(path.dirname(packageFile), 'bin/oxfmt');
const root = mkdtempSync(path.join(tmpdir(), 'nds-formatter-probe-'));
const input = 'const value="sample";';
const cases = [];
const run = (name, args = []) => {
  try {
    const stdout = execFileSync(
      process.execPath,
      [cli, '--stdin-filepath', path.join(root, 'src/api/index.ts'), ...args],
      { cwd: root, input, encoding: 'utf8', timeout: 5000, maxBuffer: 32768 }
    );
    cases.push({ name, exitCode: 0, stdout, unchanged: stdout === input, containsCRLF: stdout.includes('\r\n') });
  } catch (error) {
    cases.push({ name, exitCode: error.status ?? null, error: 'native-probe-failed' });
  }
};
try {
  mkdirSync(path.join(root, 'src/api'), { recursive: true });
  writeFileSync(path.join(root, '.editorconfig'), 'root=true\n');
  writeFileSync(path.join(root, '.oxfmtrc.json'), '{"ignorePatterns":["src/api/**"]}');
  run('ignored-stdin');
  writeFileSync(path.join(root, '.oxfmtrc.json'), '{"singleQuote":true}');
  writeFileSync(path.join(root, 'src/api/.oxfmtrc.json'), '{"semi":false}');
  run('nearest-config');
  run('explicit-root-disables-nested', ['--config', path.join(root, '.oxfmtrc.json')]);
  rmSync(path.join(root, 'src/api/.oxfmtrc.json'));
  writeFileSync(path.join(root, '.editorconfig'), 'root=true\n[*]\nend_of_line=crlf\n[src/api/**]\nend_of_line=lf\n');
  writeFileSync(path.join(root, '.oxfmtrc.json'), '{}');
  run('editorconfig-scoped-eol');
  writeFileSync(
    path.join(root, '.oxfmtrc.json'),
    '{"overrides":[{"files":["src/api/**"],"options":{"endOfLine":"lf"}}]}'
  );
  run('native-format-config-lf-override');
  process.stdout.write(
    JSON.stringify(
      {
        recordVersion: 1,
        node: process.versions.node,
        oxfmtVersion: require(packageFile).version,
        scope: 'Native tool fixture probe only; not SDK/CLI/host/platform acceptance.',
        cases
      },
      null,
      2
    ) + '\n'
  );
  if (cases.some(item => item.exitCode !== 0)) process.exitCode = 1;
} finally {
  rmSync(root, { recursive: true, force: true });
}

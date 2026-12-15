import test from 'node:test';
import assert from 'node:assert/strict';
import { writeFile, readFile } from 'node:fs/promises';
import path from 'node:path';
import { formatFixture, source, code } from '../fixtures/cli/workflow/format-host-v3.mjs';

test('auto uses AE fallback without direct host declaration and never searches parent personal configs', async () =>
  formatFixture([], async ({ parent, formatter }) => {
    await writeFile(path.join(parent, '.oxfmtrc.json'), '{"singleQuote":false,"endOfLine":"crlf"}');
    await writeFile(path.join(parent, '.prettierrc.json'), '{"semi":false}');
    const session = await formatter(['src/api/index.ts']);
    const output = await session.format('src/api/index.ts', source);
    assert.equal(output.formatter.provider, 'ae');
    assert.ok(output.code.includes("'sample'"));
    assert.ok(!output.code.includes('\r'));
  }));

test('host Oxfmt resolves final-path overrides and nearest nested config with EditorConfig', async () =>
  formatFixture(['oxfmt'], async ({ write, formatter }) => {
    await write('.editorconfig', 'root=true\n[*]\nindent_style=space\nindent_size=4\n');
    await write(
      '.oxfmtrc.json',
      JSON.stringify({ singleQuote: true, overrides: [{ files: ['src/api/**/*.ts'], options: { semi: false } }] })
    );
    await write('src/api/orders/.oxfmtrc.json', JSON.stringify({ singleQuote: false, tabWidth: 2, semi: false }));
    const session = await formatter(['src/api/index.ts', 'src/api/orders/index.ts', 'src/api/nds-api.manifest.json']);
    const root = await session.format('src/api/index.ts', source),
      nested = await session.format('src/api/orders/index.ts', source);
    assert.equal(root.formatter.provider, 'host');
    assert.equal(root.formatter.name, 'oxfmt');
    assert.equal(root.formatter.version, '0.49.0');
    assert.ok(root.code.includes("'sample'"));
    assert.ok(root.code.includes('\n    return'));
    assert.ok(!root.code.includes(';'));
    assert.ok(nested.code.includes('"sample"'));
    assert.ok(nested.code.includes('\n  return'));
    assert.ok(!nested.code.includes(';'));
    assert.notEqual(root.formatter.configSha256, nested.formatter.configSha256);
    assert.deepEqual(JSON.parse((await session.format('src/api/nds-api.manifest.json', '{"version":1}')).code), {
      version: 1
    });
    await session.assertCurrent();
  }));

test('host Prettier supports package config and nested YAML overrides through actual CLI', async () =>
  formatFixture(['prettier'], async ({ write, formatter }) => {
    await write(
      'package.json',
      JSON.stringify({
        name: 'format-fixture',
        type: 'module',
        devDependencies: { prettier: '3.6.2' },
        prettier: { singleQuote: true, semi: true }
      })
    );
    await write(
      'src/api/orders/.prettierrc.yaml',
      'singleQuote: false\nsemi: false\noverrides:\n  - files: "**/*.ts"\n    options:\n      tabWidth: 3\n'
    );
    const session = await formatter(['src/api/index.ts', 'src/api/orders/index.ts']);
    const root = await session.format('src/api/index.ts', source),
      nested = await session.format('src/api/orders/index.ts', source);
    assert.equal(root.formatter.name, 'prettier');
    assert.equal(root.formatter.version, '3.6.2');
    assert.ok(root.code.includes("'sample'"));
    assert.ok(nested.code.includes('"sample"'));
    assert.ok(nested.code.includes('\n   return'));
    assert.ok(!nested.code.includes(';'));
  }));

test('ambiguous/unsupported host choices fail; explicit tool ignores the other engine dynamic config', async () =>
  formatFixture(['oxfmt', 'prettier'], async ({ write, formatter, root }) => {
    await assert.rejects(formatter(['src/api/index.ts']), code('FORMAT_ENGINE_AMBIGUOUS'));
    await write('.prettierrc.js', 'throw new Error("must not execute");');
    await write('.oxfmtrc.json', '{"singleQuote":true}');
    assert.equal(
      (await (await formatter(['src/api/index.ts'], 'oxfmt')).format('src/api/index.ts', source)).formatter.name,
      'oxfmt'
    );
    await write('package.json', '{"devDependencies":{"@biomejs/biome":"2.0.0"}}');
    await assert.rejects(formatter(['src/api/index.ts']), code('FORMAT_ENGINE_AMBIGUOUS'));
  }));

test('declared or explicit tools must be installed locally and cannot fall back to AE packages', async () =>
  formatFixture([], async ({ formatter, write }) => {
    await assert.rejects(formatter(['src/api/index.ts'], 'prettier'), code('FORMAT_TOOL_MISSING'));
    await write('package.json', '{"devDependencies":{"oxfmt":"0.49.0"}}');
    await assert.rejects(formatter(['src/api/index.ts']), code('FORMAT_TOOL_MISSING'));
  }));

test('ignored final paths fail even when the actual input is already formatted', async () => {
  for (const tool of ['oxfmt', 'prettier'])
    await formatFixture([tool], async ({ write, formatter }) => {
      if (tool === 'oxfmt') await write('.oxfmtrc.json', '{"ignorePatterns":["src/api/ignored/**"]}');
      else await write('.prettierignore', 'src/api/ignored/**\n');
      const session = await formatter(['src/api/ignored/index.ts']);
      await assert.rejects(session.format('src/api/ignored/index.ts', 'const x = 1;\n'), code('FORMAT_PATH_SKIPPED'));
    });
});

test('frozen config drives previews but changes/new nested config prevent commitment', async () =>
  formatFixture(['oxfmt'], async ({ write, formatter }) => {
    await write('.oxfmtrc.json', '{"singleQuote":true}');
    const session = await formatter(['src/api/orders/index.ts']);
    await write('.oxfmtrc.json', '{"singleQuote":false}');
    assert.ok((await session.format('src/api/orders/index.ts', source)).code.includes("'sample'"));
    await assert.rejects(session.assertCurrent(), code('FORMAT_INPUT_CHANGED'));
    const second = await formatter(['src/api/orders/index.ts']);
    await write('src/api/orders/.oxfmtrc.json', '{"semi":false}');
    await assert.rejects(second.assertCurrent(), code('FORMAT_INPUT_CHANGED'));
  }));

test('host CLI config search cannot escape root and profiles are path/CRLF independent', async () => {
  const outputs = [];
  for (const newline of ['\n', '\r\n'])
    await formatFixture(['prettier'], async ({ parent, write, formatter }) => {
      await writeFile(path.join(parent, '.prettierrc.json'), '{"singleQuote":false,"endOfLine":"crlf"}');
      await write('.prettierrc.json', ['{', '  "singleQuote": true', '}'].join(newline));
      outputs.push(await (await formatter(['src/api/index.ts'])).format('src/api/index.ts', source));
    });
  assert.deepEqual(outputs[0], outputs[1]);
  await formatFixture(['prettier'], async ({ parent, formatter }) => {
    await writeFile(path.join(parent, '.prettierrc.json'), '{"singleQuote":true,"endOfLine":"crlf"}');
    const output = await (await formatter(['src/api/index.ts'])).format('src/api/index.ts', source);
    assert.ok(output.code.includes('"sample"'));
    assert.ok(!output.code.includes('\r'));
  });
});

test('LF/BOM constraints use effective final-path EditorConfig; host CRLF output is rejected', async () =>
  formatFixture(['oxfmt'], async ({ write, formatter }) => {
    await write('.editorconfig', 'root=true\n[*]\nend_of_line=crlf\ncharset=utf-8-bom\n');
    let session = await formatter(['src/api/index.ts']);
    await assert.rejects(session.format('src/api/index.ts', source), code('FORMAT_TEXT_POLICY_CONFLICT'));
    await write(
      '.editorconfig',
      'root=true\n[*]\nend_of_line=crlf\ncharset=utf-8-bom\n[src/api/**]\nend_of_line=lf\ncharset=utf-8\n'
    );
    await write('.oxfmtrc.json', '{"overrides":[{"files":["src/api/**"],"options":{"endOfLine":"lf"}}]}');
    session = await formatter(['src/api/index.ts']);
    assert.ok(!(await session.format('src/api/index.ts', source)).code.includes('\r'));
    await write('.oxfmtrc.json', '{"endOfLine":"crlf"}');
    session = await formatter(['src/api/index.ts']);
    await assert.rejects(session.format('src/api/index.ts', source), code('FORMAT_TEXT_POLICY_CONFLICT'));
  }));

test('dynamic configuration, plugins and semantic sorting cannot execute or be silently accepted', async () => {
  await formatFixture(['oxfmt'], async ({ root, write, formatter }) => {
    const marker = path.join(root, 'executed.txt');
    await write(
      'oxfmt.config.ts',
      `import {writeFileSync} from 'node:fs';writeFileSync(${JSON.stringify(marker)},'bad');export default {}`
    );
    await assert.rejects(formatter(['src/api/index.ts']), code('FORMAT_CONFIG_UNSUPPORTED'));
    await assert.rejects(readFile(marker), { code: 'ENOENT' });
  });
  for (const [tool, content] of [
    ['oxfmt', '{"sortImports":true}'],
    ['prettier', '{"plugins":["prettier-plugin-unknown"]}']
  ])
    await formatFixture([tool], async ({ write, formatter }) => {
      await write(tool === 'oxfmt' ? '.oxfmtrc.json' : '.prettierrc.json', content);
      await assert.rejects(formatter(['src/api/index.ts']), code('FORMAT_EXTENSION_UNSUPPORTED'));
    });
});

test('native formatter warnings about unknown options are technical failures', async () =>
  formatFixture(['prettier'], async ({ write, formatter }) => {
    await write('.prettierrc.json', '{"notARealPrettierOption":true}');
    const session = await formatter(['src/api/index.ts']);
    await assert.rejects(session.format('src/api/index.ts', source), code('FORMAT_TOOL_DIAGNOSTIC'));
  }));

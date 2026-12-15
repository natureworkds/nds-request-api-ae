import { mkdtemp, mkdir, writeFile, readFile, readdir, rm, symlink, lstat } from 'node:fs/promises';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createHash } from 'node:crypto';
import { gitTextRules } from './git-text-v3.mjs';
const execute = promisify(execFile),
  repository = fileURLToPath(new URL('../../../../', import.meta.url));
const child = fileURLToPath(new URL('../../../../ae/src/cli/bin.js', import.meta.url));
export const schema = (name = 'listItems') => ({
  openapi: '3.1.0',
  info: { title: 'CLI fixture', version: '1' },
  paths: {
    '/items': {
      get: {
        operationId: name,
        summary: 'List fixture items',
        security: [],
        responses: {
          200: {
            description: 'ok',
            content: { 'application/json': { schema: { type: 'array', items: { type: 'string' } } } }
          }
        }
      }
    }
  }
});
export const diagnostic = result =>
  result.stderr
    .split('\n')
    .filter(line => line.startsWith('{'))
    .map(line => JSON.parse(line))
    .at(-1);
export async function cliFixture(run) {
  const root = await mkdtemp(path.join(tmpdir(), 'nds full CLI '));
  await mkdir(path.join(root, 'node_modules'));
  await symlink(
    path.join(repository, 'ae'),
    path.join(root, 'node_modules/quasar-app-extension-nds-request-api'),
    process.platform === 'win32' ? 'junction' : 'dir'
  );
  await writeFile(path.join(root, 'package.json'), '{"type":"module"}');
  await writeFile(path.join(root, '.gitattributes'), gitTextRules);
  const config = {
    version: 1,
    formatting: { engine: 'ae-default' },
    sources: ['orders', 'reports'].map(id => ({
      id,
      origin: 'backend',
      output: `src/api/${id}`,
      spec: { type: 'file', path: id + '.json' }
    }))
  };
  const writeConfig = () => writeFile(path.join(root, 'nds-api.config.json'), JSON.stringify(config, null, 2) + '\n');
  await writeConfig();
  for (const source of config.sources) await writeFile(path.join(root, source.id + '.json'), JSON.stringify(schema()));
  const invoke = async (args, environment = {}) => {
    try {
      const result = await execute(process.execPath, [child, ...args], {
        cwd: root,
        env: { ...process.env, ...environment },
        timeout: 30000,
        maxBuffer: 16 * 1024 * 1024
      });
      return { code: 0, ...result };
    } catch (error) {
      return {
        code: typeof error.code === 'number' ? error.code : -1,
        stdout: error.stdout ?? '',
        stderr: error.stderr ?? '',
        error
      };
    }
  };
  const json = async file => JSON.parse(await readFile(path.join(root, file), 'utf8'));
  const capture = async (paths = ['.nds-api/baseline', 'src/api']) => {
    const hashes = {};
    const visit = async relative => {
      let stat;
      try {
        stat = await lstat(path.join(root, relative));
      } catch (error) {
        if (error.code === 'ENOENT') return;
        throw error;
      }
      if (stat.isDirectory()) {
        for (const name of await readdir(path.join(root, relative))) await visit(relative + '/' + name);
      } else
        hashes[relative] = createHash('sha256')
          .update(await readFile(path.join(root, relative)))
          .digest('hex');
    };
    for (const relative of paths) await visit(relative);
    return hashes;
  };
  try {
    return await run({ root, config, writeConfig, invoke, json, capture });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

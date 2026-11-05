import { spawnSync } from 'node:child_process';
import { readFile, realpath } from 'node:fs/promises';
import path from 'node:path';
import { isOwnedHook } from './governance/hook-ownership.mjs';
const root = await realpath(process.cwd());
const git = args => spawnSync('git', args, { encoding: 'utf8', shell: false });
const top = git(['rev-parse', '--show-toplevel']);
if (top.status !== 0 || (await realpath(top.stdout.trim())) !== root) {
  console.log('No owned Git root yet; hooks will be installed after local initialization.');
} else {
  const custom = git(['config', '--get', 'core.hooksPath']);
  if (custom.status === 0 && custom.stdout.trim())
    throw new Error(
      'Existing core.hooksPath is active; integrate the project checks without replacing that hook manager'
    );
  const project = JSON.parse(await readFile('package.json', 'utf8'));
  const managerSource = await readFile('node_modules/simple-git-hooks/simple-git-hooks.js', 'utf8');
  const prepend = managerSource.match(/const PREPEND_SCRIPT\s*=\s*`([\s\S]*?)`/)?.[1];
  for (const name of ['commit-msg', 'pre-commit']) {
    const file = git(['rev-parse', '--git-path', 'hooks/' + name]);
    if (file.status !== 0) throw new Error('Cannot locate local Git hooks');
    const content = await readFile(path.resolve(file.stdout.trim()), 'utf8').catch(error => {
      if (error.code === 'ENOENT') return '';
      throw error;
    });
    if (!isOwnedHook(content, project['simple-git-hooks']?.[name], prepend))
      throw new Error('Preserve existing ' + name + '; integrate its checks before installing project hooks');
  }
  const pkg = JSON.parse(await readFile('node_modules/simple-git-hooks/package.json', 'utf8'));
  const bin = typeof pkg.bin === 'string' ? pkg.bin : pkg.bin['simple-git-hooks'];
  const result = spawnSync(process.execPath, [path.resolve('node_modules/simple-git-hooks', bin)], {
    stdio: 'inherit',
    shell: false,
    windowsHide: true
  });
  if (result.error || result.status !== 0) throw new Error('Project hook installation failed');
  console.log('Local commit-msg/pre-commit installed; CI still independently checks them.');
}

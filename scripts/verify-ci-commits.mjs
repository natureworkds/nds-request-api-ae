import { readFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { validateCommit } from './governance/policy.mjs';
const event = process.env.GITHUB_EVENT_PATH ? JSON.parse(await readFile(process.env.GITHUB_EVENT_PATH, 'utf8')) : {};
if (event.pull_request) {
  const errors = validateCommit(event.pull_request.title ?? '');
  if (errors.length) throw new Error('PR title: ' + errors.join('; '));
}
const policy = JSON.parse(await readFile('config/commit-policy.json', 'utf8'));
const candidate = event.pull_request?.base?.sha ?? event.before;
const base = /^[0-9a-f]{40}$/.test(candidate ?? '') && !/^0+$/.test(candidate) ? candidate : policy.inheritedBase;
if (base && !/^[0-9a-f]{40}$/.test(base)) throw new Error('Invalid inherited base');
const result = spawnSync(
  'git',
  ['log', '--no-merges', '--format=%H%n%B%x00', ...(base ? [base + '..HEAD'] : ['HEAD'])],
  { encoding: 'utf8', shell: false }
);
if (result.error || result.status !== 0) throw new Error('Cannot read the new commit range');
let count = 0;
for (const entry of result.stdout
  .split('\0')
  .map(value => value.trim())
  .filter(Boolean)) {
  const [sha, ...body] = entry.split('\n');
  const errors = validateCommit(body.join('\n'));
  if (errors.length) throw new Error(sha + ': ' + errors.join('; '));
  count++;
}
console.log('Commit policy passed for ' + count + ' new non-merge commits; inherited history excluded.');

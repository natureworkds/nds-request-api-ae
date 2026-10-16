import { readFile } from 'node:fs/promises';
import { validateCommit } from './governance/policy.mjs';

if (!process.argv[2]) throw new Error('必须提供提交消息文件路径');
const errors = validateCommit(await readFile(process.argv[2], 'utf8'));
if (errors.length) {
  errors.forEach(message => console.error(message));
  process.exitCode = 1;
}

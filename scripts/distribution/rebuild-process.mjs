import { spawn } from 'node:child_process';
import { createWriteStream } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { pnpm } from './process.mjs';
let number = 0;
const runId = Date.now();
export async function command(cwd, args, logRoot, expected = 0) {
  await mkdir(logRoot, { recursive: true });
  const file = path.join(
    logRoot,
    `${runId}-${String(++number).padStart(2, '0')}-${args
      .filter(a => !a.startsWith('-'))
      .slice(0, 3)
      .join('-')
      .replace(/[^a-z0-9_-]/gi, '_')}.txt`
  );
  const output = createWriteStream(file);
  let text = '';
  const child = spawn(process.execPath, [pnpm, ...args], {
    cwd,
    env: process.env,
    shell: false,
    stdio: ['ignore', 'pipe', 'pipe']
  });
  const collect = chunk => {
    text += chunk.toString();
    output.write(chunk);
  };
  child.stdout.on('data', collect);
  child.stderr.on('data', collect);
  const timer = setTimeout(() => child.kill('SIGTERM'), 180000);
  const code = await new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('close', resolve);
  });
  clearTimeout(timer);
  await new Promise(resolve => output.end(resolve));
  if (expected === 'failure' ? code === 0 : code !== expected)
    throw new Error(`Command ${args.join(' ')} exited ${code}: ${text.slice(-6000)}`);
  return { file, code, text };
}

import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { createReadStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { once } from 'node:events';
import path from 'node:path';

// Copied into the private package as restore-database.mjs; no repo dependencies.
const cwd = import.meta.dirname;
const mysql = ['compose', 'exec', '-T', 'mysql', 'sh', '-c'];
const query = sql =>
  execFileSync(
    'docker',
    [...mysql, 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql -uroot --batch --skip-column-names -e "$1"', 'sh', sql],
    { cwd, encoding: 'utf8' }
  ).trim();
assert.equal(
  query("SELECT COUNT(*) FROM information_schema.schemata WHERE schema_name='ry-vue'"),
  '0',
  'Target ry-vue already exists. Restore refused; use a separate new Compose project/volume, never drop an existing database.'
);
const child = spawn(
  'docker',
  [...mysql, 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql -uroot --default-character-set=utf8mb4'],
  {
    cwd,
    stdio: ['pipe', 'inherit', 'inherit'],
    windowsHide: true
  }
);
const closed = once(child, 'close');
try {
  await pipeline(createReadStream(path.join(cwd, 'database/ry-vue.sql')), child.stdin);
} catch (error) {
  child.kill();
  throw error;
}
const [code] = await closed;
assert.equal(code, 0, 'Restore failed; preserve logs and inspect the new volume; do not retry over a partial database');
console.log('Restored new ry-vue database; sys_user rows=' + query('SELECT COUNT(*) FROM `ry-vue`.sys_user'));

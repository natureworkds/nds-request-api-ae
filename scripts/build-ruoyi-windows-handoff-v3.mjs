import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { openSync, closeSync } from 'node:fs';
import { mkdir, readFile, writeFile, copyFile, readdir, chmod } from 'node:fs/promises';
import path from 'node:path';
import { createHash, randomBytes } from 'node:crypto';
import { aeRoot, option } from './ruoyi-live-config-v3.mjs';

assert.equal(process.version, 'v22.22.2');
const credentialsFile = option('credentials');
assert.ok(credentialsFile, 'Pass --credentials <private JSON containing login {tenantId,username,password}>');
const credentials = JSON.parse(await readFile(path.resolve(credentialsFile), 'utf8'));
assert.ok(credentials.login?.username && credentials.login?.password && credentials.login?.tenantId);
const date = new Date().toISOString().slice(0, 10);
const id = date.replaceAll('-', '') + '-' + randomBytes(4).toString('hex');
const base = path.join(aeRoot, '.workbuddy/windows-migration');
await mkdir(base, { recursive: true, mode: 0o700 });
const root = path.join(base, 'ruoyi-windows-' + id);
await mkdir(root, { mode: 0o700 });
for (const folder of ['backend', 'database', 'secrets']) await mkdir(path.join(root, folder), { mode: 0o700 });
const jar = path.resolve(option('jar') ?? '../RuoYi-Vue-Plus/ruoyi-admin/target/ruoyi-admin.jar');
await copyFile(jar, path.join(root, 'backend/ruoyi-admin.jar'));
const mysql = option('mysql') ?? 'rymb-mysql';
const image = execFileSync('docker', ['inspect', '--format', '{{.Config.Image}}', mysql], { encoding: 'utf8' }).trim();
assert.equal(image, 'mysql:8.4.9');
const out = openSync(path.join(root, 'database/ry-vue.sql'), 'wx', 0o600);
const dump = spawnSync(
  'docker',
  [
    'exec',
    mysql,
    'sh',
    '-c',
    'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysqldump -uroot --single-transaction --routines --triggers --events --hex-blob --no-tablespaces --set-gtid-purged=OFF --databases ry-vue'
  ],
  { stdio: ['ignore', out, 'pipe'], maxBuffer: 1024 * 1024 }
);
closeSync(out);
assert.equal(dump.status, 0, 'Database dump failed; inspect source connection without printing credentials');
const mysqlPassword = randomBytes(24).toString('hex'),
  redisPassword = randomBytes(24).toString('hex');
const privateWrite = (name, text) => writeFile(path.join(root, name), text, { mode: 0o600, flag: 'wx' });
await privateWrite('secrets/database.env', `MYSQL_ROOT_PASSWORD=${mysqlPassword}\nREDIS_PASSWORD=${redisPassword}\n`);
const envText = await readFile(path.resolve(option('client-env') ?? '../ruoyi-plus-soybean/.env.dev'), 'utf8');
const vars = ['VITE_APP_CLIENT_ID', 'VITE_APP_RSA_PUBLIC_KEY', 'VITE_APP_RSA_PRIVATE_KEY', 'VITE_HEADER_FLAG'];
const selected = envText.split(/\r?\n/u).filter(line => vars.some(key => line.startsWith(key + '=')));
assert.ok(vars.slice(0, 3).every(key => selected.some(line => line.startsWith(key + '='))));
await privateWrite('secrets/client.env', selected.join('\n') + '\n');
await privateWrite(
  'backend/application-windows.properties',
  [
    'spring.datasource.dynamic.datasource.master.url=jdbc:mysql://127.0.0.1:13306/ry-vue?useUnicode=true&characterEncoding=utf8&zeroDateTimeBehavior=convertToNull&useSSL=false&serverTimezone=GMT%2B8&allowPublicKeyRetrieval=true&nullCatalogMeansCurrent=true',
    'spring.datasource.dynamic.datasource.master.username=root',
    'spring.datasource.dynamic.datasource.master.password=' + mysqlPassword,
    'spring.data.redis.host=127.0.0.1',
    'spring.data.redis.port=16379',
    'spring.data.redis.password=' + redisPassword,
    'server.address=127.0.0.1',
    'server.port=8080',
    'logging.file.path=./logs'
  ].join('\n') + '\n'
);
const compose = `name: nds-ruoyi-${id}
services:
  mysql:
    image: mysql:8.4.9
    env_file: ./secrets/database.env
    ports: ["127.0.0.1:13306:3306"]
    volumes: ["mysql-data:/var/lib/mysql"]
    healthcheck:
      test: ["CMD", "mysqladmin", "ping", "-h", "127.0.0.1"]
      interval: 2s
      timeout: 3s
      retries: 60
  redis:
    image: redis:8.6
    env_file: ./secrets/database.env
    command: ["sh", "-c", "exec redis-server --requirepass \\"$$REDIS_PASSWORD\\""]
    ports: ["127.0.0.1:16379:6379"]
    healthcheck:
      test: ["CMD-SHELL", "REDISCLI_AUTH=$$REDIS_PASSWORD redis-cli ping | grep PONG"]
      interval: 2s
      timeout: 3s
      retries: 60
volumes:
  mysql-data:
`;
await privateWrite('compose.yaml', compose);
await privateWrite(
  'validation.seed.json',
  JSON.stringify(
    {
      version: 1,
      backendMode: 'spawn',
      baseURL: 'http://127.0.0.1:8080',
      java: null,
      jar: 'backend/ruoyi-admin.jar',
      springConfig: 'backend/application-windows.properties',
      clientEnv: 'secrets/client.env',
      templ: 'EDIT_WITH_SETUP',
      installedHost: 'EDIT_WITH_SETUP',
      browser: null,
      output: '.workbuddy/windows-ruoyi-' + id,
      login: credentials.login
    },
    null,
    2
  ) + '\n'
);
for (const [source, name] of [
  ['ruoyi-windows-setup.ps1', 'setup-windows.ps1'],
  ['ruoyi-windows-verify.ps1', 'verify-package.ps1'],
  ['restore-ruoyi-database-v3.mjs', 'restore-database.mjs'],
  ['ruoyi-windows-start.ps1', 'start-backend.ps1']
])
  await copyFile(path.join(aeRoot, 'scripts', source), path.join(root, name));
await privateWrite(
  'README.txt',
  'PRIVATE TEST PACKAGE - contains database/account hashes, RSA keys and a JAR with embedded configuration. Do not commit or publish.\r\nSee the repository docs/verification/ruoyi-windows-migration.md.\r\nRun verify-package.ps1, then setup-windows.ps1 -AeRoot <AE checkout> with Node22/JDK21/Docker Desktop (Linux containers).\r\nRedis is new: login again; old sessions are not migrated.\r\n'
);
const guide = (await readFile(path.join(aeRoot, 'docs/verification/ruoyi-windows-migration.md'), 'utf8'))
  .replace(
    '(dev18-alpha12-windows-handoff.md)',
    '(https://github.com/natureworkds/nds-request-api-ae/blob/feat/nds-api-rebuild/docs/verification/dev18-alpha12-windows-handoff.md)'
  )
  .replace('(../development/ruoyi-live-config.example.json)', '(config.example.json)');
await privateWrite('README.md', guide);
await copyFile(
  path.join(aeRoot, 'docs/development/ruoyi-live-config.example.json'),
  path.join(root, 'config.example.json')
);
const files = {};
async function walk(dir) {
  for (const item of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, item.name);
    if (item.isDirectory()) await walk(p);
    else {
      await chmod(p, 0o600);
      files[path.relative(root, p).split(path.sep).join('/')] = createHash('sha256')
        .update(await readFile(p))
        .digest('hex');
    }
  }
}
await walk(root);
await privateWrite('manifest.json', JSON.stringify({ version: 1, date, sourceImage: image, files }, null, 2) + '\n');
const archive = root + '.zip';
execFileSync('python3', [
  '-c',
  'import os,sys,zipfile\nr,a=sys.argv[1:]\nwith zipfile.ZipFile(a,"x",zipfile.ZIP_DEFLATED) as z:\n for d,_,fs in os.walk(r):\n  for f in fs: z.write(os.path.join(d,f),os.path.relpath(os.path.join(d,f),r))',
  root,
  archive
]);
await chmod(archive, 0o600);
const sha256 = createHash('sha256')
  .update(await readFile(archive))
  .digest('hex');
await writeFile(archive + '.sha256', sha256 + '  ' + path.basename(archive) + '\n', { mode: 0o600, flag: 'wx' });
await writeFile(
  path.join(base, 'latest.json'),
  JSON.stringify(
    {
      root,
      archive,
      sha256,
      jarSha256: files['backend/ruoyi-admin.jar'],
      databaseSha256: files['database/ry-vue.sql']
    },
    null,
    2
  ) + '\n',
  { mode: 0o600 }
);
console.log(
  JSON.stringify({ archive: path.relative(aeRoot, archive), sha256, files: Object.keys(files).length, private: true })
);

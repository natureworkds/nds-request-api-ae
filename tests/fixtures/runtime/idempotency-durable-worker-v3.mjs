import { createHash } from 'node:crypto';
import {
  appendFileSync,
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
  writeSync
} from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const [stateDir, leaseArg = '200', portArg = '0'] = process.argv.slice(2);
if (!stateDir) throw new Error('stateDir required');
const leaseTtlMs = Number(leaseArg);
const recordsDir = path.join(stateDir, 'records');
const leasesDir = path.join(stateDir, 'leases');
const effectsFile = path.join(stateDir, 'effects.jsonl');
mkdirSync(recordsDir, { recursive: true });
mkdirSync(leasesDir, { recursive: true });

let nextFault = null; // One-shot { fault?: string, holdMs?: number } armed by test harness
const keyId = (method, reqPath, key) => createHash('sha256').update(`${method}:${reqPath}:${key}`).digest('hex');
const sha = text => createHash('sha256').update(text).digest('hex');
const subjectOf = auth =>
  auth
    ? String(auth)
        .replace(/^Bearer\s+/iu, '')
        .replace(/-v\d+$/u, '')
    : 'anonymous';
const countEffects = () =>
  existsSync(effectsFile) ? readFileSync(effectsFile, 'utf8').trim().split('\n').filter(Boolean).length : 0;

function readJsonSafe(file) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

function acquireLease(leaseFile) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const fd = openSync(leaseFile, 'wx');
      writeSync(fd, JSON.stringify({ pid: process.pid, createdAt: Date.now(), leaseTtlMs }));
      closeSync(fd);
      return true;
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      const existing = readJsonSafe(leaseFile);
      if (existing && Date.now() - existing.createdAt < leaseTtlMs) return false;
      try {
        rmSync(leaseFile, { force: true });
      } catch {}
    }
  }
  return false;
}

function writeRecordAtomic(recordFile, record) {
  const tmp = `${recordFile}.${process.pid}.${Date.now()}.tmp`;
  writeFileSync(tmp, JSON.stringify(record));
  renameSync(tmp, recordFile);
}

const server = http.createServer(async (req, res) => {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const body = Buffer.concat(chunks).toString('utf8');
  const reqPath = new URL(req.url, 'http://127.0.0.1').pathname;
  res.setHeader('Content-Type', 'application/json');

  if (reqPath === '/_admin/arm' && req.method === 'POST') {
    nextFault = body ? JSON.parse(body) : null;
    res.writeHead(200).end(JSON.stringify({ armed: nextFault }));
    return;
  }
  if (reqPath === '/_admin/purge' && req.method === 'POST') {
    for (const file of readdirSync(recordsDir)) rmSync(path.join(recordsDir, file), { force: true });
    res.writeHead(200).end(JSON.stringify({ purged: true, effects: countEffects() }));
    return;
  }
  if (reqPath === '/expired') {
    res.writeHead(409).end('{"code":"IDEMPOTENCY_KEY_EXPIRED"}');
    return;
  }
  if (!['/write', '/async-write'].includes(reqPath)) {
    res.writeHead(200).end(JSON.stringify({ ok: true, pid: process.pid, path: reqPath }));
    return;
  }

  const key = req.headers['idempotency-key'];
  if (!key || Array.isArray(key)) {
    res.writeHead(400).end('{"code":"IDEMPOTENCY_KEY_REQUIRED"}');
    return;
  }

  const subject = subjectOf(req.headers.authorization);
  const id = keyId(req.method, reqPath, key);
  const recordFile = path.join(recordsDir, `${id}.json`);
  const leaseFile = path.join(leasesDir, `${id}.lock`);
  const bodyHash = sha(body);

  const checkExisting = existing => {
    if (!existing) return false;
    if (existing.expiresAt <= Date.now()) {
      res.writeHead(409).end('{"code":"IDEMPOTENCY_KEY_EXPIRED"}');
      return true;
    }
    if (existing.subject !== subject) {
      res.writeHead(403).end('{"code":"IDEMPOTENCY_SUBJECT_MISMATCH"}');
      return true;
    }
    if (existing.bodyHash !== bodyHash) {
      res.writeHead(409).end('{"code":"IDEMPOTENCY_KEY_CONFLICT"}');
      return true;
    }
    res.setHeader('Idempotency-Replayed', 'true');
    res.setHeader('Idempotency-Expires-At', new Date(existing.expiresAt).toISOString());
    res.writeHead(existing.statusCode).end(JSON.stringify(existing.responseBody));
    return true;
  };

  if (checkExisting(readJsonSafe(recordFile))) return;
  if (!acquireLease(leaseFile)) {
    res.writeHead(409).end('{"code":"IDEMPOTENCY_IN_PROGRESS"}');
    return;
  }

  let releaseLease = true;
  try {
    if (checkExisting(readJsonSafe(recordFile))) return;
    const armed = nextFault;
    nextFault = null;
    if (armed?.holdMs > 0) await new Promise(resolve => setTimeout(resolve, armed.holdMs));
    if (armed?.fault === 'pre-commit-crash') {
      releaseLease = false; // Intentionally leave lease behind on sudden worker exit.
      process.exit(99);
    }

    const seq = countEffects() + 1;
    appendFileSync(
      effectsFile,
      JSON.stringify({ seq, key, subject, path: reqPath, bodyHash, pid: process.pid }) + '\n'
    );
    const expiresAt = Date.now() + Number(armed?.ttlMs || 60000);
    const statusCode = reqPath === '/async-write' ? 202 : 200;
    const responseBody =
      reqPath === '/async-write'
        ? { code: 0, status: 'accepted', jobId: `job-${seq}`, handledByPid: process.pid }
        : { code: 0, data: { id: seq, handledByPid: process.pid } };

    writeRecordAtomic(recordFile, {
      method: req.method,
      path: reqPath,
      key,
      subject,
      bodyHash,
      statusCode,
      responseBody,
      expiresAt,
      pid: process.pid
    });
    rmSync(leaseFile, { force: true });
    releaseLease = false;

    if (armed?.fault === 'post-commit-drop') {
      req.socket.destroy();
      return;
    }
    if (armed?.fault === 'post-commit-crash') process.exit(99);

    res.setHeader('Idempotency-Replayed', 'false');
    res.setHeader('Idempotency-Expires-At', new Date(expiresAt).toISOString());
    res.writeHead(statusCode).end(JSON.stringify(responseBody));
  } finally {
    if (releaseLease) rmSync(leaseFile, { force: true });
  }
});

server.listen(Number(portArg), '127.0.0.1', () => {
  process.stdout.write(JSON.stringify({ port: server.address().port, pid: process.pid }) + '\n');
});

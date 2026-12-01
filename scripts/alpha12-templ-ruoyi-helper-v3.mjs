import assert from 'node:assert/strict';
import { constants, createCipheriv, createDecipheriv, privateDecrypt, publicEncrypt, randomBytes } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ico': 'image/x-icon'
};

export async function readRuoyiEnv(envPath, runtime = {}) {
  assert.ok(
    runtime.login?.username && runtime.login?.password && runtime.login?.tenantId,
    'Private test login config required'
  );
  const text = await readFile(envPath, 'utf8');
  const readVar = name => new RegExp('^' + name + '=[\'"]?([^\'"\\r\\n]+)[\'"]?$', 'mu').exec(text)?.[1];
  const clientId = readVar('VITE_APP_CLIENT_ID');
  const pubB64 = readVar('VITE_APP_RSA_PUBLIC_KEY');
  const privB64 = readVar('VITE_APP_RSA_PRIVATE_KEY');
  const encryptHeader = readVar('VITE_HEADER_FLAG') || 'encrypt-key';
  assert.ok(clientId && pubB64 && privB64, 'Missing RuoYi encryption keys in .env.dev');
  const pem = (type, b64) => `-----BEGIN ${type}-----\n${b64.match(/.{1,64}/g).join('\n')}\n-----END ${type}-----`;
  return {
    clientId,
    baseURL: runtime.baseURL ?? 'http://127.0.0.1:8080',
    login: runtime.login,
    encryptHeader,
    rsaPublicPem: pem('PUBLIC KEY', pubB64),
    rsaPrivatePem: pem('PRIVATE KEY', privB64)
  };
}

export async function loginLiveRuoyi(cfg) {
  const rawKey = Buffer.from(randomBytes(16).toString('hex'), 'utf8');
  const encKey = publicEncrypt(
    { key: cfg.rsaPublicPem, padding: constants.RSA_PKCS1_PADDING },
    Buffer.from(rawKey.toString('base64'), 'utf8')
  ).toString('base64');
  const cipher = createCipheriv('aes-256-ecb', rawKey, null);
  const body = JSON.stringify({
    ...cfg.login,
    clientId: cfg.clientId,
    grantType: 'password'
  });
  const encryptedBody = Buffer.concat([cipher.update(body, 'utf8'), cipher.final()]).toString('base64');
  const up = await fetch(cfg.baseURL + '/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json', Clientid: cfg.clientId, [cfg.encryptHeader]: encKey },
    body: encryptedBody
  });
  let text = await up.text();
  const respEncKey = up.headers.get(cfg.encryptHeader);
  if (respEncKey) {
    const decKeyB64 = privateDecrypt(
      { key: cfg.rsaPrivatePem, padding: constants.RSA_PKCS1_PADDING },
      Buffer.from(respEncKey, 'base64')
    ).toString('utf8');
    const dec = createDecipheriv('aes-256-ecb', Buffer.from(decKeyB64, 'base64'), null);
    text = Buffer.concat([dec.update(Buffer.from(text, 'base64')), dec.final()]).toString('utf8');
  }
  const parsed = JSON.parse(text);
  const token = parsed?.data?.access_token ?? '';
  assert.ok(
    up.ok && parsed?.code === 200 && token.length > 20,
    'Live RuoYi login failed: ' + String(parsed?.msg ?? up.status)
  );
  return token;
}

export async function logoutLiveRuoyi(token, clientId, baseURL = 'http://127.0.0.1:8080') {
  const res = await fetch(baseURL + '/auth/logout', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, Clientid: clientId }
  });
  const parsed = await res.json();
  assert.equal(parsed?.code, 200, 'Live RuoYi logout failed');
}

export function createTemplSpaServer(spaDir, clientId, wireRequests, baseURL = 'http://127.0.0.1:8080') {
  const root = path.resolve(spaDir);
  return createServer(async (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    if (url.pathname === '/config.js') {
      res.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'no-store' });
      return res.end(
        "window['__NDS_CFG__'] = { requestDemo: true, origins: [{ tag: 'api', baseURL: window.location.origin + '/api/', timeoutMs: 30000 }] };\n"
      );
    }
    if (url.pathname.startsWith('/ruoyi/')) {
      const target = baseURL + url.pathname.slice('/ruoyi'.length) + url.search;
      const fwdHeaders = {};
      for (const [k, v] of Object.entries(req.headers))
        if (!['host', 'connection', 'content-length'].includes(k)) fwdHeaders[k] = v;
      if (req.headers.authorization && !fwdHeaders.clientid) fwdHeaders.clientid = clientId;
      const up = await fetch(target, { method: req.method, headers: fwdHeaders });
      const buf = Buffer.from(await up.arrayBuffer());
      let parsed;
      try {
        parsed = JSON.parse(buf.toString('utf8'));
      } catch {}
      wireRequests.push({
        method: req.method,
        path: url.pathname + url.search,
        hasAuthorization: Boolean(req.headers.authorization),
        hasClientid: Boolean(fwdHeaders.clientid),
        status: up.status,
        businessCode: typeof parsed?.code === 'number' ? parsed.code : null,
        userName: parsed?.data?.user?.userName ?? null
      });
      res.writeHead(up.status, { 'content-type': up.headers.get('content-type') ?? 'application/json' });
      return res.end(buf);
    }
    let rel = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname).replace(/^\/+/u, '');
    let filePath = path.resolve(root, rel);
    if (!filePath.startsWith(root + path.sep) && filePath !== path.join(root, 'index.html'))
      return res.writeHead(403).end();
    try {
      const st = await stat(filePath);
      if (st.isDirectory()) filePath = path.join(root, 'index.html');
    } catch {
      filePath = path.join(root, 'index.html');
    }
    const ext = path.extname(filePath);
    res.writeHead(200, { 'content-type': MIME[ext] ?? 'application/octet-stream' });
    res.end(await readFile(filePath));
  });
}

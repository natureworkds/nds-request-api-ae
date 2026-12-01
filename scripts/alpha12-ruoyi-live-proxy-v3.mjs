import assert from 'node:assert/strict';
import { constants, createCipheriv, createDecipheriv, privateDecrypt, publicEncrypt, randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

export async function createRuoyiProxy(envPath, bundle, reporter) {
  const envDevText = await readFile(envPath, 'utf8');
  const envVar = name => new RegExp('^' + name + '=[\'"]?([^\'"\\r\\n]+)[\'"]?$', 'mu').exec(envDevText)?.[1];
  const clientId = envVar('VITE_APP_CLIENT_ID');
  const rsaPubB64 = envVar('VITE_APP_RSA_PUBLIC_KEY');
  const rsaPrivB64 = envVar('VITE_APP_RSA_PRIVATE_KEY');
  const encryptHeader = envVar('VITE_HEADER_FLAG') || 'encrypt-key';
  assert.ok(clientId && rsaPubB64 && rsaPrivB64, 'Missing RuoYi client encryption config in .env.dev');
  const pemWrap = (type, b64) => `-----BEGIN ${type}-----\n${b64.match(/.{1,64}/g).join('\n')}\n-----END ${type}-----`;
  const rsaPublicPem = pemWrap('PUBLIC KEY', rsaPubB64);
  const rsaPrivatePem = pemWrap('PRIVATE KEY', rsaPrivB64);
  let liveToken = '';
  const wireRequests = [];

  const server = createServer(async (reqMessage, res) => {
    const url = new URL(reqMessage.url, 'http://127.0.0.1');
    if (await reporter.handle(reqMessage, res, url)) return;
    const json = (status, data) => {
      res.writeHead(status, { 'content-type': 'application/json' });
      res.end(JSON.stringify(data));
    };
    if (url.pathname === '/wire-count') return json(200, { total: wireRequests.length });
    if (url.pathname === '/test-token') {
      const rawKey = Buffer.from(randomBytes(16).toString('hex'), 'utf8');
      const encKey = publicEncrypt(
        { key: rsaPublicPem, padding: constants.RSA_PKCS1_PADDING },
        Buffer.from(rawKey.toString('base64'), 'utf8')
      ).toString('base64');
      const cipher = createCipheriv('aes-256-ecb', rawKey, null);
      const bodyPayload = JSON.stringify({
        tenantId: '000000',
        username: 'admin',
        password: 'admin123',
        clientId,
        grantType: 'password'
      });
      const encryptedBody = Buffer.concat([cipher.update(bodyPayload, 'utf8'), cipher.final()]).toString('base64');
      const up = await fetch('http://127.0.0.1:8080/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json', Clientid: clientId, [encryptHeader]: encKey },
        body: encryptedBody
      });
      let text = await up.text();
      const respEncKey = up.headers.get(encryptHeader);
      if (respEncKey) {
        const decKeyB64 = privateDecrypt(
          { key: rsaPrivatePem, padding: constants.RSA_PKCS1_PADDING },
          Buffer.from(respEncKey, 'base64')
        ).toString('utf8');
        const dec = createDecipheriv('aes-256-ecb', Buffer.from(decKeyB64, 'base64'), null);
        text = Buffer.concat([dec.update(Buffer.from(text, 'base64')), dec.final()]).toString('utf8');
      }
      const parsed = JSON.parse(text);
      liveToken = parsed?.data?.access_token ?? '';
      return json(200, {
        ok: up.ok && parsed?.code === 200 && Boolean(liveToken),
        token: liveToken,
        clientId,
        error: parsed?.msg
      });
    }
    if (url.pathname === '/probe.js') {
      res.setHeader('content-type', 'text/javascript');
      return res.end(bundle);
    }
    if (url.pathname === '/') {
      res.setHeader('content-type', 'text/html');
      return res.end(
        `<!doctype html><body><script type="module">
          const report={userAgent:navigator.userAgent};
          try{report.result=await (await import('/probe.js')).run();report.completed=true;}
          catch(error){report.failure=String(error)+' '+String(error.stack||'');}
          await fetch('/native-result',{method:'POST',body:JSON.stringify(report)});
        </script></body>`
      );
    }
    if (url.pathname.startsWith('/ruoyi/')) {
      const target = 'http://127.0.0.1:8080' + url.pathname.slice('/ruoyi'.length) + url.search;
      const fwdHeaders = {};
      for (const [k, v] of Object.entries(reqMessage.headers))
        if (!['host', 'connection', 'content-length'].includes(k)) fwdHeaders[k] = v;
      const bodyChunks = [];
      for await (const c of reqMessage) bodyChunks.push(c);
      const hasBody = !['GET', 'HEAD'].includes(reqMessage.method) && bodyChunks.length > 0;
      const up = await fetch(target, {
        method: reqMessage.method,
        headers: fwdHeaders,
        body: hasBody ? Buffer.concat(bodyChunks) : undefined
      });
      const buf = Buffer.from(await up.arrayBuffer());
      wireRequests.push({
        method: reqMessage.method,
        path: url.pathname + url.search,
        hasAuthorization: Boolean(reqMessage.headers.authorization),
        hasClientid: Boolean(reqMessage.headers.clientid),
        status: up.status
      });
      res.writeHead(up.status, { 'content-type': up.headers.get('content-type') ?? 'application/json' });
      return res.end(buf);
    }
    res.writeHead(404).end();
  });

  return { server, wireRequests, getToken: () => liveToken };
}

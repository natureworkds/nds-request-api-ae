import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import test from 'node:test';
import { fixtureDocuments } from '../../scripts/verification/browser/fixture-document-v3.mjs';
import { fixtureStatic } from '../../scripts/verification/browser/fixture-static-v3.mjs';

test('诊断默认保持HTML原字节；显式注入在head最前且文档身份独立', () => {
  const original = Buffer.from('<!doctype html><html><head><script src="/app.js"></script></head></html>');
  assert.equal(fixtureDocuments(false, 'test').instrument(original).body, original);
  const trace = fixtureDocuments(true, 'test');
  const a = trace.instrument(original),
    b = trace.instrument(original);
  assert.notEqual(a.documentId, b.documentId);
  assert.ok(a.body.toString().indexOf('__ndsDocumentTrace') < a.body.toString().indexOf('src="/app.js"'));
  assert.throws(() => fixtureStatic({ traceDocuments: true }, '/tmp'), /requires static context/u);
});

test('文档观察白名单隔离敏感字段，容量有界，拒绝非本机来源及畸形响应标识', async () => {
  const trace = fixtureDocuments(true, 'test');
  const { documentId } = trace.instrument(Buffer.from('<head></head>'));
  async function post(body, origin = 'http://127.0.0.1:9560') {
    const req = Readable.from([JSON.stringify(body)]);
    req.method = 'POST';
    req.headers = { origin, host: '127.0.0.1:9560' };
    const res = {
      status: 200,
      writeHead(status) {
        this.status = status;
        return this;
      },
      end() {}
    };
    await trace.handle(req, res, new URL('http://127.0.0.1:9560/control/document-observation'));
    return res.status;
  }
  const data = {
    documentId,
    servedStage: 'test',
    token: 'secret',
    rows: [{ kind: 'resource', path: '/assets/app.js', requestIds: [documentId + '-1'], cookie: 'secret' }]
  };
  assert.equal(await post(data), 204);
  assert.equal(await post({ ...data, rows: [{ ...data.rows[0], path: '/assets/app.css' }] }), 204);
  assert.equal(await post({ ...data, rows: [{ ...data.rows[0], path: '/assets/app.css?token=secret' }] }), 400);
  assert.equal(await post(data, 'https://outside.test'), 403);
  assert.equal(await post({ ...data, rows: [{ kind: 'resource', requestIds: ['secret'] }] }), 400);
  for (let i = 0; i < 17; i++) assert.equal(await post({ ...data, rows: Array(32).fill(data.rows[0]) }), 204);
  const result = trace.summary().documentTrace;
  assert.equal(result.observations.length, 512);
  assert.ok(result.dropped > 0);
  assert.ok(!JSON.stringify(result).includes('secret'));
});

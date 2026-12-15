import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import path from 'node:path';
import { fixtureStatic } from '../../scripts/verification/browser/fixture-static-v3.mjs';
test('默认404保留plain和原正文；显式MIME诊断只改响应头且须完整观察前置', async () => {
  const base = await mkdtemp('.workbuddy/mime-fixture-');
  assert.throws(() => fixtureStatic({ traceNative404: true }, path.resolve(base)), /requires document tracing/);
  for (const enabled of [false, true]) {
    const files = fixtureStatic(
      {
        traceStaticRequests: true,
        traceRequestContext: true,
        traceDocuments: true,
        staticStage: 'test',
        traceNative404: enabled
      },
      path.resolve(base)
    );
    const res = {
      headers: {},
      statusCode: 200,
      headersSent: false,
      setHeader(key, value) {
        this.headers[key] = value;
      },
      writeHead(status, headers) {
        this.statusCode = status;
        Object.assign(this.headers, headers);
        this.headersSent = true;
        return this;
      },
      end(body) {
        this.body = body;
      }
    };
    await files.serve(
      { headers: { host: '127.0.0.1:9560' } },
      res,
      new URL('http://127.0.0.1:9560/assets/missing.css')
    );
    assert.equal(res.statusCode, 404);
    assert.equal(res.body, 'Fixture failure');
    const response = files.summary().staticResponses[0];
    if (enabled) {
      assert.match(response.nativeMarker, /^[0-9a-f-]{36}$/);
      assert.equal(res.headers['content-type'], 'application/x-nds-' + response.nativeMarker);
    } else {
      assert.equal(res.headers['content-type'], 'text/plain');
      assert.equal(response.nativeMarker, undefined);
    }
  }
});

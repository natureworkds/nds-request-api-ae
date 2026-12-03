import assert from 'node:assert/strict';
import test from 'node:test';
import { nativeConnectErrors, consumePrivateConnectLog } from '../scripts/native-connect-errors-v3.mjs';
import { mkdtemp, writeFile, access, rmdir } from 'node:fs/promises';
import path from 'node:path';

test('native connect evidence retains Winsock codes and excludes URLs, payloads and external connections', () => {
  const log = {
    constants: { logEventTypes: { TCP_CONNECT_ATTEMPT: 1, TCP_CONNECT: 2, WEBSOCKET: 3 } },
    events: [
      { type: 1, source: { id: 10 }, params: { address: '127.0.0.1:9562' } },
      { type: 1, source: { id: 10 }, time: '12', params: { os_error: 10060, url: 'secret', payload: 'body' } },
      { type: 2, source: { id: 10 }, time: '13', params: { net_error: -118 } },
      { type: 1, source: { id: 11 }, params: { address: '192.0.2.1:443' } },
      { type: 1, source: { id: 11 }, time: '14', params: { os_error: 10055 } },
      { type: 3, source: { id: 10 }, time: '15', params: { payload: 'secret' } }
    ]
  };
  assert.deepEqual(nativeConnectErrors(log), {
    relatedConnectSources: 1,
    errors: [
      { event: 'TCP_CONNECT_ATTEMPT', source: 10, time: '12', os_error: 10060 },
      { event: 'TCP_CONNECT', source: 10, time: '13', net_error: -118 }
    ]
  });
});

test('private raw logs are removed on both successful extraction and invalid JSON', async () => {
  const directory = await mkdtemp(path.resolve('.workbuddy/native-connect-test-'));
  const file = path.join(directory, 'private.json');
  try {
    await writeFile(file, JSON.stringify({ constants: { logEventTypes: {} }, events: [] }));
    assert.equal((await consumePrivateConnectLog(file)).rawRetained, false);
    await assert.rejects(access(file), { code: 'ENOENT' });
    await writeFile(file, 'invalid private raw data');
    await assert.rejects(consumePrivateConnectLog(file));
    await assert.rejects(access(file), { code: 'ENOENT' });
  } finally {
    await rmdir(directory);
  }
});

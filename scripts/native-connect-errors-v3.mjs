import { readFile, unlink } from 'node:fs/promises';
import { createHash } from 'node:crypto';

/** Preserve only connect error codes; never emit URLs, headers, frame bodies or non-loopback endpoints. */
export function nativeConnectErrors(log) {
  const names = Object.fromEntries(Object.entries(log.constants.logEventTypes).map(([name, id]) => [id, name]));
  const local = new Set(
    log.events
      .filter(event => names[event.type] === 'TCP_CONNECT_ATTEMPT' && event.params?.address === '127.0.0.1:9562')
      .map(event => event.source.id)
  );
  const errors = [];
  for (const event of log.events) {
    if (!local.has(event.source.id) || !['TCP_CONNECT_ATTEMPT', 'TCP_CONNECT'].includes(names[event.type])) continue;
    const { os_error, net_error } = event.params ?? {};
    if (!(os_error > 0 || net_error < 0)) continue;
    errors.push({
      event: names[event.type],
      source: event.source.id,
      time: event.time,
      ...(Number.isInteger(os_error) ? { os_error } : {}),
      ...(Number.isInteger(net_error) ? { net_error } : {})
    });
  }
  return { relatedConnectSources: local.size, errors: errors.slice(-128) };
}

export async function consumePrivateConnectLog(file) {
  let bytes;
  try {
    bytes = await readFile(file);
    const result = nativeConnectErrors(JSON.parse(bytes));
    return {
      ...result,
      rawBytes: bytes.length,
      rawSha256: createHash('sha256').update(bytes).digest('hex'),
      rawRetained: false
    };
  } finally {
    // The caller creates this single owned file inside its fresh test output directory.
    await unlink(file).catch(error => {
      if (error.code !== 'ENOENT') throw error;
    });
  }
}

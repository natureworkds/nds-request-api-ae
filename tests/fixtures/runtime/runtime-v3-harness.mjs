import { fixture } from './runtime-v3-server.mjs';
import { createNdsAPI } from '../../../ae/dist/client/index.js';

/** Synthetic protocol harness only; Node Fetch with explicit location shim,
 * never evidence of real-browser or server-SSR support. */
export async function withRuntime(run) {
  const server = await fixture();
  const previous = globalThis.window;
  globalThis.window = { location: new URL(server.baseURL) };
  const instances = [];
  const create = async (config = {}) => {
    const instance = await createNdsAPI({ origins: [{ tag: 'a', baseURL: server.baseURL, auth: 'none' }], ...config });
    instances.push(instance);
    return instance;
  };
  try {
    return await run({ server, create });
  } finally {
    for (const instance of instances) instance.destroy();
    await server.close();
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  }
}

<script setup lang="ts">
import { ref, onUnmounted } from 'vue';
import { NdsAPI, createHttp, runtimeVersion } from 'quasar-app-extension-nds-request-api';
import { SseClient } from 'quasar-app-extension-nds-request-api/sse';
import { WsClient } from 'quasar-app-extension-nds-request-api/ws';
const status = ref('idle'),
  messages = ref<string[]>([]);
let api: NdsAPI | undefined;
function dispose() {
  api?.destroy();
  api = undefined;
  status.value = 'disposed';
}
async function start() {
  dispose();
  status.value = 'starting';
  messages.value = [];
  api = new NdsAPI({ origins: [{ tag: 'api', baseURL: window.location.origin + '/protocol/' }] });
  const http = createHttp(api);
  const response = await http.get<{ value: string }>('/echo');
  messages.value.push(response.value);
  const sse = new SseClient(
    { url: window.location.origin + '/protocol/events', onMessage: event => messages.value.push(event.data) },
    api
  );
  sse.connect();
  const ws = new WsClient(
    {
      url: window.location.origin.replace('http', 'ws') + '/protocol/socket',
      onOpen: () => ws.send('browser'),
      onMessage: data => messages.value.push(String(data)),
      heartbeat: { message: 'ping', isHeartbeatResponse: data => data === 'pong', interval: 20, pongTimeout: 80 }
    },
    api
  );
  ws.connect();
  status.value = 'ready';
}
onUnmounted(dispose);
if (import.meta.hot) import.meta.hot.dispose(dispose);
</script>
<template>
  <main>
    <h1>NDS runtime {{ runtimeVersion }}</h1>
    <button @click="start">Start protocols</button> <button @click="dispose">Destroy instance</button>
    <p data-testid="state">{{ status }}</p>
    <p data-testid="messages">{{ messages.join('|') }}</p>
  </main>
</template>

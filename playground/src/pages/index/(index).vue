<script setup lang="ts">
import { inject } from 'vue';
import { runtimeVersion } from 'quasar-app-extension-nds-request-api';
const bootVersion = inject<string>('nds-request-runtime-version', 'missing');
</script>
<template>
  <q-page padding>
    <h1>NDS Request AE</h1>
    <p data-testid="runtime-version">{{ runtimeVersion }}</p>
    <p data-testid="boot-version">{{ bootVersion }}</p>
    <p>当前只验证 CLI 与浏览器双入口，不代表 HTTP/SSE/WS 已实现。</p>
  </q-page>
</template>

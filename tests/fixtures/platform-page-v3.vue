<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { getNdsRequestState } from 'quasar-app-extension-nds-request-api';
import { checks, metrics } from '../platform-client';
if (import.meta.env.SSR && (getNdsRequestState() !== 'uninitialized' || metrics.configure || metrics.credentials))
  throw new Error('SSR initialized request runtime');
const state = ref('uninitialized'),
  result = ref('server-rendered');
onMounted(async () => {
  try {
    result.value = JSON.stringify(await checks());
    state.value = 'client-complete';
  } catch (e) {
    result.value = String(e);
    state.value = 'failed';
  }
});
</script>
<template>
  <main>
    <h1>SSR client verification</h1>
    <p id="ssr-state">{{ state }}</p>
    <pre id="ssr-result">{{ result }}</pre>
  </main>
</template>

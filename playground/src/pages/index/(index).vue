<script setup lang="ts">
import { getNdsRequestState } from 'quasar-app-extension-nds-request-api';
const requestState = getNdsRequestState();
</script>
<template>
  <q-page padding>
    <h1>NDS Request AE</h1>
    <p data-testid="request-state">默认实例状态：{{ requestState }}</p>
    <p>当前 playground 使用 manual 模式，不创建默认请求实例，也不连接业务服务。</p>
    <p>此页面只验证工程接入；HTTP、SSE、生成 API 的实际能力与未验范围请查看仓库验证记录。</p>
  </q-page>
</template>

import { defineNdsRequestConfig } from 'quasar-app-extension-nds-request-api/quasar';

// Engineering smoke host only. Real auto-boot and generated calls are verified in
// independent hosts and templ; do not invent an origin just to start this page.
export default defineNdsRequestConfig({ mode: 'manual' });

#!/usr/bin/env node
import { runOpenApiCli } from './openapi.js';

runOpenApiCli().catch(error => {
  console.error(`nds-api: ${error.message}`);
  process.exitCode = 1;
});

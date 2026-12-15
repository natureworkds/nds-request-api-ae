import test from 'node:test';
import { authCliEvidence } from '../fixtures/runtime/auth-cli-v3.mjs';
test(
  'real two-source CLI/Orval API uses original scheme identity, shared/overridden credentials, adapters and typed HTTP errors',
  authCliEvidence
);

import test from 'node:test';
import { recoveryCliEvidence } from '../fixtures/runtime/recovery-cli-v3.mjs';
test(
  'real generated two-source APIs and typed host share refresh with safe writes/cancellation/session fencing',
  recoveryCliEvidence
);

import test from 'node:test';
import { directionalCliEvidence } from '../fixtures/cli/comparison/direction-cli-v3.mjs';
test(
  'real spec mutations generate before/after typed API, actual calls/errors, advisory host impact and read-only preview',
  directionalCliEvidence
);

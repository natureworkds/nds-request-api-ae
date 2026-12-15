import test from 'node:test';
import { e17EngineEvidence } from '../fixtures/cli/comparison/e17-engine-v3.mjs';
test(
  'F35 locked native engine missing/corrupt/output failures stop real CLI publication, and copied binary needs no global Go/Docker',
  e17EngineEvidence
);

import test from 'node:test';
import { e17HistoryEvidence } from '../fixtures/cli/comparison/e17-history-v3.mjs';
test(
  'F33/F34 actual legacy baseline metadata without history permits API comparison and actual-G partial client analysis',
  e17HistoryEvidence
);

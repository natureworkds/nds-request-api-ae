import test from 'node:test';
import { e17WorkflowEvidence } from '../fixtures/cli/comparison/e17-workflow-v3.mjs';
test(
  'F29/F30/F38 locked API names, include removal, real formatter and response policy use baseline-only generation and actual host calls',
  e17WorkflowEvidence
);

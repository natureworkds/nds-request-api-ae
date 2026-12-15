import test from 'node:test';
import { directionalCliEvidence } from '../fixtures/cli/comparison/direction-cli-v3.mjs';
for (const dialect of ['2.0', '3.0.3'])
  test(`E17 ${dialect} real CLI spec mutation, generated API, strict host calls and eight actual HTTP requests`, () =>
    directionalCliEvidence({ dialect }));

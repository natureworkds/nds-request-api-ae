#!/usr/bin/env node
import { runNdsCli } from './commands/runner.js';

process.exitCode = await runNdsCli();

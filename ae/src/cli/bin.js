#!/usr/bin/env node
import { runNdsCli } from './runner.js';

process.exitCode = await runNdsCli();

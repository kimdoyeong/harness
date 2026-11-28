#!/usr/bin/env node
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { run } from '../src/cli.ts';

const here = path.dirname(fileURLToPath(import.meta.url));
const skillSourceDir = path.resolve(here, '../.claude/skills/ai-sdlc');
const orchestrationSourceDir = path.resolve(here, '../.claude/skills/orchestration');

process.exitCode = await run({
  argv: process.argv.slice(2),
  cwd: process.cwd(),
  skillSourceDir,
  orchestrationSourceDir,
  pathEnv: process.env.PATH,
  stdin: process.stdin,
  stdout: process.stdout,
  stderr: process.stderr,
});

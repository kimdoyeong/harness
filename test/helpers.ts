import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PassThrough } from 'node:stream';
import type { TestContext } from 'node:test';
import { fileURLToPath } from 'node:url';

export const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const realSkillDir = path.join(repoRoot, '.claude/skills/ai-sdlc');
export const realOrchestrationDir = path.join(repoRoot, '.claude/skills/orchestration');
export const fakeHcPath = path.join(repoRoot, 'test/fixtures/hc-bin');

export function tmpDir(t: TestContext, name: string): string {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), `harness-${name}-`)));
  t.after(() => {
    fs.chmodSync(dir, 0o755);
    fs.rmSync(dir, { recursive: true, force: true });
  });
  return dir;
}

export function fakeSource(t: TestContext): string {
  const dir = tmpDir(t, 'source');
  fs.writeFileSync(path.join(dir, 'SKILL.md'), '# skill v1\n');
  fs.copyFileSync(path.join(realSkillDir, 'templates.md'), path.join(dir, 'templates.md'));
  return dir;
}

export const FAKE_ORCHESTRATION = '---\nname: orchestration\nmetadata:\n  installed-by: harness\n---\n# orchestration v1\n';

export function fakeOrchestration(t: TestContext): string {
  const dir = tmpDir(t, 'orchestration');
  fs.writeFileSync(path.join(dir, 'SKILL.md'), FAKE_ORCHESTRATION);
  return dir;
}

export function hashes(dir: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const entry of fs.readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || entry.name === '.DS_Store') continue;
    const file = path.join(entry.parentPath, entry.name);
    out[path.relative(dir, file)] = createHash('sha256').update(fs.readFileSync(file)).digest('hex');
  }
  return out;
}

export function capture(isTTY = false) {
  const chunks: string[] = [];
  return { isTTY, write: (s: string) => chunks.push(s), text: () => chunks.join('') };
}

export function fakeInput(text: string, isTTY: boolean): PassThrough & { isTTY: boolean } {
  const input = Object.assign(new PassThrough(), { isTTY });
  input.end(text);
  return input;
}

export function isolateGit(): void {
  process.env.GIT_CONFIG_GLOBAL = '/dev/null';
  process.env.GIT_CONFIG_NOSYSTEM = '1';
}

export function gitIn(cwd: string, args: string[]) {
  return spawnSync('git', ['-c', 'user.name=harness', '-c', 'user.email=harness@example.com', ...args], {
    cwd,
    encoding: 'utf8',
  });
}

export function gitRepo(t: TestContext, name: string): string {
  const dir = tmpDir(t, name);
  const result = gitIn(dir, ['init', '-q']);
  if (result.status !== 0) throw new Error(result.stderr);
  return dir;
}

export function specBlockAfter(marker: string): string {
  const spec = fs.readFileSync(path.join(repoRoot, 'docs/specs/cli.md'), 'utf8');
  const at = spec.indexOf(marker);
  if (at === -1) throw new Error(`spec에서 "${marker}"를 찾지 못했습니다`);
  const start = spec.indexOf('\n', spec.indexOf('```', at)) + 1;
  return `${spec.slice(start, spec.indexOf('\n```', start))}\n`;
}

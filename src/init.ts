import fs from 'node:fs';
import path from 'node:path';
import {
  CLAUDE_SETTINGS,
  CLAUDE_SETTINGS_FILE,
  CLAUDE_SETTINGS_HINT,
  CODEX_HOOKS,
  CODEX_HOOKS_FILE,
  HINT_COMMAND_JSON,
  LINT_SCRIPT_FILE,
  lintScript,
  PRE_COMMIT,
  PRE_COMMIT_LABEL,
  preCommitTarget,
} from './lint.ts';
import { AGENTS_MD, extractStatusTemplate } from './templates.ts';

export const SKILL_DEST = '.claude/skills/ai-sdlc';
export const CODEX_SKILL_DEST = '.agents/skills/ai-sdlc';
export const ORCHESTRATION_DEST = '.claude/skills/orchestration';
export const HARNESS_MARK = 'installed-by: harness';
export const CLAUDE_OPEN = '<!-- claude-code -->';
export const CLAUDE_CLOSE = '<!-- /claude-code -->';

export type Status = 'created' | 'updated' | 'unchanged' | 'skipped';

export interface InitResult {
  path: string;
  status: Status;
  note?: string;
  hintMissing?: boolean;
}

export interface LintOptions {
  command: string | null;
}

export interface InitOptions {
  targetDir: string;
  skillSourceDir: string;
  orchestrationSourceDir?: string;
  lint?: LintOptions;
}

interface Step {
  realTargetDir: string;
  results: InitResult[];
}

const EXISTS_NOTE = '이미 있음';
const NOT_OURS_NOTE = 'harness가 설치한 스킬이 아님';

const IGNORED = new Set(['.DS_Store']);

export class WriteError extends Error {
  results: InitResult[] = [];

  constructor(file: string, reason: string) {
    super(`쓰지 못했습니다: ${file} (${reason})`);
    this.name = 'WriteError';
  }
}

function onTarget<T>(rel: string, step: () => T): T {
  try {
    return step();
  } catch (error) {
    if (error instanceof WriteError) throw error;
    throw new WriteError(rel, error instanceof Error ? error.message : String(error));
  }
}

function listFiles(dir: string, prefix = ''): string[] {
  const entries = fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => !IGNORED.has(entry.name))
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const files: string[] = [];
  for (const entry of entries) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      files.push(...listFiles(path.join(dir, entry.name), rel));
    } else if (entry.isFile()) {
      files.push(rel);
    }
  }
  return files;
}

interface SourceFile {
  file: string;
  data: Buffer;
}

function readSkill(skillSourceDir: string): SourceFile[] {
  return listFiles(skillSourceDir).map((file) => ({
    file,
    data: fs.readFileSync(path.join(skillSourceDir, file)),
  }));
}

function readIfExists(file: string): Buffer | null {
  try {
    return fs.readFileSync(file);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
}

function exists(file: string): boolean {
  return fs.lstatSync(file, { throwIfNoEntry: false }) !== undefined;
}

function isInside(parent: string, child: string): boolean {
  const rel = path.relative(parent, child);
  const escapes = rel === '..' || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel);
  return !escapes;
}

function assertInsideTarget(realTargetDir: string, rel: string): string {
  const dest = path.resolve(realTargetDir, rel);
  if (!isInside(realTargetDir, dest)) {
    throw new WriteError(rel, '대상 폴더 밖의 경로입니다');
  }
  for (let current = dest; ; current = path.dirname(current)) {
    const stat = fs.lstatSync(current, { throwIfNoEntry: false });
    if (stat === undefined) continue;
    const real = stat.isSymbolicLink() && !fs.existsSync(current) ? null : fs.realpathSync(current);
    if (real === null || !isInside(realTargetDir, real)) {
      throw new WriteError(rel, '심볼릭 링크가 대상 폴더 밖을 가리킵니다');
    }
    return dest;
  }
}

const EXECUTABLE = 0o755;

function write(realTargetDir: string, rel: string, data: string | Buffer, executable = false): void {
  onTarget(rel, () => {
    const dest = assertInsideTarget(realTargetDir, rel);
    if (fs.lstatSync(dest, { throwIfNoEntry: false })?.isSymbolicLink()) {
      throw new WriteError(rel, '심볼릭 링크라서 덮어쓰지 않습니다');
    }
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, data);
    if (executable) fs.chmodSync(dest, EXECUTABLE);
  });
}

function syncSkill({ realTargetDir, dest, skill, results }: Step & { dest: string; skill: SourceFile[] }): void {
  for (const { file, data: source } of skill) {
    const rel = `${dest}/${file}`;
    const current = onTarget(rel, () => readIfExists(path.join(realTargetDir, rel)));

    if (current === null) {
      write(realTargetDir, rel, source);
      results.push({ path: rel, status: 'created' });
    } else if (current.equals(source)) {
      results.push({ path: rel, status: 'unchanged' });
    } else {
      write(realTargetDir, rel, source);
      results.push({ path: rel, status: 'updated' });
    }
  }
}

export function stripClaudeBlocks(file: string, data: Buffer): Buffer {
  if (!file.endsWith('.md')) return data;
  const unbalanced = () => new Error(`원본 ${file}의 claude-code 표시가 짝이 맞지 않습니다.`);
  const kept: string[] = [];
  let inBlock = false;
  let found = false;
  for (const line of data.toString('utf8').split(/(?<=\n)/)) {
    const bare = line.replace(/\r?\n$/, '');
    if (bare === CLAUDE_OPEN || bare === CLAUDE_CLOSE) {
      if ((bare === CLAUDE_OPEN) === inBlock) throw unbalanced();
      inBlock = !inBlock;
      found = true;
    } else if (!inBlock) {
      kept.push(line);
    }
  }
  if (inBlock) throw unbalanced();
  return found ? Buffer.from(kept.join(''), 'utf8') : data;
}

export function hasHarnessMark(data: Buffer): boolean {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(data.toString('utf8'));
  return match !== null && match[1].split(/\r?\n/).some((line) => line.trim() === HARNESS_MARK);
}

function isOursOrAbsent(dir: string): boolean {
  const stat = fs.lstatSync(dir, { throwIfNoEntry: false });
  if (stat === undefined) return true;
  if (!stat.isDirectory()) return false;
  const skillFile = path.join(dir, 'SKILL.md');
  if (fs.lstatSync(skillFile, { throwIfNoEntry: false })?.isFile() !== true) return false;
  return hasHarnessMark(fs.readFileSync(skillFile));
}

function syncOwnSkill(step: Step & { dest: string; skill: SourceFile[] }): void {
  const { realTargetDir, dest, results } = step;
  if (onTarget(`${dest}/`, () => isOursOrAbsent(path.join(realTargetDir, dest)))) {
    syncSkill(step);
    return;
  }
  results.push({ path: `${dest}/`, status: 'skipped', note: NOT_OURS_NOTE });
}

function createOnce({
  realTargetDir,
  rel,
  data,
  results,
  executable = false,
}: Step & { rel: string; data: () => string; executable?: boolean }): void {
  if (onTarget(rel, () => exists(path.join(realTargetDir, rel)))) {
    results.push({ path: rel, status: 'skipped', note: EXISTS_NOTE });
    return;
  }
  write(realTargetDir, rel, data(), executable);
  results.push({ path: rel, status: 'created' });
}

function shownPath(realTargetDir: string, file: string): string {
  return isInside(realTargetDir, file) ? path.relative(realTargetDir, file).split(path.sep).join('/') : file;
}

function createPreCommit({ realTargetDir, results }: Step): void {
  const target = onTarget(PRE_COMMIT_LABEL, () => preCommitTarget(realTargetDir));
  if ('note' in target) {
    results.push({ path: PRE_COMMIT_LABEL, status: 'skipped', note: target.note });
    return;
  }
  const shown = shownPath(realTargetDir, target.file);
  if (onTarget(shown, () => exists(target.file))) {
    const ours = onTarget(shown, () => readIfExists(target.file))?.equals(Buffer.from(PRE_COMMIT)) === true;
    results.push(ours ? { path: shown, status: 'unchanged' } : { path: shown, status: 'skipped', note: EXISTS_NOTE });
    return;
  }
  onTarget(shown, () => {
    fs.mkdirSync(path.dirname(target.file), { recursive: true });
    fs.writeFileSync(target.file, PRE_COMMIT);
    fs.chmodSync(target.file, EXECUTABLE);
  });
  results.push({ path: shown, status: 'created' });
}

function syncClaudeSettings({ realTargetDir, results, withLint }: Step & { withLint: boolean }): void {
  const rel = CLAUDE_SETTINGS_FILE;
  const file = path.join(realTargetDir, rel);
  const wanted = withLint ? CLAUDE_SETTINGS : CLAUDE_SETTINGS_HINT;
  const stat = onTarget(rel, () => fs.lstatSync(file, { throwIfNoEntry: false }));
  if (stat === undefined) {
    write(realTargetDir, rel, wanted);
    results.push({ path: rel, status: 'created' });
    return;
  }
  const current = stat.isFile() ? onTarget(rel, () => fs.readFileSync(file)) : null;
  if (current?.equals(Buffer.from(CLAUDE_SETTINGS)) || current?.equals(Buffer.from(wanted))) {
    results.push({ path: rel, status: 'unchanged' });
    return;
  }
  if (current?.equals(Buffer.from(CLAUDE_SETTINGS_HINT))) {
    write(realTargetDir, rel, wanted);
    results.push({ path: rel, status: 'updated' });
    return;
  }
  const hintMissing = !(current?.toString('utf8').includes(HINT_COMMAND_JSON) ?? false);
  results.push({ path: rel, status: 'skipped', note: EXISTS_NOTE, hintMissing });
}

function lintScriptData(command: string | null): () => string {
  return () => {
    if (command === null) throw new Error(`${LINT_SCRIPT_FILE}가 없는데 lint 명령도 없습니다`);
    return lintScript(command);
  };
}

function createLintHooks({ realTargetDir, results, lint }: Step & { lint: LintOptions }): void {
  createOnce({
    realTargetDir,
    rel: LINT_SCRIPT_FILE,
    data: lintScriptData(lint.command),
    results,
    executable: true,
  });
  createPreCommit({ realTargetDir, results });
  syncClaudeSettings({ realTargetDir, results, withLint: true });
  createOnce({ realTargetDir, rel: CODEX_HOOKS_FILE, data: () => CODEX_HOOKS, results });
}

function createDirOnce({ realTargetDir, rel, results }: Step & { rel: string }): void {
  if (onTarget(`${rel}/`, () => exists(path.join(realTargetDir, rel)))) {
    results.push({ path: `${rel}/`, status: 'skipped', note: EXISTS_NOTE });
    return;
  }
  write(realTargetDir, `${rel}/.gitkeep`, '');
  results.push({ path: `${rel}/.gitkeep`, status: 'created' });
}

export function init({ targetDir, skillSourceDir, orchestrationSourceDir, lint }: InitOptions): InitResult[] {
  const realTargetDir = fs.realpathSync(targetDir);
  const results: InitResult[] = [];

  const skill = readSkill(skillSourceDir);
  const codexSkill = skill.map(({ file, data }) => ({ file, data: stripClaudeBlocks(file, data) }));
  const orchestration = orchestrationSourceDir === undefined ? null : readSkill(orchestrationSourceDir);
  const statusMd = onTarget('docs/STATUS.md', () => exists(path.join(realTargetDir, 'docs/STATUS.md')))
    ? null
    : extractStatusTemplate(fs.readFileSync(path.join(skillSourceDir, 'templates.md'), 'utf8'));

  try {
    syncSkill({ realTargetDir, dest: SKILL_DEST, skill, results });
    syncSkill({ realTargetDir, dest: CODEX_SKILL_DEST, skill: codexSkill, results });
    if (orchestration) syncOwnSkill({ realTargetDir, dest: ORCHESTRATION_DEST, skill: orchestration, results });
    createOnce({ realTargetDir, rel: 'docs/STATUS.md', data: () => statusMd ?? '', results });
    createDirOnce({ realTargetDir, rel: 'docs/specs', results });
    createDirOnce({ realTargetDir, rel: 'docs/archive', results });
    createOnce({ realTargetDir, rel: 'AGENTS.md', data: () => AGENTS_MD, results });
    if (lint) createLintHooks({ realTargetDir, results, lint });
    else syncClaudeSettings({ realTargetDir, results, withLint: false });
  } catch (error) {
    if (error instanceof WriteError) error.results = results;
    throw error;
  }
  return results;
}

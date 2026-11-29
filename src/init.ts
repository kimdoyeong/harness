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

function hardLinkSkip(rel: string, stat: fs.Stats | undefined): InitResult | null {
  if (stat?.isFile() && stat.nlink >= 2) {
    return { path: rel, status: 'skipped', note: '하드 링크' };
  }
  return null;
}

function settingsAccessFailure(rel: string, error: unknown): InitResult {
  if (rel === CLAUDE_SETTINGS_FILE && !(error instanceof WriteError) && (error as NodeJS.ErrnoException).code !== 'ENOENT') {
    return { path: rel, status: 'skipped', note: EXISTS_NOTE, hintMissing: true };
  }
  throw error;
}

function write(realTargetDir: string, rel: string, data: string | Buffer, executable = false): InitResult {
  return onTarget(rel, () => {
    let dest: string;
    let fd: number | undefined;
    try {
      dest = assertInsideTarget(realTargetDir, rel);
      const stat = fs.lstatSync(dest, { throwIfNoEntry: false });
      if (stat?.isSymbolicLink()) {
        throw new WriteError(rel, '심볼릭 링크라서 덮어쓰지 않습니다');
      }
      const hardLink = hardLinkSkip(rel, stat);
      if (hardLink) return hardLink;
      if (stat !== undefined) fd = fs.openSync(dest, fs.constants.O_WRONLY | fs.constants.O_NOFOLLOW);
    } catch (error) {
      return settingsAccessFailure(rel, error);
    }
    if (fd === undefined) {
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, data, { flag: 'wx' });
      if (executable) fs.chmodSync(dest, EXECUTABLE);
      return { path: rel, status: 'created' };
    }

    try {
      const openedHardLink = hardLinkSkip(rel, fs.fstatSync(fd));
      if (openedHardLink) return openedHardLink;
      fs.ftruncateSync(fd, 0);
      fs.writeFileSync(fd, data);
      if (executable) fs.fchmodSync(fd, EXECUTABLE);
    } finally {
      fs.closeSync(fd);
    }
    return { path: rel, status: 'updated' };
  });
}

function syncSkill({ realTargetDir, dest, skill, results }: Step & { dest: string; skill: SourceFile[] }): void {
  for (const { file, data: source } of skill) {
    const rel = `${dest}/${file}`;
    const targetFile = path.join(realTargetDir, rel);
    const hardLink = onTarget(rel, () => hardLinkSkip(rel, fs.lstatSync(targetFile, { throwIfNoEntry: false })));
    if (hardLink) {
      results.push(hardLink);
      continue;
    }
    const current = onTarget(rel, () => readIfExists(targetFile));

    if (current?.equals(source)) {
      results.push({ path: rel, status: 'unchanged' });
    } else {
      results.push(write(realTargetDir, rel, source));
    }
  }
}

function syncCodexSkill(step: Step & { skill: SourceFile[] }): void {
  const { realTargetDir, results } = step;
  const sameDirectory = onTarget(`${CODEX_SKILL_DEST}/`, () => {
    const codexDir = path.join(realTargetDir, CODEX_SKILL_DEST);
    const claudeDir = path.join(realTargetDir, SKILL_DEST);
    const codexStat = fs.statSync(codexDir, { bigint: true, throwIfNoEntry: false });
    if (!codexStat?.isDirectory()) return false;
    const claudeStat = fs.statSync(claudeDir, { bigint: true, throwIfNoEntry: false });
    return claudeStat?.isDirectory() === true && codexStat.dev === claudeStat.dev && codexStat.ino === claudeStat.ino;
  });
  if (sameDirectory) {
    results.push({ path: `${CODEX_SKILL_DEST}/`, status: 'skipped', note: 'Claude Code용과 같은 폴더' });
    return;
  }
  syncSkill({ ...step, dest: CODEX_SKILL_DEST });
}

export function stripClaudeBlocks(file: string, data: Buffer): Buffer {
  if (!file.endsWith('.md')) return data;
  const unbalanced = () => new Error(`원본 ${file}의 claude-code 표시가 짝이 맞지 않습니다.`);
  const kept: string[] = [];
  let inBlock = false;
  let found = false;
  for (const line of data.toString('latin1').split(/(?<=\n)|(?<=\r)(?!\n)/)) {
    const bare = line.replace(/(?:\r\n|[\r\n])$/, '');
    if (bare === CLAUDE_OPEN || bare === CLAUDE_CLOSE) {
      if ((bare === CLAUDE_OPEN) === inBlock) throw unbalanced();
      inBlock = !inBlock;
      found = true;
    } else if (!inBlock) {
      kept.push(line);
    }
  }
  if (inBlock) throw unbalanced();
  return found ? Buffer.from(kept.join(''), 'latin1') : data;
}

export function hasHarnessMark(data: Buffer): boolean {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(data.toString('utf8'));
  return match !== null && match[1].split(/\r?\n/).some((line) => line.trim() === HARNESS_MARK);
}

function ownSkillSkip(realTargetDir: string, dest: string): InitResult | null {
  const dir = path.join(realTargetDir, dest);
  const stat = fs.lstatSync(dir, { throwIfNoEntry: false });
  if (stat === undefined) return null;
  const notOurs: InitResult = { path: `${dest}/`, status: 'skipped', note: NOT_OURS_NOTE };
  if (!stat.isDirectory()) return notOurs;
  const skillFile = path.join(dir, 'SKILL.md');
  const skillStat = fs.lstatSync(skillFile, { throwIfNoEntry: false });
  const hardLink = hardLinkSkip(`${dest}/SKILL.md`, skillStat);
  if (hardLink) return hardLink;
  return skillStat?.isFile() && hasHarnessMark(fs.readFileSync(skillFile)) ? null : notOurs;
}

function syncOwnSkill(step: Step & { dest: string; skill: SourceFile[] }): void {
  const { realTargetDir, dest, results } = step;
  const skipped = onTarget(`${dest}/`, () => ownSkillSkip(realTargetDir, dest));
  if (skipped) results.push(skipped);
  else syncSkill(step);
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
  results.push(write(realTargetDir, rel, data(), executable));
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
  let stat: fs.Stats | undefined;
  let current: Buffer | null = null;
  try {
    stat = fs.lstatSync(file, { throwIfNoEntry: false });
    const hardLink = hardLinkSkip(rel, stat);
    if (hardLink) {
      results.push(hardLink);
      return;
    }
    if (stat?.isFile()) current = fs.readFileSync(file);
  } catch (error) {
    results.push(onTarget(rel, () => settingsAccessFailure(rel, error)));
    return;
  }
  if (stat === undefined) {
    results.push(write(realTargetDir, rel, wanted));
    return;
  }
  if (current?.equals(Buffer.from(CLAUDE_SETTINGS)) || current?.equals(Buffer.from(wanted))) {
    results.push({ path: rel, status: 'unchanged' });
    return;
  }
  if (current?.equals(Buffer.from(CLAUDE_SETTINGS_HINT))) {
    results.push(write(realTargetDir, rel, wanted));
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
  results.push(write(realTargetDir, `${rel}/.gitkeep`, ''));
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
    syncCodexSkill({ realTargetDir, skill: codexSkill, results });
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

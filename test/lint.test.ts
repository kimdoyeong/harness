import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { test, type TestContext } from 'node:test';
import { init, type InitResult } from '../src/init.ts';
import {
  CLAUDE_SETTINGS,
  CLAUDE_SETTINGS_HINT,
  CODEX_HOOKS,
  detectLintCommand,
  HINT_COMMAND,
  HINT_COMMAND_JSON,
  HINT_LINE,
  LINT_SCRIPT_TEMPLATE,
  lintScript,
  PRE_COMMIT,
} from '../src/lint.ts';
import { fakeSource, gitIn, gitRepo, isolateGit, specBlockAfter, tmpDir } from './helpers.ts';

isolateGit();
delete process.env.HARNESS_SUBAGENT;

const GUIDE = 'lint가 실패했습니다. 아래 오류를 고치세요.\n';
const cannotRun = (code: number) =>
  `lint 명령을 실행하지 못해 검사하지 못했습니다(종료 코드 ${code}). PATH에 명령이 있고 실행할 수 있는지 확인하세요.\n`;

const lintResults = (results: InitResult[]) => results.slice(8);

function runLintScript(t: TestContext, command: string, env: NodeJS.ProcessEnv = {}) {
  const target = tmpDir(t, 'script');
  fs.mkdirSync(path.join(target, 'scripts'));
  fs.mkdirSync(path.join(target, 'sub'));
  fs.writeFileSync(path.join(target, 'marker'), '');
  fs.writeFileSync(path.join(target, 'noexec'), '#!/bin/sh\n');
  fs.writeFileSync(path.join(target, 'scripts/lint.sh'), lintScript(command));
  return spawnSync('sh', ['-u', '../scripts/lint.sh'], {
    cwd: path.join(target, 'sub'),
    encoding: 'utf8',
    env: { ...process.env, ...env },
  });
}

const outcome = (r: ReturnType<typeof spawnSync>) => ({ status: r.status, stdout: r.stdout, stderr: r.stderr });

test('R17: 성공하면 아무것도 출력하지 않고 0으로 끝난다', (t) => {
  assert.deepEqual(outcome(runLintScript(t, 'true')), { status: 0, stdout: '', stderr: '' });
  assert.deepEqual(outcome(runLintScript(t, 'echo ok; echo warn >&2')), { status: 0, stdout: '', stderr: '' });
});

test('R17: 실패하면 안내와 출력을 stderr에 쓰고 2로 끝난다', (t) => {
  assert.deepEqual(outcome(runLintScript(t, 'echo out; echo err >&2; exit 3')), {
    status: 2,
    stdout: '',
    stderr: `${GUIDE}out\nerr\n`,
  });
});

test('R17: 이은 명령의 앞 명령 stderr도 안내 아래에 담는다', (t) => {
  assert.deepEqual(outcome(runLintScript(t, 'echo first >&2 && false')), {
    status: 2,
    stdout: '',
    stderr: `${GUIDE}first\n`,
  });
});

test('R17: 하위 폴더에서 불러도 대상 루트에서 명령을 돌린다', (t) => {
  assert.equal(runLintScript(t, 'test -f marker').status, 0);
});

test('R17: lint 명령에 $가 들어가도 그대로 넣는다', () => {
  assert.ok(lintScript('echo $& $1').includes('harness_lint() {\n  echo $& $1\n}\n'));
});

test('R17: 괄호로 시작하거나 주석으로 끝나는 명령도 그대로 돈다', (t) => {
  assert.equal(runLintScript(t, '(true)').status, 0);
  assert.equal(runLintScript(t, 'true # 주석').status, 0);
  assert.deepEqual(outcome(runLintScript(t, '(cd / && echo hi; false)')), {
    status: 2,
    stdout: '',
    stderr: `${GUIDE}hi\n`,
  });
  assert.equal(runLintScript(t, 'false # 주석').status, 2);
});

test('R33: sh -u에서도 HARNESS_SUBAGENT가 비어 있지 않을 때만 lint를 건너뛴다', (t) => {
  assert.deepEqual(outcome(runLintScript(t, 'echo ran; false', { HARNESS_SUBAGENT: '1' })), {
    status: 0,
    stdout: '',
    stderr: '',
  });
  assert.deepEqual(outcome(runLintScript(t, 'echo ran; false', { HARNESS_SUBAGENT: '' })), {
    status: 2,
    stdout: '',
    stderr: `${GUIDE}ran\n`,
  });
  assert.deepEqual(outcome(runLintScript(t, 'echo ran; false')), {
    status: 2,
    stdout: '',
    stderr: `${GUIDE}ran\n`,
  });
});

test('R34: lint 명령을 찾지 못하면(127) 막지 않고 안내와 출력을 쓰고 1로 끝난다', (t) => {
  const result = runLintScript(t, '없는-명령-xyz');
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  assert.ok(result.stderr.startsWith(cannotRun(127)), result.stderr);
  assert.match(result.stderr, /없는-명령-xyz/);
});

test('R34: lint 명령을 실행할 수 없으면(126) 막지 않고 안내와 출력을 쓰고 1로 끝난다', (t) => {
  const result = runLintScript(t, './noexec');
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  assert.ok(result.stderr.startsWith(cannotRun(126)), result.stderr);
});

test('R19: 만드는 파일의 내용은 spec에 적힌 그대로다', () => {
  assert.equal(LINT_SCRIPT_TEMPLATE, specBlockAfter('`scripts/lint.sh` (실행 권한 있음)'));
  assert.equal(PRE_COMMIT, specBlockAfter('git `pre-commit` (실행 권한 있음)'));
  assert.equal(CLAUDE_SETTINGS_HINT, specBlockAfter('`.claude/settings.json` (lint hook을 만들지 않는 실행)\n```json'));
  assert.equal(CLAUDE_SETTINGS, specBlockAfter('`.claude/settings.json` (lint hook을 만드는 실행)\n```json'));
  assert.equal(HINT_LINE, specBlockAfter('hook 줄(R36):').trimEnd());
  assert.equal(CODEX_HOOKS, specBlockAfter('`.codex/hooks.json`\n```json'));
});

test('R18, R19: git 저장소에 네 파일을 만들고 스크립트와 hook은 실행 권한이 있다', (t) => {
  const target = gitRepo(t, 'repo');

  const results = init({ targetDir: target, skillSourceDir: fakeSource(t), lint: { command: 'true' } });

  assert.deepEqual(lintResults(results), [
    { path: 'scripts/lint.sh', status: 'created' },
    { path: '.git/hooks/pre-commit', status: 'created' },
    { path: '.claude/settings.json', status: 'created' },
    { path: '.codex/hooks.json', status: 'created' },
  ]);
  assert.equal(fs.readFileSync(path.join(target, 'scripts/lint.sh'), 'utf8'), lintScript('true'));
  assert.equal(fs.readFileSync(path.join(target, '.git/hooks/pre-commit'), 'utf8'), PRE_COMMIT);
  assert.equal(fs.readFileSync(path.join(target, '.claude/settings.json'), 'utf8'), CLAUDE_SETTINGS);
  assert.equal(fs.readFileSync(path.join(target, '.codex/hooks.json'), 'utf8'), CODEX_HOOKS);
  for (const file of ['scripts/lint.sh', '.git/hooks/pre-commit']) {
    assert.equal(fs.statSync(path.join(target, file)).mode & 0o777, 0o755, file);
  }
});

test('R18: lint가 실패하면 커밋이 실패하고, 성공하면 커밋된다', (t) => {
  for (const [command, committed] of [
    ['false', false],
    ['true', true],
  ] as const) {
    const target = gitRepo(t, 'repo');
    init({ targetDir: target, skillSourceDir: fakeSource(t), lint: { command } });
    fs.writeFileSync(path.join(target, 'a.txt'), 'a\n');
    gitIn(target, ['add', 'a.txt']);

    const commit = gitIn(target, ['commit', '-q', '-m', 'a']);

    assert.equal(commit.status === 0, committed, command);
    assert.equal(gitIn(target, ['rev-parse', '--verify', '-q', 'HEAD']).status === 0, committed, command);
    if (!committed) assert.ok(commit.stderr.startsWith(GUIDE), commit.stderr);
  }
});

test('R18: pre-commit이 이미 있으면 건드리지 않는다', (t) => {
  const target = gitRepo(t, 'repo');
  const hook = path.join(target, '.git/hooks/pre-commit');
  fs.writeFileSync(hook, '#!/bin/sh\nexit 0\n');

  const results = init({ targetDir: target, skillSourceDir: fakeSource(t), lint: { command: 'true' } });

  assert.deepEqual(lintResults(results)[1], { path: '.git/hooks/pre-commit', status: 'skipped', note: '이미 있음' });
  assert.equal(fs.readFileSync(hook, 'utf8'), '#!/bin/sh\nexit 0\n');
});

test('R18: core.hooksPath가 있으면 git hook을 만들지 않는다', (t) => {
  const target = gitRepo(t, 'repo');
  gitIn(target, ['config', 'core.hooksPath', '.husky']);

  const results = init({ targetDir: target, skillSourceDir: fakeSource(t), lint: { command: 'true' } });

  assert.deepEqual(lintResults(results)[1], {
    path: 'git pre-commit',
    status: 'skipped',
    note: 'core.hooksPath가 설정돼 있음',
  });
  assert.equal(fs.existsSync(path.join(target, '.husky')), false);
  assert.equal(fs.existsSync(path.join(target, '.git/hooks/pre-commit')), false);
});

test('R18: git 저장소가 아니면 git hook만 건너뛴다', (t) => {
  const target = tmpDir(t, 'plain');

  const results = init({ targetDir: target, skillSourceDir: fakeSource(t), lint: { command: 'true' } });

  assert.deepEqual(lintResults(results), [
    { path: 'scripts/lint.sh', status: 'created' },
    { path: 'git pre-commit', status: 'skipped', note: 'git 저장소가 아님' },
    { path: '.claude/settings.json', status: 'created' },
    { path: '.codex/hooks.json', status: 'created' },
  ]);
});

test('R19: 에이전트 hook 파일이 이미 있으면 내용과 수정 시각이 그대로다', (t) => {
  const target = tmpDir(t, 'plain');
  fs.mkdirSync(path.join(target, '.claude'));
  fs.mkdirSync(path.join(target, '.codex'));
  fs.writeFileSync(path.join(target, '.claude/settings.json'), '{}\n');
  fs.writeFileSync(path.join(target, '.codex/hooks.json'), '{"hooks":{}}\n');
  const before = ['.claude/settings.json', '.codex/hooks.json'].map((f) => fs.statSync(path.join(target, f)).mtimeMs);

  const results = init({ targetDir: target, skillSourceDir: fakeSource(t), lint: { command: 'true' } });

  assert.deepEqual(lintResults(results).slice(2), [
    { path: '.claude/settings.json', status: 'skipped', note: '이미 있음', hintMissing: true },
    { path: '.codex/hooks.json', status: 'skipped', note: '이미 있음' },
  ]);
  assert.equal(fs.readFileSync(path.join(target, '.claude/settings.json'), 'utf8'), '{}\n');
  assert.equal(fs.readFileSync(path.join(target, '.codex/hooks.json'), 'utf8'), '{"hooks":{}}\n');
  const after = ['.claude/settings.json', '.codex/hooks.json'].map((f) => fs.statSync(path.join(target, f)).mtimeMs);
  assert.deepEqual(after, before);
});

test('R20: scripts/lint.sh가 있으면 빠진 hook만 만들고 스크립트는 그대로다', (t) => {
  const target = gitRepo(t, 'repo');
  const source = fakeSource(t);
  init({ targetDir: target, skillSourceDir: source, lint: { command: 'true' } });
  fs.writeFileSync(path.join(target, 'scripts/lint.sh'), '#!/bin/sh\nmy own\n');
  fs.rmSync(path.join(target, '.git/hooks/pre-commit'));

  const results = init({ targetDir: target, skillSourceDir: source, lint: { command: null } });

  assert.deepEqual(lintResults(results), [
    { path: 'scripts/lint.sh', status: 'skipped', note: '이미 있음' },
    { path: '.git/hooks/pre-commit', status: 'created' },
    { path: '.claude/settings.json', status: 'unchanged' },
    { path: '.codex/hooks.json', status: 'skipped', note: '이미 있음' },
  ]);
  assert.equal(fs.readFileSync(path.join(target, 'scripts/lint.sh'), 'utf8'), '#!/bin/sh\nmy own\n');
});

test('R20: scripts/lint.sh도 명령도 없으면 오류로 끝난다', (t) => {
  const target = tmpDir(t, 'plain');

  assert.throws(
    () => init({ targetDir: target, skillSourceDir: fakeSource(t), lint: { command: null } }),
    /scripts\/lint\.sh가 없는데 lint 명령도 없습니다/,
  );
  assert.equal(fs.existsSync(path.join(target, 'scripts')), false);
});

test('R22: worktree가 대상이면 원래 저장소의 hook 폴더에만 쓰고 절대 경로로 보고한다', (t) => {
  const main = gitRepo(t, 'main');
  gitIn(main, ['commit', '-q', '--allow-empty', '-m', 'init']);
  const worktree = path.join(tmpDir(t, 'wt-parent'), 'wt');
  assert.equal(gitIn(main, ['worktree', 'add', '-q', worktree]).status, 0);
  const realWorktree = fs.realpathSync(worktree);

  const results = init({ targetDir: realWorktree, skillSourceDir: fakeSource(t), lint: { command: 'true' } });

  const hook = path.join(main, '.git/hooks/pre-commit');
  assert.deepEqual(lintResults(results)[1], { path: hook, status: 'created' });
  assert.equal(fs.readFileSync(hook, 'utf8'), PRE_COMMIT);
  assert.equal(fs.statSync(path.join(realWorktree, '.git')).isFile(), true);
});

test('lint를 주지 않으면 lint hook 파일을 만들지 않고 .claude/settings.json은 orchestration hook만 든다', (t) => {
  const target = gitRepo(t, 'repo');

  const results = init({ targetDir: target, skillSourceDir: fakeSource(t) });

  assert.deepEqual(results.slice(8), [{ path: '.claude/settings.json', status: 'created' }]);
  for (const file of ['scripts', '.codex', '.git/hooks/pre-commit']) {
    assert.equal(fs.existsSync(path.join(target, file)), false, file);
  }
  assert.equal(readSettings(target), CLAUDE_SETTINGS_HINT);
});

const readSettings = (target: string) => fs.readFileSync(path.join(target, '.claude/settings.json'), 'utf8');

const settingsResult = (results: InitResult[]) => results.find((r) => r.path === '.claude/settings.json');

function withSettings(t: TestContext, content: string): string {
  const target = tmpDir(t, 'plain');
  fs.mkdirSync(path.join(target, '.claude'));
  fs.writeFileSync(path.join(target, '.claude/settings.json'), content);
  return target;
}

test('R35: harness가 만든 내용이면 다시 실행해도 unchanged이고, lint를 켜면 orchestration hook만 든 것을 두 hook으로 고친다', (t) => {
  const source = fakeSource(t);
  const cases: [string, boolean, InitResult['status'], string][] = [
    [CLAUDE_SETTINGS_HINT, false, 'unchanged', CLAUDE_SETTINGS_HINT],
    [CLAUDE_SETTINGS_HINT, true, 'updated', CLAUDE_SETTINGS],
    [CLAUDE_SETTINGS, false, 'unchanged', CLAUDE_SETTINGS],
    [CLAUDE_SETTINGS, true, 'unchanged', CLAUDE_SETTINGS],
  ];
  for (const [content, withLint, status, after] of cases) {
    const target = withSettings(t, content);
    const results = init({ targetDir: target, skillSourceDir: source, lint: withLint ? { command: 'true' } : undefined });
    assert.deepEqual(settingsResult(results), { path: '.claude/settings.json', status }, `${withLint} ${status}`);
    assert.equal(readSettings(target), after, `${withLint} ${status}`);
  }
});

test('R7, R35: 하드 링크된 설정의 Stop hook 갱신을 건너뛰고 두 경로를 보존한다', (t) => {
  const target = tmpDir(t, 'target');
  const outside = path.join(tmpDir(t, 'outside'), 'settings.json');
  const file = path.join(target, '.claude/settings.json');
  fs.writeFileSync(outside, CLAUDE_SETTINGS_HINT);
  fs.mkdirSync(path.join(target, '.claude'));
  fs.linkSync(outside, file);

  const results = init({ targetDir: target, skillSourceDir: fakeSource(t), lint: { command: 'true' } });

  assert.deepEqual(settingsResult(results), { path: '.claude/settings.json', status: 'skipped', note: '하드 링크' });
  assert.equal(readSettings(target), CLAUDE_SETTINGS_HINT);
  assert.equal(fs.readFileSync(outside, 'utf8'), CLAUDE_SETTINGS_HINT);
  const stat = fs.statSync(file, { bigint: true });
  assert.equal(stat.ino, fs.statSync(outside, { bigint: true }).ino);
  assert.equal(stat.nlink, 2n);
});

test('R35: harness가 만든 내용이 아니면 내용과 수정 시각이 그대로이고, hook 명령이 있는지 남긴다', (t) => {
  const source = fakeSource(t);
  const lintOnly = CLAUDE_SETTINGS.replace(/ {4}"UserPromptSubmit": \[[\s\S]*?\n {4}\],\n/, '');
  assert.ok(!lintOnly.includes('UserPromptSubmit'));
  const cases: [string, boolean][] = [
    ['{}\n', true],
    [lintOnly, true],
    [`{"hooks":{"UserPromptSubmit":[{"hooks":[{"type":"command","command":${HINT_COMMAND_JSON}}]}]}}\n`, false],
  ];
  for (const [content, hintMissing] of cases) {
    for (const lint of [undefined, { command: 'true' }]) {
      const target = withSettings(t, content);
      const file = path.join(target, '.claude/settings.json');
      const before = fs.statSync(file).mtimeMs;
      const results = init({ targetDir: target, skillSourceDir: source, lint });
      assert.deepEqual(settingsResult(results), { path: '.claude/settings.json', status: 'skipped', note: '이미 있음', hintMissing });
      assert.equal(readSettings(target), content);
      assert.equal(fs.statSync(file).mtimeMs, before);
    }
  }
});

test('R35: .claude/settings.json이 링크면 따라가 고치지 않는다', (t) => {
  const target = tmpDir(t, 'plain');
  const outside = path.join(tmpDir(t, 'outside'), 'settings.json');
  fs.writeFileSync(outside, CLAUDE_SETTINGS_HINT);
  fs.mkdirSync(path.join(target, '.claude'));
  fs.symlinkSync(outside, path.join(target, '.claude/settings.json'));

  const results = init({ targetDir: target, skillSourceDir: fakeSource(t), lint: { command: 'true' } });

  assert.deepEqual(settingsResult(results), { path: '.claude/settings.json', status: 'skipped', note: '이미 있음', hintMissing: true });
  assert.equal(fs.readFileSync(outside, 'utf8'), CLAUDE_SETTINGS_HINT);
});

test('R36: sh -u에서도 HARNESS_SUBAGENT가 비어 있지 않을 때만 orchestration hook 출력을 생략한다', () => {
  for (const settings of [CLAUDE_SETTINGS_HINT, CLAUDE_SETTINGS]) {
    const parsed = JSON.parse(settings) as { hooks: { UserPromptSubmit: { hooks: { command: string }[] }[] } };
    assert.equal(parsed.hooks.UserPromptSubmit[0].hooks[0].command, HINT_COMMAND);
  }
  const runHook = (env: NodeJS.ProcessEnv) => {
    const result = spawnSync('sh', ['-uc', HINT_COMMAND], { encoding: 'utf8', env: { ...process.env, ...env } });
    return { status: result.status, stdout: result.stdout, stderr: result.stderr };
  };
  assert.deepEqual(runHook({ HARNESS_SUBAGENT: '1' }), { status: 0, stdout: '', stderr: '' });
  assert.deepEqual(runHook({ HARNESS_SUBAGENT: '' }), { status: 0, stdout: `${HINT_LINE}\n`, stderr: '' });
  assert.deepEqual(runHook({}), { status: 0, stdout: `${HINT_LINE}\n`, stderr: '' });
});

function projectWith(t: TestContext, files: Record<string, string>): string {
  const dir = tmpDir(t, 'project');
  for (const [file, content] of Object.entries(files)) fs.writeFileSync(path.join(dir, file), content);
  return dir;
}

const withLint = (extra: Record<string, unknown> = {}) => JSON.stringify({ ...extra, scripts: { lint: 'eslint .' } });

test('R21: packageManager 필드의 이름을 쓴다', (t) => {
  assert.equal(
    detectLintCommand(projectWith(t, { 'package.json': withLint({ packageManager: 'pnpm@12.21.0' }) })),
    'pnpm run lint',
  );
  assert.equal(
    detectLintCommand(projectWith(t, { 'package.json': withLint({ packageManager: 'yarn@4.1.0' }), 'pnpm-lock.yaml': '' })),
    'yarn run lint',
  );
});

test('R21: packageManager가 없으면 잠금 파일로 정하고, 그것도 없으면 npm이다', (t) => {
  for (const [lockfile, pm] of [
    ['pnpm-lock.yaml', 'pnpm'],
    ['yarn.lock', 'yarn'],
    ['bun.lock', 'bun'],
    ['bun.lockb', 'bun'],
  ]) {
    assert.equal(detectLintCommand(projectWith(t, { 'package.json': withLint(), [lockfile]: '' })), `${pm} run lint`);
  }
  assert.equal(detectLintCommand(projectWith(t, { 'package.json': withLint() })), 'npm run lint');
  assert.equal(
    detectLintCommand(projectWith(t, { 'package.json': withLint({ packageManager: '' }), 'yarn.lock': '' })),
    'yarn run lint',
  );
});

test('R21: package.json이 없거나 깨졌거나 scripts.lint가 없으면 기본값이 없다', (t) => {
  for (const files of [
    {} as Record<string, string>,
    { 'package.json': '{ not json' },
    { 'package.json': 'null' },
    { 'package.json': '{}' },
    { 'package.json': '{"scripts": null}' },
    { 'package.json': '{"scripts": {"test": "node --test"}}' },
    { 'package.json': '{"scripts": {"lint": 1}}' },
  ]) {
    assert.equal(detectLintCommand(projectWith(t, files)), null, JSON.stringify(files));
  }
});

test('R18: 최상위에 scripts/lint.sh가 없는 브랜치에서는 hook이 커밋을 막지 않는다', (t) => {
  const target = gitRepo(t, 'repo');
  init({ targetDir: target, skillSourceDir: fakeSource(t), lint: { command: 'false' } });
  fs.rmSync(path.join(target, 'scripts/lint.sh'));
  fs.writeFileSync(path.join(target, 'a.txt'), 'a\n');
  gitIn(target, ['add', 'a.txt']);

  const commit = gitIn(target, ['commit', '-q', '-m', 'a']);

  assert.equal(commit.status, 0, commit.stderr);
  assert.equal(commit.stderr, '');
});

test('R18, R22: worktree에서 켠 hook은 scripts/lint.sh가 없는 원래 checkout의 커밋을 막지 않는다', (t) => {
  const main = gitRepo(t, 'main');
  gitIn(main, ['commit', '-q', '--allow-empty', '-m', 'init']);
  const worktree = path.join(tmpDir(t, 'wt-parent'), 'wt');
  gitIn(main, ['worktree', 'add', '-q', worktree]);
  init({ targetDir: fs.realpathSync(worktree), skillSourceDir: fakeSource(t), lint: { command: 'false' } });
  fs.writeFileSync(path.join(main, 'a.txt'), 'a\n');
  gitIn(main, ['add', 'a.txt']);

  assert.equal(gitIn(main, ['commit', '-q', '-m', 'a']).status, 0);
  fs.writeFileSync(path.join(worktree, 'b.txt'), 'b\n');
  gitIn(worktree, ['add', 'b.txt']);
  assert.notEqual(gitIn(worktree, ['commit', '-q', '-m', 'b']).status, 0);
});

test('R18: harness가 만든 pre-commit이 그대로 있으면 unchanged다', (t) => {
  const target = gitRepo(t, 'repo');
  const source = fakeSource(t);
  init({ targetDir: target, skillSourceDir: source, lint: { command: 'true' } });

  const results = init({ targetDir: target, skillSourceDir: source, lint: { command: null } });

  assert.deepEqual(lintResults(results)[1], { path: '.git/hooks/pre-commit', status: 'unchanged' });
});

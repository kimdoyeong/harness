import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { run } from '../src/cli.ts';
import { CLAUDE_SETTINGS, CLAUDE_SETTINGS_HINT, HINT_COMMAND_JSON, lintScript } from '../src/lint.ts';
import {
  capture,
  fakeHcPath,
  fakeInput,
  FAKE_ORCHESTRATION,
  fakeOrchestration,
  fakeSource,
  gitIn,
  gitRepo,
  hashes,
  isolateGit,
  realOrchestrationDir,
  repoRoot,
  specBlockAfter,
  tmpDir,
} from './helpers.ts';

isolateGit();

const bin = path.join(repoRoot, 'bin/harness.ts');

const withPath = (pathEnv: string) => ({ ...process.env, PATH: pathEnv });

const USAGE = '사용법: harness init [--lint | --lint-command <명령>]';

const HELP = `${USAGE}

  init    현재 폴더에 ai-sdlc 스킬, orchestration 스킬, docs 뼈대, AGENTS.md를 만든다.
          ai-sdlc는 Claude Code용 .claude/skills/와 Codex용 .agents/skills/에 함께 넣고,
          orchestration은 Claude Code용 .claude/skills/에만 넣고, 요청마다 그 스킬을 먼저 읽게 하는
          hook을 .claude/settings.json에 넣는다.
          스킬 파일은 항상 최신으로 덮어쓴다(하드 링크인 파일은 건너뛴다).
          이미 있는 docs와 AGENTS.md, harness가 설치하지 않은 .claude/skills/orchestration/,
          harness가 만들지 않은 .claude/settings.json은 건드리지 않는다.
          터미널에서는 lint를 hook으로 강제할지 묻는다.

  --lint                  묻지 않고 lint hook을 만든다. lint 명령은 package.json의 lint 스크립트에서 찾는다.
  --lint-command <명령>   묻지 않고 이 명령으로 lint hook을 만든다.
`;

async function runCli(argv: string[]) {
  const stdout = capture();
  const stderr = capture();
  const code = await run({
    argv,
    cwd: '/nonexistent',
    skillSourceDir: '/nonexistent',
    orchestrationSourceDir: '/nonexistent',
    pathEnv: fakeHcPath,
    stdin: fakeInput('', false),
    stdout,
    stderr,
  });
  return { code, stdout: stdout.text(), stderr: stderr.text() };
}

test('인자가 없으면 사용법을 출력하고 0으로 끝난다', async () => {
  assert.deepEqual(await runCli([]), { code: 0, stdout: HELP, stderr: '' });
});

test('--help는 사용법을 출력하고 0으로 끝난다', async () => {
  assert.deepEqual(await runCli(['--help']), { code: 0, stdout: HELP, stderr: '' });
});

test('모르는 명령은 stderr에 사용법을 쓰고 1로 끝난다', async () => {
  assert.deepEqual(await runCli(['foo']), {
    code: 1,
    stdout: '',
    stderr: `알 수 없는 명령: foo\n${USAGE}\n`,
  });
});

test('모르는 옵션은 1로 끝난다', async () => {
  assert.deepEqual(await runCli(['init', '--foo']), {
    code: 1,
    stdout: '',
    stderr: `알 수 없는 명령: init --foo\n${USAGE}\n`,
  });
});

test('init 뒤의 추가 인자는 1로 끝난다', async () => {
  assert.deepEqual(await runCli(['init', 'extra']), {
    code: 1,
    stdout: '',
    stderr: `알 수 없는 명령: init extra\n${USAGE}\n`,
  });
});

test('bin: --help는 0, 모르는 명령은 1', async () => {
  const help = spawnSync(process.execPath, [bin, '--help'], { encoding: 'utf8' });
  assert.equal(help.status, 0);
  assert.equal(help.stdout, HELP);

  const unknown = spawnSync(process.execPath, [bin, 'foo'], { encoding: 'utf8' });
  assert.equal(unknown.status, 1);
  assert.equal(unknown.stderr, `알 수 없는 명령: foo\n${USAGE}\n`);
});

interface InitRun {
  argv?: string[];
  input?: string;
  tty?: boolean;
  orchestration?: string;
  pathEnv?: string;
}

async function runInit(
  target: string,
  source: string,
  { argv = ['init'], input = '', tty = false, orchestration = realOrchestrationDir, pathEnv = fakeHcPath }: InitRun = {},
) {
  const stdout = capture(tty);
  const stderr = capture();
  const code = await run({
    argv,
    cwd: target,
    skillSourceDir: source,
    orchestrationSourceDir: orchestration,
    pathEnv,
    stdin: fakeInput(input, tty),
    stdout,
    stderr,
  });
  return { code, stdout: stdout.text(), stderr: stderr.text() };
}

const ASK = 'lint를 hook으로 강제할까요? 커밋할 때와 에이전트가 작업을 끝낼 때 lint를 돌리고, 실패하면 막습니다. [y/N] ';
const NOT_ASKED =
  'lint hook을 만들지 않았습니다. 묻지 않고 만들려면 harness init --lint 나 harness init --lint-command "<명령>" 을 실행하세요.';
const TRUST =
  'lint hook: Claude Code는 이 폴더의 작업 공간 신뢰를 수락해야, Codex는 이 프로젝트를 신뢰하고 /hooks에서 hook을 신뢰해야 돕니다.';
const ORCHESTRATION_TRUST = 'orchestration hook: Claude Code는 이 폴더의 작업 공간 신뢰를 수락해야 돕니다.';
const HINT_MISSING = `.claude/settings.json이 이미 있어 orchestration hook을 넣지 않았습니다. 그 파일의 "hooks" 객체(없으면 만들어서)에 "UserPromptSubmit" 배열이 없으면 만들고, 그 배열에 다음 항목을 더하세요: { "hooks": [{ "type": "command", "command": ${HINT_COMMAND_JSON} }] }`;
const NEXT = '다음: AGENTS.md의 <TODO>에 실제 명령을 적고, Claude Code에서 /ai-sdlc, Codex에서 $ai-sdlc 를 실행하세요.';
const BASE = `  created    .claude/skills/ai-sdlc/SKILL.md
  created    .claude/skills/ai-sdlc/templates.md
  created    .agents/skills/ai-sdlc/SKILL.md
  created    .agents/skills/ai-sdlc/templates.md
  created    .claude/skills/orchestration/SKILL.md
  created    docs/STATUS.md
  created    docs/specs/.gitkeep
  created    docs/archive/.gitkeep
  created    AGENTS.md
`;
const CREATED = `${BASE}  created    .claude/settings.json
`;
const IGNORED =
  'scripts/lint.sh가 이미 있어 --lint-command의 명령을 쓰지 않았습니다. 명령을 바꾸려면 scripts/lint.sh를 고치세요.';
const GIT_HOOK_MISSING =
  'git pre-commit을 만들지 않았습니다. 기존 hook에 sh scripts/lint.sh 를 더하면 커밋할 때도 lint를 돕니다.';
const HC_MISSING =
  'hc(herdr-core)를 찾지 못했습니다. orchestration 스킬을 쓸 때 hc가 없으면 하위 에이전트를 Claude Code의 Agent 도구로 띄웁니다.';
const LINT_FILES = ['scripts/lint.sh', '.codex/hooks.json', '.git/hooks/pre-commit'];

const settingsIn = (target: string) => fs.readFileSync(path.join(target, '.claude/settings.json'), 'utf8');

function lintFilesIn(target: string): string[] {
  return LINT_FILES.filter((file) => fs.existsSync(path.join(target, file)));
}

function withLintScript(target: string, packageManager?: string): void {
  const pkg = { ...(packageManager ? { packageManager } : {}), scripts: { lint: 'eslint .' } };
  fs.writeFileSync(path.join(target, 'package.json'), `${JSON.stringify(pkg)}\n`);
}

test('R5: 첫 실행과 두 번째 실행의 출력이 spec의 예시와 같다', async (t) => {
  const source = fakeSource(t);
  const target = tmpDir(t, 'target');

  assert.deepEqual(await runInit(target, source, { input: '\n', tty: true }), {
    code: 0,
    stderr: '',
    stdout: `${ASK}harness init: ${target}

  created    .claude/skills/ai-sdlc/SKILL.md
  created    .claude/skills/ai-sdlc/templates.md
  created    .agents/skills/ai-sdlc/SKILL.md
  created    .agents/skills/ai-sdlc/templates.md
  created    .claude/skills/orchestration/SKILL.md
  created    docs/STATUS.md
  created    docs/specs/.gitkeep
  created    docs/archive/.gitkeep
  created    AGENTS.md
  created    .claude/settings.json

다음: AGENTS.md의 <TODO>에 실제 명령을 적고, Claude Code에서 /ai-sdlc, Codex에서 $ai-sdlc 를 실행하세요.
${ORCHESTRATION_TRUST}
`,
  });

  fs.writeFileSync(path.join(source, 'SKILL.md'), '# skill v2\n');

  assert.deepEqual(await runInit(target, source, { input: '\n', tty: true }), {
    code: 0,
    stderr: '',
    stdout: `${ASK}harness init: ${target}

  updated    .claude/skills/ai-sdlc/SKILL.md
  unchanged  .claude/skills/ai-sdlc/templates.md
  updated    .agents/skills/ai-sdlc/SKILL.md
  unchanged  .agents/skills/ai-sdlc/templates.md
  unchanged  .claude/skills/orchestration/SKILL.md
  skipped    docs/STATUS.md (이미 있음)
  skipped    docs/specs/ (이미 있음)
  skipped    docs/archive/ (이미 있음)
  skipped    AGENTS.md (이미 있음)
  unchanged  .claude/settings.json
`,
  });
});

test('R9: 쓰지 못하면 경로와 이유를 stderr에 쓰고 1로 끝난다', async (t) => {
  if (process.getuid?.() === 0) return t.skip('root는 읽기 전용 폴더에도 쓸 수 있다');
  const source = fakeSource(t);
  const target = tmpDir(t, 'target');
  fs.chmodSync(target, 0o555);

  const result = await runInit(target, source);

  assert.equal(result.code, 1);
  assert.match(result.stderr, /^쓰지 못했습니다: \.claude\/skills\/ai-sdlc\/SKILL\.md \(EACCES: .+\)\n$/);
  assert.equal(result.stdout, `harness init: ${target}\n\n`);
  assert.deepEqual(fs.readdirSync(target), []);
});

test('R9: 중간에 실패하면 그때까지 한 일을 출력한다', async (t) => {
  if (process.getuid?.() === 0) return t.skip('root는 읽기 전용 폴더에도 쓸 수 있다');
  const source = fakeSource(t);
  const target = tmpDir(t, 'target');
  fs.mkdirSync(path.join(target, 'docs'));
  fs.chmodSync(path.join(target, 'docs'), 0o555);

  const result = await runInit(target, source);
  fs.chmodSync(path.join(target, 'docs'), 0o755);

  assert.equal(result.code, 1);
  assert.match(result.stderr, /^쓰지 못했습니다: docs\/STATUS\.md \(EACCES: .+\)\n$/);
  assert.ok(result.stdout.includes('  created    .claude/skills/ai-sdlc/SKILL.md\n'));
});

test('templates.md에 STATUS 양식이 없으면 아무것도 쓰지 않고 1로 끝난다', async (t) => {
  const source = fakeSource(t);
  fs.writeFileSync(path.join(source, 'templates.md'), '# 양식 없음\n');
  const target = tmpDir(t, 'target');

  const result = await runInit(target, source);

  assert.equal(result.code, 1);
  assert.equal(result.stderr, '오류: templates.md에서 "## docs/STATUS.md" 절을 찾지 못했습니다.\n');
  assert.deepEqual(fs.readdirSync(target), []);
});

test('R32: 원본의 claude-code 표시가 짝이 맞지 않으면 아무것도 쓰지 않고 오류를 쓰고 1로 끝난다', async (t) => {
  const source = fakeSource(t);
  fs.writeFileSync(path.join(source, 'SKILL.md'), '# skill\n<!-- claude-code -->\n');
  const target = tmpDir(t, 'target');

  const result = await runInit(target, source);

  assert.equal(result.code, 1);
  assert.equal(result.stderr, '오류: 원본 SKILL.md의 claude-code 표시가 짝이 맞지 않습니다.\n');
  assert.deepEqual(fs.readdirSync(target), []);
});

test('R32: Codex용 ai-sdlc가 Claude Code용 폴더의 링크면 한 줄로 건너뛰고 0으로 끝난다', async (t) => {
  const target = tmpDir(t, 'target');
  const source = fakeSource(t);
  const content = '# skill\n<!-- claude-code -->\nClaude Code용\n<!-- /claude-code -->\n';
  fs.writeFileSync(path.join(source, 'SKILL.md'), content);
  fs.mkdirSync(path.join(target, '.agents/skills'), { recursive: true });
  fs.symlinkSync('../../.claude/skills/ai-sdlc', path.join(target, '.agents/skills/ai-sdlc'));

  const result = await runInit(target, source);

  const example = specBlockAfter('### Claude Code용과 Codex용 ai-sdlc가 같은 폴더인 경우 (R32)');
  assert.deepEqual(result, {
    code: 0,
    stderr: '',
    stdout: example
      .replace('$ harness init < /dev/null\n', '')
      .replace('/Users/me/some-project', target)
      .replace('$ echo $?\n0\n', ''),
  });
  assert.equal(fs.readFileSync(path.join(target, '.claude/skills/ai-sdlc/SKILL.md'), 'utf8'), content);
});

test('bin: 임시 폴더에서 init을 실행하면 실제 스킬이 설치된다', async (t) => {
  const target = tmpDir(t, 'target');

  const result = spawnSync(process.execPath, [bin, 'init'], { cwd: target, encoding: 'utf8', env: withPath(fakeHcPath) });

  assert.equal(result.status, 0);
  assert.ok(result.stdout.endsWith(`${NOT_ASKED}\n`), result.stdout);
  assert.deepEqual(lintFilesIn(target), []);
  assert.deepEqual(
    fs.readFileSync(path.join(target, '.claude/skills/ai-sdlc/SKILL.md')),
    fs.readFileSync(path.join(repoRoot, '.claude/skills/ai-sdlc/SKILL.md')),
  );
});

test('R27: 다시 실행하면 대상에서 고친 orchestration 스킬이 원본 내용으로 돌아온다', async (t) => {
  const source = fakeSource(t);
  const orchestration = fakeOrchestration(t);
  const target = tmpDir(t, 'target');
  await runInit(target, source, { orchestration });
  fs.writeFileSync(path.join(target, '.claude/skills/orchestration/SKILL.md'), `${FAKE_ORCHESTRATION}local edit\n`);

  const result = await runInit(target, source, { orchestration });

  assert.equal(result.code, 0);
  assert.ok(result.stdout.includes('  updated    .claude/skills/orchestration/SKILL.md\n'), result.stdout);
  assert.deepEqual(hashes(path.join(target, '.claude/skills/orchestration')), hashes(orchestration));
});

test('R31: 직접 만든 orchestration 스킬이 있으면 건드리지 않고 spec의 예시대로 출력하고 0으로 끝난다', async (t) => {
  const target = tmpDir(t, 'target');
  const own = path.join(target, '.claude/skills/orchestration/SKILL.md');
  fs.mkdirSync(path.dirname(own), { recursive: true });
  fs.writeFileSync(own, '---\nname: orchestration\ndescription: 내가 만든 스킬\n---\n');

  assert.deepEqual(await runInit(target, fakeSource(t)), {
    code: 0,
    stderr: '',
    stdout: `harness init: ${target}

  created    .claude/skills/ai-sdlc/SKILL.md
  created    .claude/skills/ai-sdlc/templates.md
  created    .agents/skills/ai-sdlc/SKILL.md
  created    .agents/skills/ai-sdlc/templates.md
  skipped    .claude/skills/orchestration/ (harness가 설치한 스킬이 아님)
  created    docs/STATUS.md
  created    docs/specs/.gitkeep
  created    docs/archive/.gitkeep
  created    AGENTS.md
  created    .claude/settings.json

${NEXT}
${ORCHESTRATION_TRUST}
${NOT_ASKED}
`,
  });
  assert.equal(settingsIn(target), CLAUDE_SETTINGS_HINT);
  assert.equal(fs.readFileSync(own, 'utf8'), '---\nname: orchestration\ndescription: 내가 만든 스킬\n---\n');
});

test('bin: 임시 폴더에서 init을 실행하면 orchestration 스킬이 Claude Code용에만 설치된다', async (t) => {
  const target = tmpDir(t, 'target');

  const result = spawnSync(process.execPath, [bin, 'init'], { cwd: target, encoding: 'utf8', env: withPath(fakeHcPath) });

  assert.equal(result.status, 0);
  assert.ok(result.stdout.includes('  created    .claude/skills/orchestration/SKILL.md\n'), result.stdout);
  assert.deepEqual(hashes(path.join(target, '.claude/skills/orchestration')), hashes(realOrchestrationDir));
  assert.equal(fs.existsSync(path.join(target, '.agents/skills/orchestration')), false);
});

test('R9: 스킬 파일 자리에 폴더가 있으면 경로와 이유를 쓰고 1로 끝난다', async (t) => {
  const source = fakeSource(t);
  const target = tmpDir(t, 'target');
  fs.mkdirSync(path.join(target, '.claude/skills/ai-sdlc/SKILL.md'), { recursive: true });

  const result = await runInit(target, source);

  assert.equal(result.code, 1);
  assert.match(result.stderr, /^쓰지 못했습니다: \.claude\/skills\/ai-sdlc\/SKILL\.md \(EISDIR: .+\)\n$/);
  assert.equal(result.stdout, `harness init: ${target}\n\n`);
});

test('R9: .claude가 파일이면 경로와 이유를 쓰고 1로 끝난다', async (t) => {
  const source = fakeSource(t);
  const target = tmpDir(t, 'target');
  fs.writeFileSync(path.join(target, '.claude'), 'x\n');

  const result = await runInit(target, source);

  assert.equal(result.code, 1);
  assert.match(result.stderr, /^쓰지 못했습니다: \.claude\/skills\/ai-sdlc\/SKILL\.md \(ENOTDIR: .+\)\n$/);
  assert.equal(result.stdout, `harness init: ${target}\n\n`);
});

test('R9: docs가 파일이면 아무것도 쓰지 않고 경로와 이유를 쓴 뒤 1로 끝난다', async (t) => {
  const source = fakeSource(t);
  const target = tmpDir(t, 'target');
  fs.writeFileSync(path.join(target, 'docs'), 'x\n');

  const result = await runInit(target, source);

  assert.equal(result.code, 1);
  assert.match(result.stderr, /^쓰지 못했습니다: docs\/STATUS\.md \(ENOTDIR: .+\)\n$/);
  assert.equal(result.stdout, `harness init: ${target}\n\n`);
  assert.deepEqual(fs.readdirSync(target), ['docs']);
});

test('도움말은 spec의 예시와 같다', () => {
  const spec = fs.readFileSync(path.join(repoRoot, 'docs/specs/cli.md'), 'utf8');
  const section = spec.slice(spec.indexOf('### 도움말'));
  const start = section.indexOf('```\n') + 4;
  const block = section.slice(start, section.indexOf('\n```', start));
  assert.equal(block, `$ harness --help\n${HELP.trimEnd()}`);
});

test('R15: --lint-command에 값이 없거나 비었거나 줄바꿈이 있으면 값 문제라고 알리고 1로 끝난다', async () => {
  for (const argv of [
    ['init', '--lint-command'],
    ['init', '--lint-command', '--lint'],
    ['init', '--lint-command='],
    ['init', '--lint-command', ''],
    ['init', '--lint-command', '  '],
    ['init', '--lint-command', 'pnpm lint\nrm -rf .'],
  ]) {
    assert.deepEqual(await runCli(argv), {
      code: 1,
      stdout: '',
      stderr: `--lint-command에 한 줄짜리 명령을 주세요.\n${USAGE}\n`,
    });
  }
});

test('R15: 값 문제가 아닌 모르는 옵션은 여전히 알 수 없는 명령이다', async () => {
  assert.deepEqual(await runCli(['init', '--foo', '--lint-command', 'x']), {
    code: 1,
    stdout: '',
    stderr: `알 수 없는 명령: init --foo --lint-command x\n${USAGE}\n`,
  });
});

test('init 없이 lint 옵션만 주면 1로 끝난다', async () => {
  assert.deepEqual(await runCli(['--lint']), {
    code: 1,
    stdout: '',
    stderr: `알 수 없는 명령: --lint\n${USAGE}\n`,
  });
});

test('R13, R23: 터미널에서 y와 빈 답이면 기본 명령으로 lint hook을 만들고 안내한다', async (t) => {
  const target = gitRepo(t, 'repo');
  withLintScript(target, 'pnpm@12.21.0');

  assert.deepEqual(await runInit(target, fakeSource(t), { input: 'y\n\n', tty: true }), {
    code: 0,
    stderr: '',
    stdout: `${ASK}lint 명령 [pnpm run lint]: harness init: ${target}

${BASE}  created    scripts/lint.sh
  created    .git/hooks/pre-commit
  created    .claude/settings.json
  created    .codex/hooks.json

${NEXT}
${TRUST}
`,
  });
  assert.equal(fs.readFileSync(path.join(target, 'scripts/lint.sh'), 'utf8'), lintScript('pnpm run lint'));
});

test('R13: Y와 yes도 강제로 받는다', async (t) => {
  for (const answer of ['Y', 'yes', ' YES ']) {
    const target = tmpDir(t, 'target');
    const result = await runInit(target, fakeSource(t), { input: `${answer}\nmake lint\n`, tty: true });
    assert.equal(result.code, 0, answer);
    assert.equal(fs.readFileSync(path.join(target, 'scripts/lint.sh'), 'utf8'), lintScript('make lint'), answer);
  }
});

test('R13: n, 빈 답, 입력 끝이면 lint hook을 만들지 않고 안내도 없다', async (t) => {
  for (const input of ['n\n', 'no\n', '\n', '']) {
    const target = tmpDir(t, 'target');
    withLintScript(target);
    const ended = input === '' ? '\n' : '';
    assert.deepEqual(await runInit(target, fakeSource(t), { input, tty: true }), {
      code: 0,
      stderr: '',
      stdout: `${ASK}${ended}harness init: ${target}\n\n${CREATED}\n${NEXT}\n${ORCHESTRATION_TRUST}\n`,
    });
    assert.deepEqual(lintFilesIn(target), [], JSON.stringify(input));
    assert.equal(settingsIn(target), CLAUDE_SETTINGS_HINT, JSON.stringify(input));
  }
});

test('R13: stdin이나 stdout 하나라도 터미널이 아니면 묻지 않는다', async (t) => {
  const target = tmpDir(t, 'target');
  const stdout = capture(false);
  const code = await run({
    argv: ['init'],
    cwd: target,
    skillSourceDir: fakeSource(t),
    orchestrationSourceDir: realOrchestrationDir,
    pathEnv: fakeHcPath,
    stdin: fakeInput('y\n\n', true),
    stdout,
    stderr: capture(),
  });

  assert.equal(code, 0);
  assert.ok(!stdout.text().includes(ASK));
  assert.deepEqual(lintFilesIn(target), []);
});

test('R14: 기본값이 없으면 직접 입력한 명령을 쓰고, 빈 답이면 만들지 않는다고 알린다', async (t) => {
  const typed = tmpDir(t, 'target');
  const result = await runInit(typed, fakeSource(t), { input: 'y\nmake lint\n', tty: true });
  assert.ok(result.stdout.startsWith(`${ASK}lint 명령: harness init:`), result.stdout);
  assert.equal(fs.readFileSync(path.join(typed, 'scripts/lint.sh'), 'utf8'), lintScript('make lint'));

  const empty = tmpDir(t, 'target');
  assert.deepEqual(await runInit(empty, fakeSource(t), { input: 'y\n\n', tty: true }), {
    code: 0,
    stderr: '',
    stdout: `${ASK}lint 명령: harness init: ${empty}

${CREATED}
${NEXT}
${ORCHESTRATION_TRUST}
lint 명령을 입력하지 않아 lint hook을 만들지 않았습니다.
`,
  });
  assert.deepEqual(lintFilesIn(empty), []);
});

test('R14: 기본값이 있어도 직접 입력한 명령이 이긴다', async (t) => {
  const target = tmpDir(t, 'target');
  withLintScript(target);

  await runInit(target, fakeSource(t), { input: 'y\nmake lint\n', tty: true });

  assert.equal(fs.readFileSync(path.join(target, 'scripts/lint.sh'), 'utf8'), lintScript('make lint'));
});

test('R15: --lint는 터미널에서도 묻지 않고 기본 명령으로 만든다', async (t) => {
  const target = tmpDir(t, 'target');
  withLintScript(target);

  const result = await runInit(target, fakeSource(t), { argv: ['init', '--lint'], input: 'n\n', tty: true });

  assert.equal(result.code, 0);
  assert.ok(result.stdout.startsWith(`harness init: ${target}\n`), result.stdout);
  assert.ok(result.stdout.endsWith(`${NEXT}\n${TRUST}\n`), result.stdout);
  assert.equal(fs.readFileSync(path.join(target, 'scripts/lint.sh'), 'utf8'), lintScript('npm run lint'));
});

test('R15: --lint인데 기본값이 없으면 아무것도 쓰지 않고 1로 끝난다', async (t) => {
  const target = tmpDir(t, 'target');

  assert.deepEqual(await runInit(target, fakeSource(t), { argv: ['init', '--lint'] }), {
    code: 1,
    stdout: '',
    stderr:
      'harness init: 대상의 package.json에서 lint 스크립트를 찾지 못했습니다. harness init --lint-command "<명령>" 으로 명령을 주세요.\n',
  });
  assert.deepEqual(fs.readdirSync(target), []);
});

test('R15: --lint-command는 그 명령을 쓰고, --lint와 함께 줘도 이긴다', async (t) => {
  for (const argv of [
    ['init', '--lint-command', 'true'],
    ['init', '--lint', '--lint-command', 'true'],
  ]) {
    const target = tmpDir(t, 'target');
    withLintScript(target);
    const result = await runInit(target, fakeSource(t), { argv });
    assert.equal(result.code, 0, argv.join(' '));
    assert.equal(fs.readFileSync(path.join(target, 'scripts/lint.sh'), 'utf8'), lintScript('true'));
  }
});

test('R15, R20: scripts/lint.sh가 있으면 기본값이 없어도 --lint가 0으로 끝나고 빠진 hook만 만든다', async (t) => {
  const target = tmpDir(t, 'target');
  fs.mkdirSync(path.join(target, 'scripts'));
  fs.writeFileSync(path.join(target, 'scripts/lint.sh'), 'mine\n');

  const result = await runInit(target, fakeSource(t), { argv: ['init', '--lint-command', 'other'] });

  assert.equal(result.code, 0);
  assert.ok(result.stdout.includes('  skipped    scripts/lint.sh (이미 있음)\n'), result.stdout);
  assert.ok(result.stdout.endsWith(`${TRUST}\n${IGNORED}\n`), result.stdout);
  assert.equal(fs.readFileSync(path.join(target, 'scripts/lint.sh'), 'utf8'), 'mine\n');
  assert.deepEqual(lintFilesIn(target), ['scripts/lint.sh', '.codex/hooks.json']);
  assert.equal(settingsIn(target), CLAUDE_SETTINGS);

  const again = await runInit(target, fakeSource(t), { argv: ['init', '--lint'] });
  assert.equal(again.code, 0);
  assert.ok(!again.stdout.includes(IGNORED), again.stdout);
});

test('R20: scripts/lint.sh가 있으면 터미널이 아니어도 묻지 않고 빠진 hook을 만든다', async (t) => {
  const target = gitRepo(t, 'repo');
  const source = fakeSource(t);
  await runInit(target, source, { argv: ['init', '--lint-command', 'true'] });
  fs.rmSync(path.join(target, '.git/hooks/pre-commit'));

  const result = await runInit(target, source, { input: 'n\n', tty: true });

  assert.ok(!result.stdout.includes(ASK));
  assert.ok(result.stdout.includes('  created    .git/hooks/pre-commit\n'), result.stdout);
  assert.ok(result.stdout.endsWith(`${TRUST}\n`), result.stdout);
});

test('R16: 터미널이 아니고 옵션도 없으면 만들지 않고 --lint를 알린다', async (t) => {
  const target = tmpDir(t, 'target');
  withLintScript(target);

  assert.deepEqual(await runInit(target, fakeSource(t), { input: 'y\n' }), {
    code: 0,
    stderr: '',
    stdout: `harness init: ${target}\n\n${CREATED}\n${NEXT}\n${ORCHESTRATION_TRUST}\n${NOT_ASKED}\n`,
  });
  assert.deepEqual(lintFilesIn(target), []);
});

test('R23: hook 파일을 하나도 만들지 않았으면 신뢰 안내가 없다', async (t) => {
  const target = tmpDir(t, 'target');
  const source = fakeSource(t);
  await runInit(target, source, { argv: ['init', '--lint-command', 'true'] });

  const result = await runInit(target, source, { argv: ['init', '--lint'] });

  assert.ok(!result.stdout.includes(TRUST), result.stdout);
});

test('R35, R23: lint 없이 만든 뒤 lint를 켜면 .claude/settings.json을 두 hook으로 고치고 신뢰 안내를 쓴다', async (t) => {
  const target = tmpDir(t, 'target');
  const source = fakeSource(t);
  await runInit(target, source);
  assert.equal(settingsIn(target), CLAUDE_SETTINGS_HINT);

  const result = await runInit(target, source, { argv: ['init', '--lint-command', 'true'] });

  assert.ok(result.stdout.includes('  updated    .claude/settings.json\n'), result.stdout);
  assert.ok(result.stdout.endsWith(`${TRUST}\n`), result.stdout);
  assert.equal(settingsIn(target), CLAUDE_SETTINGS);
});

test('R7: 하드 링크인 스킬과 설정의 갱신을 건너뛰고 나머지를 마친다', async (t) => {
  const target = tmpDir(t, 'target');
  const outside = tmpDirWithSettings(t, CLAUDE_SETTINGS_HINT);
  const skill = path.join(outside, 'SKILL.md');
  fs.writeFileSync(skill, '이전 스킬\n');
  fs.mkdirSync(path.join(target, '.claude/skills/ai-sdlc'), { recursive: true });
  fs.linkSync(skill, path.join(target, '.claude/skills/ai-sdlc/SKILL.md'));
  fs.linkSync(path.join(outside, '.claude/settings.json'), path.join(target, '.claude/settings.json'));

  const result = await runInit(target, fakeSource(t), { argv: ['init', '--lint-command', 'true'] });

  assert.equal(result.code, 0, result.stderr);
  assert.equal(result.stderr, '');
  assert.deepEqual(
    result.stdout.split('\n').filter((line) => line.endsWith(' (하드 링크)')),
    specBlockAfter('### 갱신할 파일이 하드 링크인 경우 (R7)').trimEnd().split('\n'),
  );
  assert.ok(result.stdout.includes('  created    .codex/hooks.json\n'), result.stdout);
});

test('R7, R35: 권한 000인 스킬과 설정의 하드 링크를 읽지 않고 건너뛴다', async (t) => {
  if (process.getuid?.() === 0) {
    t.skip('root는 읽기 권한이 없어도 읽을 수 있다');
    return;
  }
  const target = tmpDir(t, 'target');
  const outside = tmpDirWithSettings(t, CLAUDE_SETTINGS_HINT);
  const skill = path.join(target, '.claude/skills/ai-sdlc/SKILL.md');
  const outsideSkill = path.join(outside, 'SKILL.md');
  const settings = path.join(target, '.claude/settings.json');
  fs.writeFileSync(outsideSkill, '이전 스킬\n');
  fs.mkdirSync(path.dirname(skill), { recursive: true });
  fs.linkSync(outsideSkill, skill);
  fs.linkSync(path.join(outside, '.claude/settings.json'), settings);
  const source = fakeSource(t);
  const options = { argv: ['init', '--lint-command', 'true'] };

  try {
    for (const file of [skill, settings]) {
      fs.chmodSync(file, 0o000);
      assert.throws(() => fs.readFileSync(file), { code: 'EACCES' });
    }
    const result = await runInit(target, source, options);

    assert.equal(result.code, 0, result.stderr);
    assert.equal(result.stderr, '');
    assert.ok(result.stdout.includes('  skipped    .claude/skills/ai-sdlc/SKILL.md (하드 링크)\n'), result.stdout);
    assert.ok(result.stdout.includes('  skipped    .claude/settings.json (하드 링크)\n'), result.stdout);
    assert.ok(result.stdout.includes('  created    .codex/hooks.json\n'), result.stdout);
    assert.ok(!result.stdout.includes(HINT_MISSING), result.stdout);

    fs.unlinkSync(outsideSkill);
    const singleLink = await runInit(target, source, options);
    assert.equal(singleLink.code, 1);
    assert.match(singleLink.stderr, /^쓰지 못했습니다: \.claude\/skills\/ai-sdlc\/SKILL\.md \(EACCES:/);
  } finally {
    fs.chmodSync(skill, 0o600);
    fs.chmodSync(settings, 0o600);
  }
});

test('R23: lint hook 파일 중 .claude/settings.json만 updated여도 lint hook 신뢰 안내를 쓴다', async (t) => {
  const target = gitRepo(t, 'repo');
  const source = fakeSource(t);
  const first = await runInit(target, source, { argv: ['init', '--lint-command', 'true'] });
  assert.equal(first.code, 0, first.stderr);
  fs.writeFileSync(path.join(target, '.claude/settings.json'), CLAUDE_SETTINGS_HINT);

  const result = await runInit(target, source);

  assert.equal(result.code, 0, result.stderr);
  assert.deepEqual(result.stdout.match(/^ {2}(?:created|updated) .*$/gm), ['  updated    .claude/settings.json']);
  assert.ok(result.stdout.endsWith(`${TRUST}\n`), result.stdout);
  assert.equal(settingsIn(target), CLAUDE_SETTINGS);
});

test('R35: harness가 만들지 않은 .claude/settings.json은 건드리지 않고, hook 명령이 없을 때만 더할 조각을 알린다', async (t) => {
  const lintOnly =
    '{\n  "hooks": {\n    "Stop": [\n      {\n        "hooks": [\n          { "type": "command", "command": "sh \\"$CLAUDE_PROJECT_DIR/scripts/lint.sh\\"" }\n        ]\n      }\n    ]\n  }\n}\n';
  const withHint = `{"hooks":{"UserPromptSubmit":[{"hooks":[{"type":"command","command":${HINT_COMMAND_JSON}}]}]}}\n`;
  const withOwnHook = '{"hooks":{"UserPromptSubmit":[{"hooks":[{"type":"command","command":"echo 사용자 hook"}]}]}}\n';
  for (const [content, noted] of [
    ['{}\n', true],
    [lintOnly, true],
    [withOwnHook, true],
    [withHint, false],
  ] as const) {
    const target = gitRepo(t, 'repo');
    fs.writeFileSync(path.join(target, '.git/hooks/pre-commit'), '#!/bin/sh\nexit 0\n');
    fs.mkdirSync(path.join(target, '.claude'));
    fs.writeFileSync(path.join(target, '.claude/settings.json'), content);

    const withLint = await runInit(target, fakeSource(t), { argv: ['init', '--lint-command', 'true'] });
    const withoutLint = await runInit(tmpDirWithSettings(t, content), fakeSource(t));

    assert.ok(withLint.stdout.includes('  skipped    .claude/settings.json (이미 있음)\n'), withLint.stdout);
    const hint = noted ? `${HINT_MISSING}\n` : '';
    assert.ok(withLint.stdout.endsWith(`${TRUST}\n${GIT_HOOK_MISSING}\n${hint}`), withLint.stdout);
    assert.ok(withoutLint.stdout.endsWith(`${NEXT}\n${hint}${NOT_ASKED}\n`), withoutLint.stdout);
    assert.equal(settingsIn(target), content);
  }
});

test('R35: .claude/settings.json을 읽지 못하면 이미 있음과 더할 조각을 알리고 0으로 끝난다', async (t) => {
  if (process.getuid?.() === 0) {
    t.skip('root는 읽기 권한이 없어도 읽을 수 있다');
    return;
  }
  const target = tmpDirWithSettings(t, CLAUDE_SETTINGS_HINT);
  const file = path.join(target, '.claude/settings.json');
  fs.chmodSync(file, 0o000);
  try {
    assert.throws(() => settingsIn(target), { code: 'EACCES' });
    const result = await runInit(target, fakeSource(t), { argv: ['init', '--lint-command', 'true'] });
    assert.equal(result.code, 0);
    assert.equal(result.stderr, '');
    assert.ok(result.stdout.includes('  skipped    .claude/settings.json (이미 있음)\n'), result.stdout);
    assert.ok(result.stdout.endsWith(`${HINT_MISSING}\n`), result.stdout);
    assert.ok(fs.existsSync(path.join(target, '.codex/hooks.json')));
  } finally {
    fs.chmodSync(file, 0o600);
  }
  assert.equal(settingsIn(target), CLAUDE_SETTINGS_HINT);
});

test('R35: ACL 때문에 설정의 링크 수를 확인하거나 갱신용으로 열지 못해도 나머지를 마친다', async (t) => {
  if (process.platform !== 'darwin' || process.getuid?.() === 0) {
    t.skip('이 테스트에는 ACL로 파일 접근을 막을 수 있는 macOS 일반 계정이 필요하다');
    return;
  }
  const source = fakeSource(t);
  const cases = [
    ['링크 수 확인', 'everyone deny read,readattr', (file: string) => fs.lstatSync(file, { throwIfNoEntry: false })],
    ['갱신용 열기', 'everyone deny write', (file: string) => fs.closeSync(fs.openSync(file, 'r+'))],
  ] as const;
  for (const [name, acl, probe] of cases) {
    await t.test(name, async (subtest) => {
      const target = tmpDirWithSettings(subtest, CLAUDE_SETTINGS_HINT);
      const file = path.join(target, '.claude/settings.json');
      const fd = fs.openSync(file, 'r');
      try {
        const added = spawnSync('chmod', ['+a', acl, file], { encoding: 'utf8' });
        if (added.status !== 0) {
          subtest.skip('임시 파일에 macOS ACL을 적용할 수 없다');
          return;
        }
        assert.throws(() => probe(file), { code: 'EACCES' });
        const result = await runInit(target, source, { argv: ['init', '--lint-command', 'true'] });
        assert.equal(result.code, 0, result.stderr);
        assert.equal(result.stderr, '');
        assert.ok(result.stdout.includes('  skipped    .claude/settings.json (이미 있음)\n'), result.stdout);
        assert.ok(result.stdout.endsWith(`${HINT_MISSING}\n`), result.stdout);
        assert.ok(fs.existsSync(path.join(target, '.codex/hooks.json')));
        assert.equal(fs.readFileSync(fd, 'utf8'), CLAUDE_SETTINGS_HINT);
      } finally {
        fs.closeSync(fd);
      }
    });
  }
});

test('R35: 더할 조각 안내는 spec의 예시와 같다', () => {
  assert.ok(specBlockAfter('`.claude/settings.json`이 harness가 만든 것이 아니거나 읽지 못한 경우(R35)').endsWith(`${HINT_MISSING}\n`));
});

function tmpDirWithSettings(t: Parameters<typeof tmpDir>[0], content: string): string {
  const target = tmpDir(t, 'target');
  fs.mkdirSync(path.join(target, '.claude'));
  fs.writeFileSync(path.join(target, '.claude/settings.json'), content);
  return target;
}

test('R26: git 저장소의 하위 폴더면 묻지 않고 lint hook을 만들지 않는다', async (t) => {
  for (const options of [
    { input: 'y\n\n', tty: true },
    { argv: ['init', '--lint'] },
    { argv: ['init', '--lint-command', 'true'] },
  ]) {
    const repo = gitRepo(t, 'repo');
    const sub = path.join(repo, 'packages/web');
    fs.mkdirSync(sub, { recursive: true });
    withLintScript(sub);

    assert.deepEqual(await runInit(sub, fakeSource(t), options), {
      code: 0,
      stderr: '',
      stdout: `harness init: ${sub}

${CREATED}
${NEXT}
${ORCHESTRATION_TRUST}
lint hook을 만들지 않았습니다. 대상이 git 저장소의 최상위 폴더가 아닙니다(${repo}).
`,
    });
    assert.deepEqual(lintFilesIn(sub), []);
    assert.deepEqual(lintFilesIn(repo), []);
  }
});

test('R14: lint 명령 질문에서 입력이 끝나면 줄을 바꾸고 만들지 않는다고 알린다', async (t) => {
  const target = tmpDir(t, 'target');

  const result = await runInit(target, fakeSource(t), { input: 'y\n', tty: true });

  assert.ok(result.stdout.startsWith(`${ASK}lint 명령: \nharness init:`), result.stdout);
  assert.ok(result.stdout.endsWith('lint 명령을 입력하지 않아 lint hook을 만들지 않았습니다.\n'), result.stdout);
  assert.deepEqual(lintFilesIn(target), []);
});

test('R18: 남이 만든 pre-commit이나 core.hooksPath 때문에 git hook을 못 만들면 더할 줄을 알린다', async (t) => {
  const existing = gitRepo(t, 'repo');
  fs.writeFileSync(path.join(existing, '.git/hooks/pre-commit'), '#!/bin/sh\nexit 0\n');
  const hooksPath = gitRepo(t, 'repo');
  gitIn(hooksPath, ['config', 'core.hooksPath', '.husky']);

  for (const target of [existing, hooksPath]) {
    const result = await runInit(target, fakeSource(t), { argv: ['init', '--lint-command', 'true'] });
    assert.ok(result.stdout.endsWith(`${NEXT}\n${TRUST}\n${GIT_HOOK_MISSING}\n`), result.stdout);
  }
});

test('R18: harness가 만든 pre-commit이 있거나 git 저장소가 아니면 git hook 안내가 없다', async (t) => {
  const repo = gitRepo(t, 'repo');
  const source = fakeSource(t);
  await runInit(repo, source, { argv: ['init', '--lint-command', 'true'] });
  const plain = tmpDir(t, 'plain');

  for (const target of [repo, plain]) {
    const result = await runInit(target, source, { argv: ['init', '--lint-command', 'true'] });
    assert.ok(!result.stdout.includes(GIT_HOOK_MISSING), result.stdout);
  }
  const rerun = await runInit(repo, source, { argv: ['init', '--lint'] });
  assert.ok(rerun.stdout.includes('  unchanged  .git/hooks/pre-commit\n'), rerun.stdout);
});

test('대상에 scripts라는 파일이 있어도 lint 없는 init은 성공한다', async (t) => {
  const target = tmpDir(t, 'target');
  fs.writeFileSync(path.join(target, 'scripts'), 'x\n');

  const result = await runInit(target, fakeSource(t));

  assert.equal(result.code, 0, result.stderr);
  assert.ok(result.stdout.endsWith(`${NOT_ASKED}\n`), result.stdout);
  assert.equal(fs.readFileSync(path.join(target, 'scripts'), 'utf8'), 'x\n');
});

test('R28: PATH에 실행할 수 있는 hc가 없으면 안내를 맨 뒤에 쓰고 0으로 끝난다', async (t) => {
  const source = fakeSource(t);
  const empty = tmpDir(t, 'path-empty');
  const notExecutable = tmpDir(t, 'path-noexec');
  fs.writeFileSync(path.join(notExecutable, 'hc'), '#!/bin/sh\n', { mode: 0o644 });
  const dirOnly = tmpDir(t, 'path-dir');
  fs.mkdirSync(path.join(dirOnly, 'hc'));

  for (const pathEnv of [empty, notExecutable, dirOnly, `${path.delimiter}${empty}${path.delimiter}`]) {
    const target = tmpDir(t, 'target');
    assert.deepEqual(
      await runInit(target, source, { pathEnv }),
      { code: 0, stderr: '', stdout: `harness init: ${target}\n\n${CREATED}\n${NEXT}\n${ORCHESTRATION_TRUST}\n${NOT_ASKED}\n${HC_MISSING}\n` },
      pathEnv,
    );
  }
});

test('R28: PATH가 없으면 hc가 없는 것으로 본다', async (t) => {
  const target = tmpDir(t, 'target');
  const stdout = capture();
  const code = await run({
    argv: ['init'],
    cwd: target,
    skillSourceDir: fakeSource(t),
    orchestrationSourceDir: realOrchestrationDir,
    pathEnv: undefined,
    stdin: fakeInput('', false),
    stdout,
    stderr: capture(),
  });

  assert.equal(code, 0);
  assert.ok(stdout.text().endsWith(`${NOT_ASKED}\n${HC_MISSING}\n`), stdout.text());
});

test('R28: 뒤쪽 PATH 폴더에 있는 hc 링크도 찾는다', async (t) => {
  const empty = tmpDir(t, 'path-empty');
  const linked = tmpDir(t, 'path-link');
  fs.symlinkSync(path.join(fakeHcPath, 'hc'), path.join(linked, 'hc'));
  const target = tmpDir(t, 'target');

  const result = await runInit(target, fakeSource(t), { pathEnv: `${empty}${path.delimiter}${linked}` });

  assert.equal(result.code, 0);
  assert.ok(!result.stdout.includes(HC_MISSING), result.stdout);
});

test('R28: 쓰지 못해 1로 끝나면 hc 안내를 쓰지 않는다', async (t) => {
  if (process.getuid?.() === 0) return t.skip('root는 읽기 전용 폴더에도 쓸 수 있다');
  const target = tmpDir(t, 'target');
  fs.chmodSync(target, 0o555);

  const result = await runInit(target, fakeSource(t), { pathEnv: tmpDir(t, 'path-empty') });

  assert.equal(result.code, 1);
  assert.equal(result.stdout, `harness init: ${target}\n\n`);
});

test('bin: PATH에 hc가 없으면 마지막 줄에 안내가 나온다', async (t) => {
  const target = tmpDir(t, 'target');

  const result = spawnSync(process.execPath, [bin, 'init'], {
    cwd: target,
    encoding: 'utf8',
    env: withPath(tmpDir(t, 'path-empty')),
  });

  assert.equal(result.status, 0);
  assert.ok(result.stdout.endsWith(`${NOT_ASKED}\n${HC_MISSING}\n`), result.stdout);
});

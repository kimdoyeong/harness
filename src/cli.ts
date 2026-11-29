import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { parseArgs } from 'node:util';
import { init, WriteError, type InitResult, type LintOptions } from './init.ts';
import {
  CLAUDE_SETTINGS_FILE,
  detectLintCommand,
  gitPlace,
  HINT_COMMAND_JSON,
  LINT_SCRIPT_FILE,
  NOT_REPO_NOTE,
} from './lint.ts';

export interface Output {
  write(chunk: string): unknown;
  isTTY?: boolean;
}

export type Input = NodeJS.ReadableStream & { isTTY?: boolean };

export interface RunOptions {
  argv: string[];
  cwd: string;
  skillSourceDir: string;
  orchestrationSourceDir: string;
  pathEnv: string | undefined;
  stdin: Input;
  stdout: Output;
  stderr: Output;
}

const USAGE_LINE = '사용법: harness init [--lint | --lint-command <명령>]';

const HELP = `${USAGE_LINE}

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

const NEXT_STEP =
  '다음: AGENTS.md의 <TODO>에 실제 명령을 적고, Claude Code에서 /ai-sdlc, Codex에서 $ai-sdlc 를 실행하세요.';

const ASK_ENFORCE =
  'lint를 hook으로 강제할까요? 커밋할 때와 에이전트가 작업을 끝낼 때 lint를 돌리고, 실패하면 막습니다. [y/N] ';

const TRUST_NOTE =
  'lint hook: Claude Code는 이 폴더의 작업 공간 신뢰를 수락해야, Codex는 이 프로젝트를 신뢰하고 /hooks에서 hook을 신뢰해야 돕니다.';

const ORCHESTRATION_TRUST_NOTE = 'orchestration hook: Claude Code는 이 폴더의 작업 공간 신뢰를 수락해야 돕니다.';

const HINT_MISSING_NOTE = `${CLAUDE_SETTINGS_FILE}이 이미 있어 orchestration hook을 넣지 않았습니다. 그 파일의 "hooks" 객체(없으면 만들어서)에 "UserPromptSubmit" 배열이 없으면 만들고, 그 배열에 다음 항목을 더하세요: { "hooks": [{ "type": "command", "command": ${HINT_COMMAND_JSON} }] }`;

const NOT_ASKED_NOTE =
  'lint hook을 만들지 않았습니다. 묻지 않고 만들려면 harness init --lint 나 harness init --lint-command "<명령>" 을 실행하세요.';

const NO_COMMAND_NOTE = 'lint 명령을 입력하지 않아 lint hook을 만들지 않았습니다.';

const NO_DEFAULT_ERROR =
  'harness init: 대상의 package.json에서 lint 스크립트를 찾지 못했습니다. harness init --lint-command "<명령>" 으로 명령을 주세요.';

const IGNORED_COMMAND_NOTE =
  'scripts/lint.sh가 이미 있어 --lint-command의 명령을 쓰지 않았습니다. 명령을 바꾸려면 scripts/lint.sh를 고치세요.';

const GIT_HOOK_MISSING_NOTE =
  'git pre-commit을 만들지 않았습니다. 기존 hook에 sh scripts/lint.sh 를 더하면 커밋할 때도 lint를 돕니다.';

const BAD_LINT_COMMAND = '--lint-command에 한 줄짜리 명령을 주세요.';

const HC_MISSING_NOTE =
  'hc(herdr-core)를 찾지 못했습니다. orchestration 스킬을 쓸 때 hc가 없으면 하위 에이전트를 Claude Code의 Agent 도구로 띄웁니다.';

const LINT_HOOK_COUNT = 4;

const PRE_COMMIT_INDEX = 1;

function notTopLevelNote(topLevel: string): string {
  return `lint hook을 만들지 않았습니다. 대상이 git 저장소의 최상위 폴더가 아닙니다(${topLevel}).`;
}

function askCommand(defaultCommand: string | null): string {
  return defaultCommand ? `lint 명령 [${defaultCommand}]: ` : 'lint 명령: ';
}

function report(targetDir: string, results: InitResult[], notes: string[] = []): string {
  const lines = [`harness init: ${targetDir}`, ''];
  for (const { path: file, status, note } of results) {
    lines.push(`  ${status.padEnd(11)}${file}${note ? ` (${note})` : ''}`);
  }
  const footer = [...notes];
  if (results.some((r) => r.path === 'AGENTS.md' && r.status === 'created')) {
    footer.unshift(NEXT_STEP);
  }
  if (footer.length > 0) lines.push('', ...footer);
  return `${lines.join('\n')}\n`;
}

interface LintValues {
  lint?: boolean;
  'lint-command'?: string;
}

type LintDecision = { lint?: LintOptions; note?: string } | { error: string };

async function ask(
  realTargetDir: string,
  stdin: Input,
  stdout: Output,
): Promise<{ lint?: LintOptions; note?: string }> {
  const rl = readline.createInterface({ input: stdin, terminal: false });
  const lines = rl[Symbol.asyncIterator]();
  const answer = async (question: string) => {
    stdout.write(question);
    const line = await lines.next();
    if (!line.done) return String(line.value).trim();
    stdout.write('\n');
    return '';
  };
  try {
    const enforce = (await answer(ASK_ENFORCE)).toLowerCase();
    if (enforce !== 'y' && enforce !== 'yes') return {};
    const defaultCommand = detectLintCommand(realTargetDir);
    const command = (await answer(askCommand(defaultCommand))) || defaultCommand;
    return command ? { lint: { command } } : { note: NO_COMMAND_NOTE };
  } finally {
    rl.close();
  }
}

function hasExecutable(pathEnv: string | undefined, name: string): boolean {
  for (const dir of (pathEnv ?? '').split(path.delimiter)) {
    if (dir === '') continue;
    const file = path.join(dir, name);
    try {
      if (!fs.statSync(file).isFile()) continue;
      fs.accessSync(file, fs.constants.X_OK);
      return true;
    } catch {
      continue;
    }
  }
  return false;
}

function lintScriptExists(realTargetDir: string): boolean {
  try {
    return fs.lstatSync(path.join(realTargetDir, LINT_SCRIPT_FILE), { throwIfNoEntry: false }) !== undefined;
  } catch {
    return false;
  }
}

async function decideLint(
  realTargetDir: string,
  values: LintValues,
  stdin: Input,
  stdout: Output,
): Promise<LintDecision> {
  const command = values['lint-command'];
  const flagged = values.lint === true || command !== undefined;
  const hasScript = lintScriptExists(realTargetDir);
  const interactive = stdin.isTTY === true && stdout.isTTY === true;

  if (!flagged && !hasScript && !interactive) return { note: NOT_ASKED_NOTE };

  const place = gitPlace(realTargetDir);
  if (place.repo && !place.isTopLevel) return { note: notTopLevelNote(place.topLevel) };

  if (hasScript) return { lint: { command: null }, ...(command !== undefined ? { note: IGNORED_COMMAND_NOTE } : {}) };
  if (command !== undefined) return { lint: { command } };
  if (values.lint) {
    const detected = detectLintCommand(realTargetDir);
    return detected ? { lint: { command: detected } } : { error: NO_DEFAULT_ERROR };
  }
  return ask(realTargetDir, stdin, stdout);
}

function parse(argv: string[]) {
  try {
    const parsed = parseArgs({
      args: argv,
      options: {
        help: { type: 'boolean', short: 'h' },
        lint: { type: 'boolean' },
        'lint-command': { type: 'string' },
      },
      allowPositionals: true,
      strict: true,
    });
    return isValidCommand(parsed.values['lint-command']) ? parsed : 'badLintCommand';
  } catch (error) {
    return (error as { code?: string }).code === 'ERR_PARSE_ARGS_INVALID_OPTION_VALUE' ? 'badLintCommand' : null;
  }
}

function isValidCommand(command: string | undefined): boolean {
  return command === undefined || (command.trim() !== '' && !/[\r\n]/.test(command));
}

export async function run({
  argv,
  cwd,
  skillSourceDir,
  orchestrationSourceDir,
  pathEnv,
  stdin,
  stdout,
  stderr,
}: RunOptions): Promise<number> {
  const parsed = parse(argv);

  if (parsed === 'badLintCommand') {
    stderr.write(`${BAD_LINT_COMMAND}\n${USAGE_LINE}\n`);
    return 1;
  }

  if (parsed && (parsed.values.help || argv.length === 0)) {
    stdout.write(HELP);
    return 0;
  }

  if (
    parsed &&
    parsed.positionals.length === 1 &&
    parsed.positionals[0] === 'init'
  ) {
    const targetDir = path.resolve(cwd);
    try {
      const decision = await decideLint(fs.realpathSync(targetDir), parsed.values, stdin, stdout);
      if ('error' in decision) {
        stderr.write(`${decision.error}\n`);
        return 1;
      }
      const results = init({ targetDir, skillSourceDir, orchestrationSourceDir, lint: decision.lint });
      const lintResults = decision.lint ? results.slice(-LINT_HOOK_COUNT) : [];
      const preCommit = lintResults[PRE_COMMIT_INDEX];
      const settings = results.find((r) => r.path === CLAUDE_SETTINGS_FILE);
      const written = (r: InitResult | undefined) => r?.status === 'created' || r?.status === 'updated';
      const trust = lintResults.some(written) ? [TRUST_NOTE] : written(settings) ? [ORCHESTRATION_TRUST_NOTE] : [];
      const notes = [
        ...trust,
        ...(preCommit?.status === 'skipped' && preCommit.note !== NOT_REPO_NOTE ? [GIT_HOOK_MISSING_NOTE] : []),
        ...(settings?.hintMissing ? [HINT_MISSING_NOTE] : []),
        ...(decision.note ? [decision.note] : []),
        ...(hasExecutable(pathEnv, 'hc') ? [] : [HC_MISSING_NOTE]),
      ];
      stdout.write(report(targetDir, results, notes));
      return 0;
    } catch (error) {
      if (error instanceof WriteError) {
        stdout.write(report(targetDir, error.results));
        stderr.write(`${error.message}\n`);
      } else {
        stderr.write(`오류: ${error instanceof Error ? error.message : String(error)}\n`);
      }
      return 1;
    }
  }

  stderr.write(`알 수 없는 명령: ${argv.join(' ')}\n${USAGE_LINE}\n`);
  return 1;
}

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export const LINT_SCRIPT_FILE = 'scripts/lint.sh';
export const CLAUDE_SETTINGS_FILE = '.claude/settings.json';
export const CODEX_HOOKS_FILE = '.codex/hooks.json';
export const PRE_COMMIT_LABEL = 'git pre-commit';
export const NOT_REPO_NOTE = 'git 저장소가 아님';
export const HOOKS_PATH_NOTE = 'core.hooksPath가 설정돼 있음';

const COMMAND_PLACEHOLDER = '<lint 명령>';

export const LINT_SCRIPT_TEMPLATE = `#!/bin/sh
[ -n "\${HARNESS_SUBAGENT:-}" ] && exit 0
cd "$(dirname "$0")/.." || exit 2
harness_lint() {
  ${COMMAND_PLACEHOLDER}
}
output=$(harness_lint 2>&1)
code=$?
[ "$code" -eq 0 ] && exit 0
if [ "$code" -eq 126 ] || [ "$code" -eq 127 ]; then
  printf 'lint 명령을 실행하지 못해 검사하지 못했습니다(종료 코드 %s). PATH에 명령이 있고 실행할 수 있는지 확인하세요.\\n%s\\n' "$code" "$output" >&2
  exit 1
fi
printf 'lint가 실패했습니다. 아래 오류를 고치세요.\\n%s\\n' "$output" >&2
exit 2
`;

export const PRE_COMMIT = `#!/bin/sh
script="$(git rev-parse --show-toplevel)/scripts/lint.sh"
[ -f "$script" ] || exit 0
exec sh "$script"
`;

export const HINT_LINE =
  '질문에 답하기, 파일 몇 개 읽기, 한 파일에서 20줄 이하를 고치는 작은 일이 아니면, 시작하기 전에 orchestration 스킬을 읽고 그 절차대로 하위 에이전트에게 나눠 맡기시오.';

export const HINT_COMMAND = `[ -n "\${HARNESS_SUBAGENT:-}" ] || echo '${HINT_LINE}'`;

export const HINT_COMMAND_JSON = JSON.stringify(HINT_COMMAND);

const HINT_HOOK = `    "UserPromptSubmit": [
      {
        "hooks": [
          { "type": "command", "command": ${HINT_COMMAND_JSON} }
        ]
      }
    ]`;

const STOP_HOOK = `    "Stop": [
      {
        "hooks": [
          { "type": "command", "command": "sh \\"$CLAUDE_PROJECT_DIR/scripts/lint.sh\\"" }
        ]
      }
    ]`;

export const CLAUDE_SETTINGS_HINT = `{
  "hooks": {
${HINT_HOOK}
  }
}
`;

export const CLAUDE_SETTINGS = `{
  "hooks": {
${HINT_HOOK},
${STOP_HOOK}
  }
}
`;

export const CODEX_HOOKS = `{
  "hooks": {
    "Stop": [
      {
        "hooks": [
          { "type": "command", "command": "sh \\"$(git rev-parse --show-toplevel 2>/dev/null || pwd)/scripts/lint.sh\\"" }
        ]
      }
    ]
  }
}
`;

export function lintScript(command: string): string {
  return LINT_SCRIPT_TEMPLATE.replace(COMMAND_PLACEHOLDER, () => command);
}

function git(cwd: string, args: string[]): string | null {
  const result = spawnSync('git', args, { cwd, encoding: 'utf8' });
  return result.status === 0 ? result.stdout.replace(/\r?\n$/, '') : null;
}

export type GitPlace = { repo: false } | { repo: true; topLevel: string; isTopLevel: boolean };

export function gitPlace(realTargetDir: string): GitPlace {
  const topLevel = git(realTargetDir, ['rev-parse', '--show-toplevel']);
  if (topLevel === null) return { repo: false };
  const realTopLevel = fs.realpathSync(topLevel);
  return { repo: true, topLevel: realTopLevel, isTopLevel: realTopLevel === realTargetDir };
}

export type PreCommitTarget = { file: string } | { note: string };

export function preCommitTarget(realTargetDir: string): PreCommitTarget {
  const hookPath = git(realTargetDir, ['rev-parse', '--git-path', 'hooks/pre-commit']);
  if (hookPath === null) return { note: NOT_REPO_NOTE };
  if (git(realTargetDir, ['config', '--get', 'core.hooksPath']) !== null) return { note: HOOKS_PATH_NOTE };
  return { file: path.resolve(realTargetDir, hookPath) };
}

const LOCKFILES: [string, string][] = [
  ['pnpm-lock.yaml', 'pnpm'],
  ['yarn.lock', 'yarn'],
  ['bun.lock', 'bun'],
  ['bun.lockb', 'bun'],
];

function readPackageJson(realTargetDir: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(fs.readFileSync(path.join(realTargetDir, 'package.json'), 'utf8'));
    return typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function packageManagerOf(realTargetDir: string, field: unknown): string {
  const named = typeof field === 'string' ? field.split('@')[0] : '';
  if (named) return named;
  const lockfile = LOCKFILES.find(([file]) => fs.existsSync(path.join(realTargetDir, file)));
  return lockfile ? lockfile[1] : 'npm';
}

export function detectLintCommand(realTargetDir: string): string | null {
  const pkg = readPackageJson(realTargetDir);
  const scripts = pkg?.scripts;
  if (typeof scripts !== 'object' || scripts === null) return null;
  if (typeof (scripts as Record<string, unknown>).lint !== 'string') return null;
  return `${packageManagerOf(realTargetDir, pkg?.packageManager)} run lint`;
}

# Spec: cli
Author: Doyeong Kim. Status: approved (2026-11-29). Test 중 R35~R37을 더하고 R3, R19, R23, R34를 고쳐 같은 날 다시 승인받았다. Intent: `docs/archive/orchestration-fanout-intent-2026-11-29.md` (approved 2026-11-29). 이전 주기: `docs/archive/orchestration-skill-intent-2026-11-29.md` (approved 2026-11-29), `docs/archive/lint-hook-option-intent-2026-11-29.md` (approved 2026-11-27), `docs/archive/scaffold-cli-intent-2026-11-27.md` (approved 2026-11-25).
Mockup: 없음. 화면이 없는 CLI라서 아래 "화면과 인터페이스"에 입력과 출력의 예시를 적는다.

## 우려 사항
사용자가 결정해야 하는 것. 결정되면 아래로 옮긴다.

없음. `orchestration-fanout` 주기의 결정은 아래와 `docs/specs/skills.md`의 결정 9, 10, 16에 있다. 스킬의 내용에 관한 결정은 `docs/specs/skills.md`에 있다.

## 결정 사항
2026-11-25 사용자가 승인한 결정.

- docs 뼈대는 `docs/STATUS.md`, `docs/specs/.gitkeep`, `docs/archive/.gitkeep`이다.
- `AGENTS.md`는 명령 중심 최소 구성이다(내용은 아래 "화면과 인터페이스").
- 실행 방법은 harness 폴더에서 한 번 전역 링크한 뒤 대상 프로젝트에서 `harness init`이다.
- 스킬은 대상 프로젝트의 `.claude/skills/ai-sdlc/`에만 설치한다. 전역(`~/.claude/skills/`) 설치는 지원하지 않는다.
- 스킬 덮어쓰기의 범위(우려 사항 1): 원본에 있는 파일만 대상에 넣는다. 이름이 같은 파일은 대상에서 고쳤더라도 묻지 않고 덮어쓰고 출력에 `updated`로 표시한다. 원본에 없는 파일과 다른 스킬 폴더는 건드리지 않으며, 원본에서 지워진 예전 파일도 대상에서 지우지 않는다.
- 전역 링크(우려 사항 2): 링크는 사용자가 직접 한 번 한다. pnpm의 전역 bin 폴더가 `PATH`에 있어야 하고, 없으면 `pnpm setup`을 실행한다. 명령은 `pnpm add --global link:<저장소 경로>`다.
- `STATUS.md` 뼈대의 원본(우려 사항 3): CLI는 사본을 따로 두지 않는다. 실행할 때 `templates.md`의 `docs/STATUS.md` 코드 블록을 읽어 그대로 쓰고, 그 블록을 찾지 못하면 오류로 끝낸다.
- `README.md`(우려 사항 4): 링크 절차와 사용법을 적는 일을 이번 범위에 넣는다(R10). `README.md`의 첫 커밋도 `scaffold-cli` 브랜치에서 한다.
- Node 최소 버전(우려 사항 5): `package.json`의 `engines`를 Node 22.18 이상으로 둔다.
- 영역 이름: 이 spec의 `<spec_name>`은 `cli`다.

2026-11-27 사용자 요청으로 더한 것.

- 스킬을 Codex에서도 쓰도록 대상의 `.agents/skills/ai-sdlc/`에도 설치한다. 덮어쓰기 규칙은 `.claude/skills/ai-sdlc/`와 같다. 원본은 여전히 이 저장소의 `.claude/skills/ai-sdlc/` 하나다.
- 생성되는 `AGENTS.md`에 "스킬" 절을 더해, 스킬을 만들거나 고칠 때 Claude Code용과 Codex용을 둘 다 두게 한다.
- 이 저장소에도 `.agents/skills/ai-sdlc/`를 사본으로 두고, 두 폴더의 내용이 같은지 테스트로 확인한다(R12).

2026-11-25 Build 중에 고친 것. 같은 날 사용자가 다시 승인했다.

- 링크 명령을 `pnpm link --global`에서 `pnpm add --global link:<저장소 경로>`로 고쳤다. 이유: pnpm 12.21.0의 `pnpm link`에는 `--global` 옵션이 없다. 바꾼 명령은 실제로 실행해 `harness` 명령이 생기고, 원본 `SKILL.md`를 고친 뒤 다시 설치하지 않아도 `updated`로 반영되는 것을 확인했다.
- Node 최소 버전을 22에서 22.18로 올렸다. 이유: 사용자 요청으로 CLI를 TypeScript로 쓰고 빌드 없이 실행하는데, Node가 `.ts`를 바로 실행하는 것은 22.18부터다.
- R1에 `.DS_Store`를 복사하지 않는다는 예외를 더했다. 이유: Finder가 만드는 파일이고 스킬의 일부가 아니다.

2026-11-27 사용자가 승인한 결정(`lint-hook-option` 주기, 우려 사항 1~10).

1. lint 명령의 출처: 대상의 `package.json`의 `scripts.lint`로 기본값을 잡는다(R21). 대화 중에는 기본값을 보여 주고 Enter로 받거나 직접 입력하게 한다. `--lint`는 기본값을 쓰고, 기본값이 없으면 아무것도 쓰지 않고 오류로 끝난다. 터미널이 아닌 곳에서도 명령을 줄 수 있게 `--lint-command <명령>`을 더한다. `--lint-command`는 `--lint`를 뜻하며 둘을 함께 주면 `--lint-command`의 명령을 쓴다. 버린 안: `<TODO>`로 남기기. 채우기 전까지 hook이 항상 실패한다.
2. lint 명령은 대상의 `scripts/lint.sh` 한 곳에만 적고, 세 hook은 이 스크립트를 부른다. 처음 제안한 `.harness/lint.sh` 대신 사용자가 이 경로를 골랐다. 스크립트는 실패하면 출력을 stderr에 쓰고 2로, 성공하면 아무것도 출력하지 않고 0으로 끝난다. 2는 git에서는 커밋 실패, Claude Code와 Codex의 `Stop` hook에서는 끝내지 말고 stderr로 계속하라는 뜻이다. 이 파일은 커밋하는 파일이다.
3. stdin과 stdout이 모두 터미널일 때만 묻는다. 아니면 묻지 않고, `--lint`가 없으면 hook을 만들지 않으며 그 사실을 한 줄로 알린다. 질문의 기본값은 "아니오"(`[y/N]`)다. `--lint`와 `--lint-command`는 "`--force` 같은 옵션을 두지 않는다"의 예외다.
4. git hook은 `git rev-parse --git-path hooks/pre-commit`의 경로에 만든다. 이미 있거나 `core.hooksPath`가 있으면(husky 등) `skipped`, git 저장소가 아니면 git hook만 `skipped`다. clone한 곳에서는 `harness init`을 다시 실행해 빠진 hook을 만든다. 버린 안: `.githooks/`와 `core.hooksPath`. 설정을 clone마다 다시 해야 하는 점은 같고, 설정하는 순간 `.git/hooks/`의 다른 hook이 모두 꺼진다.
5. R7에 예외를 둔다(R22). git이 알려 준 `pre-commit` 한 파일에는 대상 밖이어도 쓴다(worktree). 그 경로는 절대 경로로 출력한다. 버린 안: worktree에서는 `skipped`.
6. 에이전트가 lint를 고치지 못해도 항상 막는다. 끝없이 이어지면 사용자가 Esc로 끊는다. 버린 안: `stop_hook_active`가 참이면 한 번만 다시 시도하기.
7. 대상에 `scripts/lint.sh`가 있으면 강제 중으로 본다. 묻지 않고 빠진 hook 파일만 만들며 `scripts/lint.sh`는 건드리지 않는다.
8. hook을 만든 실행의 끝에 Claude Code 작업 공간 신뢰와 Codex 프로젝트·`/hooks` 신뢰가 필요하다는 안내를 한 줄로 출력한다. `~/.codex/`는 고치지 않는다.
9. lint는 스테이지된 내용이 아니라 작업 폴더 전체를 검사한다. 스테이지된 파일만 검사하는 것은 범위 밖이다.
10. 사용자가 직접 만든 `scripts/lint.sh`가 이미 있어도 결정 7과 같이 다룬다. harness가 만든 것인지 구분하지 않는다. 그 파일은 `skipped`로 두고, 나머지 hook은 그 스크립트를 부르게 만든다. 결과: 묻지 않고 hook이 생기고, 그 스크립트가 실패할 때 2가 아닌 코드로 끝나면 커밋은 막히지만 에이전트 차단은 빠진다(Claude Code는 2만 차단으로 본다). 버린 안: 표시 줄(`HARNESS_LINT_HOOK=1`)로 구분해 남이 만든 파일이면 hook을 만들지 않기.

2026-11-29 Build 중에 고친 것(`docs/archive/lint-hook-option-plan-2026-11-29.md`의 우려 1~5). 같은 날 사용자가 결정했다.

- 기본 실행 예시 두 개("빈 프로젝트에서 실행", "다시 실행")에 lint 질문 줄을 넣었다. 이유: R13에 따라 터미널에서는 항상 질문이 먼저 나오는데 예시에 없었다.
- R14의 안내 문구를 정하고 예시를 더했다. 이유: "그 사실을 출력한다"만 있고 문구가 없었다.
- R15에 "`scripts/lint.sh`가 없을 때" 조건과 줄바꿈 금지를 더했다. 이유: `scripts/lint.sh`가 있는데 `--lint`를 주고 기본값이 없으면 R15(오류)와 R20(빠진 hook 만들기)이 어긋났다. R20을 앞세운다. 줄바꿈이 든 명령은 `scripts/lint.sh`를 깨뜨린다.
- R26을 더했다. 이유: 대상이 git 저장소의 하위 폴더면 `pre-commit`과 Codex hook이 최상위의 `scripts/lint.sh`를 찾아 매번 실패한다. 버린 안: hook에 대상 경로를 박아 넣기.
- `scripts/lint.sh`에서 lint 명령을 `( )`로 묶었다. 이유: `a && b 2>&1`처럼 이은 명령은 `2>&1`이 마지막 명령에만 걸려 앞 명령의 stderr를 놓친다.

2026-11-29 Test 단계에서 고친 것. 구현 맥락을 모르는 하위 에이전트의 점검에서 나왔고, 같은 날 사용자가 결정했다.

- git `pre-commit`은 최상위에 `scripts/lint.sh`가 없으면 통과한다(R18). 이유: 같은 저장소의 모든 브랜치와 worktree가 hook을 함께 써서, `scripts/lint.sh`가 없는 브랜치(머지 전의 `main` 등)에서 커밋이 "파일 없음"으로 막혔다.
- `scripts/lint.sh`가 있어 `--lint-command`를 쓰지 않았으면 그 사실을 알린다(R20). 이유: 0으로 끝나고 아무 말이 없어 명령이 바뀐 줄 알기 쉬웠다.
- `--lint-command`의 값이 잘못되면 "알 수 없는 명령" 대신 값 문제라고 알린다(R15). 이유: 옵션을 지원하지 않는 것처럼 읽혔고, 줄바꿈이 든 값은 오류 줄을 깨뜨렸다.
- git hook을 만들지 못했으면 기존 hook에 더할 줄을 알린다(R18). 기존 `pre-commit`이 harness가 만든 것과 같으면 `unchanged`로 보고하고 안내하지 않는다. 이유: 그렇지 않으면 다시 실행할 때마다 안내가 나온다.
- `scripts/lint.sh`의 실패 문구를 "아래 오류를 고치세요."로 바꿨다. 이유: 사람이 커밋하다 볼 때 "다시 끝내세요"가 어색했다.
- 바꾸지 않은 것: lint 명령 질문의 Ctrl-D는 빈 답과 같다(기본값이 있으면 그것을 쓴다). 질문은 `harness init: <경로>` 줄보다 먼저 나온다.

2026-11-29 Deploy 검토(`/code-review`)에서 고친 것.

- `scripts/lint.sh`가 lint 명령을 `$( (<명령>) 2>&1 )` 한 줄에 끼우던 것을 함수 `harness_lint`의 본문 한 줄로 옮겼다. 이유: 명령이 `(`로 시작하면 `((…))`가 되어 bash가 산술식으로 읽었고, 명령 끝의 `# 주석`이 닫는 괄호까지 주석으로 만들어 항상 문법 오류(2)가 났다. 그러면 모든 커밋과 에이전트 종료가 막힌다. 함수 호출에 `2>&1`을 걸므로 이은 명령의 stderr도 그대로 모은다. macOS `/bin/sh`와 `dash`에서 `(true)`, `true # 주석`, `(cd / && echo hi; false)`, `echo first >&2 && false`를 확인했다.
- "사용법과 오류" 예시의 도움말과 사용법 줄이 예전 것이었다. 도움말은 "도움말" 절 하나에만 두고, 사용법 줄을 지금 출력으로 고쳤다. 이유: `AGENTS.md`의 "출력, 도움말을 바꾸면 spec의 예시도 같이 고친다"를 어겼다.

2026-11-29 사용자가 승인한 결정(`orchestration-skill` 주기). 앞의 셋은 intent 인터뷰에서, 뒤의 둘은 이 spec의 우려 사항 1~2에서 정했다.

- `harness init`은 orchestration 스킬을 항상 설치한다. 덮어쓰기 규칙은 ai-sdlc와 같다(R27). 2026-11-29 Deploy 검토 뒤 예외를 더했다: harness가 설치하지 않은 같은 이름의 폴더는 건드리지 않는다(R31).
- 대상에는 Claude Code용 `.claude/skills/orchestration/`에만 설치하고, Codex용 `.agents/skills/`에는 설치하지 않는다. 사용자의 말: "Claude Code에만 설치하시오".
- 이 저장소에는 원본 `.claude/skills/orchestration/`과 같은 내용의 사본 `.agents/skills/orchestration/`을 둔다(R29). 사용자의 말: "둘 다 두자 그냥."
- hc가 없을 때의 안내(우려 1): `PATH`의 폴더마다 실행할 수 있는 `hc` 파일이 있는지만 보고 `hc`를 실행하지 않는다. 없으면 실행할 때마다 안내 줄의 맨 뒤에 쓴다(R28). 버린 안: `hc --version`을 실행해 확인하기. 외부 명령이 늘고, core가 죽어 있는 경우처럼 스킬이 실제로 쓸 때와 결과가 달라질 수 있는 것은 같다.
- "다음:" 줄과 생성되는 `AGENTS.md`는 바꾸지 않고, 도움말(R30)과 `README.md`에만 orchestration을 적는다(우려 2). 이유: Claude Code는 스킬의 `description`을 보고 스스로 읽고, `AGENTS.md`는 이 스킬이 없는 대상의 Codex도 읽는다. 버린 안: `AGENTS.md`의 "작업 방식"에 한 줄 더하기.

2026-11-29 Test 단계에서 고친 것(`orchestration-skill` 주기). 구현 맥락을 모르는 하위 에이전트의 점검에서 나왔고, 같은 날 사용자가 결정했다.

- R28의 안내 문구를 `hc(herdr-core)를 찾지 못했습니다. orchestration 스킬을 쓸 때 hc가 없으면 하위 에이전트를 Claude Code의 Agent 도구로 띄웁니다.`로 바꿨다. 이유: 예전 문구("orchestration 스킬은 hc가 없으면 Claude Code의 Agent 도구로 대신 맡깁니다")는 CLI가 이미 무언가를 띄웠다는 뜻으로 읽힐 수 있었다.
- 바꾸지 않은 것: 같은 점검이 이전 주기의 문구 셋(`--lint` 안내에 `scripts.lint` 조건이 없음, `updated`가 대상의 수정을 덮어썼다는 뜻을 드러내지 않음, lint hook 신뢰 안내의 "돕니다")도 헷갈린다고 했다. 이번 범위가 아니어서 Maintain 단계에서 `docs/STATUS.md`의 알려진 문제에 재현 방법과 함께 남긴다.

2026-11-29 Deploy 검토에서 고친 것(`orchestration-skill` 주기). 새 맥락의 `/code-review`가 찾았고, 같은 날 사용자가 결정했다.

- R31을 더했다. 대상의 `.claude/skills/orchestration`이 harness가 설치한 것(`SKILL.md`의 frontmatter에 `installed-by: harness` 표식이 있는 것)이 아니면 건드리지 않고 `skipped`로 알린다. 도움말(R30)도 이에 맞춰 고쳤다. 이유: 예전에는 사용자가 직접 만든 같은 이름의 스킬을 첫 실행에서도 묻지 않고 덮어썼다. 그 폴더가 대상 밖을 가리키는 링크면 init 전체가 1로 끝나 docs와 `AGENTS.md`를 만들지 않았다. 이 주기 전에는 그 폴더가 "다른 스킬 폴더"라서 건드리지 않던 곳이다. 버린 안: 스킬 이름을 `harness-orchestration`으로 바꾸기. 그대로 덮어쓰고 README에만 적기.

2026-11-29 사용자가 승인한 결정(`orchestration-fanout` 주기). 이유와 버린 안은 `docs/specs/skills.md`의 결정 9, 10, 16에 있다.

- R32를 더하고 R1, R4, R12를 고쳤다. Codex용 `.agents/skills/ai-sdlc/`에는 원본에서 Claude Code 블록(`<!-- claude-code -->`부터 `<!-- /claude-code -->`까지)을 뺀 내용을 쓴다. Claude Code용에는 표시째 원본 그대로 쓴다. 표시째 두는 이유: 대상이 이 저장소 자신일 때 원본이 바뀌지 않아야 한다(R8). 사용자의 말: "codex에는 넣지 않는다."
- R33을 더했다. `scripts/lint.sh`는 `HARNESS_SUBAGENT`가 비어 있지 않으면 검사하지 않고 0으로 끝난다. orchestration의 부모가 하위 에이전트를 이 값으로 띄운다.
- R34를 더했다. lint 명령이 126이나 127로 끝나면(명령을 찾지 못하거나 실행하지 못하면) 막지 않고, 안내와 출력을 stderr에 쓰고 1로 끝난다. 이유: hc가 띄운 Codex에서 `pnpm: command not found`가 lint 실패(2)로 보고되어 Stop hook이 끝없이 막았다. 결과: git `pre-commit`에서는 1도 커밋을 막는다. Claude Code는 1을 막지 않는 hook 오류로 다룬다. Codex가 1을 어떻게 다루는지는 Test에서 확인한다. 버린 안: 이미 한 번 막힌 뒤(`stop_hook_active`)에는 다시 막지 않기.
- 이미 있는 `scripts/lint.sh`는 지금처럼 고치지 않는다(R20). 새 양식인지는 orchestration 스킬이 첫 검사 줄 `[ -n "${HARNESS_SUBAGENT:-}" ] && exit 0`이 있는지로 알아본다.

2026-11-29 Test 단계에서 사용자가 결정한 것(`orchestration-fanout` 주기). 근거는 `docs/archive/orchestration-fanout-plan-2026-11-29.md`의 "Test에서 찾은 것"이다.

- R35, R36을 더하고 R19, R23을 고쳤다. `harness init`은 orchestration과 함께 Claude Code의 UserPromptSubmit hook을 `.claude/settings.json`에 만든다. lint hook을 켜지 않아도 만든다. 이유: description만으로는 다섯 번에 한 번 스킬을 읽지 않았다. 사용자의 답: "이번에 hook까지 더함", "orchestration과 함께 항상". 이미 있는 파일은 건드리지 않고 안내한다(사용자의 답: "건드리지 않고 안내"). 버린 안: lint처럼 묻기, lint hook을 켤 때만 만들기, 이미 있는 JSON에 합치기.
- 생성되는 `AGENTS.md`의 "스킬" 절에서 "같은 내용으로"를 빼지 않고, `ai-sdlc`와 `orchestration`은 `harness init`이 덮어쓰므로 직접 맞추지 않는다는 문장을 더했다(R3). 이유: 같은 실행이 설치한 두 `ai-sdlc`는 일부러 내용이 달라, 그 절대로 맞추면 Codex용에 Claude Code 전용 문구가 들어간다.
- R34의 안내를 `PATH에 명령이 있고 실행할 수 있는지 확인하세요.`로 바꿨다. 이유: 126은 명령은 있지만 실행할 수 없을 때다.
- R35의 세부(설계 중 우려 1~5, 같은 날 사용자가 제안대로 결정):
  1. 파일이 harness가 만든 "orchestration hook만" 든 내용과 바이트까지 같으면 harness의 것으로 보고, lint hook을 만드는 실행에서 두 hook을 든 내용으로 고친다(`updated`). 이유: 그러지 않으면 lint 없이 시작한 대상에 나중에 `--lint`를 켤 때 Claude Code의 Stop hook이 빠진다. 예전에 harness가 lint용으로 만든 것과 사용자가 쓴 것은 건드리지 않는다.
  2. `skipped`일 때 그 파일에 hook 명령의 JSON 문자열이 없으면 더할 조각을 한 줄로 알린다. 있으면 알리지 않는다. 버린 안: 건너뛸 때마다 알리기.
  3. R31로 orchestration을 건너뛰어도 hook을 만든다. 버린 안: 그때는 만들지 않기.
  4. 이 저장소의 `.claude/settings.json`은 이 주기에 손으로 두 hook을 든 내용으로 바꾼다.
  5. lint hook 파일을 만들지 않고 `.claude/settings.json`만 만들거나 고친 실행의 신뢰 안내(R23).
- Test에서 고친 것(같은 날 사용자 결정). R35의 안내에 `"hooks"`가 없으면 만들라는 설명을 더했다. 구현 맥락을 모르는 하위 에이전트가 `{}`처럼 `"hooks"`가 없는 파일에는 어디에 더할지 헷갈린다고 했기 때문이다.

2026-11-29 Deploy 검토에서 고친 것(`orchestration-fanout` 주기).

- A. Codex용과 Claude Code용 `ai-sdlc`의 장치 번호와 아이노드 번호가 같으면 Codex용을 건너뛴다(R32). 대소문자를 구분하지 않는 파일 시스템에서는 대소문자만 다른 경로가 같은 폴더를 가리킬 수 있고, 링크를 따라 쓰면 Claude Code용 파일에서도 블록이 지워지기 때문이다.
- B. 2026-11-29 사용자 결정으로 링크 수가 2 이상인 파일의 갱신을 건너뛴다(R7). 세 번째 검증에서 임시 파일로 교체한 대상 경로의 실행 금지 ACL과 확장 속성이 사라져 기각됐다. 건너뛰면 대상과 다른 링크의 내용, ACL, 확장 속성이 보존된다. 해당 파일은 사용자가 하드 링크를 끊고 다시 실행할 때까지 갱신되지 않는다.
- 네 번째 검증에서 읽을 수 없는 하드 링크 스킬이 초기화를 멈추고 도움말에 하드 링크 예외가 빠져 기각됐다. 2026-11-29 사용자 결정에 따라 대상 파일을 읽기 전에 `lstat`으로 링크 수를 확인하고, 하드 링크면 건너뛴다는 설명을 도움말에 넣었다.
- C. 기존 `.claude/settings.json`을 읽지 못하면 건너뛰고 hook을 더하는 방법을 알린다(R35). 읽기 권한 문제로 나머지 초기화까지 멈출 필요가 없기 때문이다.
- 다섯 번째 검증에서 읽기와 속성 조회를 막는 macOS ACL 때문에 `.claude/settings.json`의 `lstat`이 실패해 초기화가 멈추고 Codex hook이 생성되지 않아 기각됐다. 2026-11-29 사용자 결정에 따라 파일이 없다는 `ENOENT`를 제외한 `lstat`, 열기, 읽기 실패는 `skipped`(이미 있음)와 R35 안내를 출력하고 계속한다.
- D. `"hooks"` 객체와 그 안의 `"UserPromptSubmit"` 배열이 없으면 각각 만들고, 배열에 항목 하나를 더하라고 안내한다(R35). `{}`에서도 어디에 더할지 알 수 있고, 이미 배열에 든 사용자 hook을 보존할 수 있다.
- G·H. Claude Code 블록을 뺄 때 LF, CRLF, CR 줄바꿈을 모두 인식하고 나머지 바이트를 보존한다(R32). CR로 끝나는 줄의 표시도 찾고 UTF-8이 아닌 원본의 내용도 보존해야 하기 때문이다.
- I. lint 스크립트의 첫 검사 줄과 orchestration hook이 `${HARNESS_SUBAGENT:-}`를 쓰고, 새 양식은 이 첫 줄로 판별한다(R33, R36). 변수가 없는 `sh -u`에서도 실행되고 orchestration과 같은 기준으로 판별해야 하기 때문이다.
- lint hook을 다시 실행하는 예시에 신뢰 안내를 더하고, `.claude/settings.json`만 갱신되는 경우의 테스트를 더했다(R23). 그 파일 하나만 갱신되어도 같은 안내가 나오기 때문이다.
- 바꾸지 않은 것
  - `HARNESS_SUBAGENT`가 비어 있지 않으면 git `pre-commit`도 lint를 건너뛴다. 하위 에이전트는 커밋하지 않고 부모가 끝에 lint를 실행한다.
  - 하위 에이전트는 부모의 `PATH`로 찾는다. 같은 이름의 실행 파일이 여러 곳에 있으면 `PATH` 앞쪽에 있는 것이 실행된다.
  - 같은 대상에서 `init`을 두 개 동시에 실행하면 Stop hook이 사라질 수 있다. 두 실행이 `.claude/settings.json`을 각각 읽고 쓴다.
  - 예전 명령 `[ -n "$HARNESS_SUBAGENT" ]`을 쓰는 orchestration hook만 든 `.claude/settings.json`에 lint를 켤 때 Stop hook을 자동으로 더하지 않는다. 그 형식은 `main`의 harness가 만든 적이 없고 이 브랜치의 연습용 저장소에만 있다.

## 현재 상태
코드에서 확인한 사실(2026-11-25, 브랜치 `scaffold-cli`).

- 추적되는 파일은 `.gitignore`, `.claude/skills/ai-sdlc/SKILL.md`, `.claude/skills/ai-sdlc/templates.md`, `docs/scaffold-cli/intent.md`다.
- `README.md`는 있지만 커밋되지 않았다.
- `package.json`이 없다. Node 코드와 테스트가 없다.
- `docs/STATUS.md`와 `AGENTS.md`가 없다.
- 설치된 도구는 Node v22.22.3, pnpm 12.21.0이다.
- `templates.md`의 `## docs/STATUS.md` 절 아래 코드 블록에 `STATUS.md` 양식이 있다.

코드와 문서에서 확인한 사실(2026-11-27, 브랜치 `lint-hook-option`).

- `harness init`은 hook을 만들지 않는다. `src/init.ts`가 쓰는 것은 두 스킬 폴더, `docs/STATUS.md`, `docs/specs/.gitkeep`, `docs/archive/.gitkeep`, `AGENTS.md`뿐이다.
- `src/cli.ts`의 인자 파서는 `--help`(`-h`)만 받고, 다른 옵션은 "알 수 없는 명령"으로 1을 낸다. `run()`은 동기 함수이고 stdin을 받지 않는다.
- 이 저장소에는 `.claude/settings.json`, `.codex/`, `scripts/`가 없다. `.git/hooks/`에는 예제(`*.sample`)만 있고 `core.hooksPath`는 설정돼 있지 않다.
- 이 저장소의 lint 명령은 `pnpm lint`(`package.json`의 `scripts.lint`가 `eslint .`)이고 `packageManager`는 `pnpm@12.21.0`이다.
- 설치된 도구: git 2.54.0, Claude Code 2.1.332, codex-cli 0.172.0.
- Claude Code hook(문서, https://code.claude.com/docs/en/hooks):
  - 공유 프로젝트 설정은 `.claude/settings.json`이다.
  - `Stop` 이벤트는 matcher를 쓰지 않는다. 명령이 종료 코드 2로 끝나면 Claude가 멈추지 않고 대화를 이어 가며, stderr가 그 이유로 전달된다.
  - 입력의 `stop_hook_active`는 이미 `Stop` hook 때문에 계속되는 중이면 참이다. 연속 차단 횟수의 상한은 문서에 없다.
  - `$CLAUDE_PROJECT_DIR`는 세션을 시작한 프로젝트 루트다. 명령의 기본 시간 제한은 600초다.
  - 작업 공간 신뢰 창을 수락하기 전에는 설정 파일의 hook이 돌지 않는다.
- Codex hook(문서, https://learn.chatgpt.com/docs/hooks):
  - 프로젝트 hook은 `.codex/hooks.json` 또는 `.codex/config.toml`의 `[hooks]`에 둔다. 형식은 Claude Code의 `hooks` 객체와 같은 모양이다(`"Stop": [{ "hooks": [{ "type": "command", "command": … }] }]`).
  - hook은 기본으로 켜져 있다. 이 컴퓨터의 `codex features list`도 `hooks stable true`다.
  - 프로젝트 `.codex/`는 그 프로젝트를 신뢰해야 읽는다. 각 hook 정의도 `/hooks`에서 신뢰해야 돌고, 정의가 바뀌면 다시 신뢰해야 한다.
  - `Stop` 명령이 종료 코드 2로 끝나면 stderr 내용으로 새 이어 가기 프롬프트를 만든다. 0으로 끝날 때 stdout은 비었거나 JSON이어야 한다.
  - 입력에 `stop_hook_active`가 있다. 연속 차단 횟수의 상한은 문서에 없다.
  - 명령은 세션의 작업 폴더에서 돈다. 일반 hook에 프로젝트 루트를 알려 주는 환경 변수는 문서에 없다.

코드에서 확인한 사실(2026-11-29, 브랜치 `orchestration-skill`).

- `bin/harness.ts`는 `.claude/skills/ai-sdlc`를 `skillSourceDir`로 `run()`에 넘긴다. 스킬 원본은 이 하나뿐이다.
- `src/init.ts`의 `SKILL_DESTS`는 `.claude/skills/ai-sdlc`와 `.agents/skills/ai-sdlc`이고, 한 원본을 두 곳에 같은 규칙(`syncSkill`)으로 쓴다. `docs/STATUS.md` 뼈대도 같은 원본의 `templates.md`에서 읽는다.
- 이 저장소의 `.claude/skills/`와 `.agents/skills/`에는 `ai-sdlc`만 있다. R12 테스트는 `test/init.test.ts`에서 두 `ai-sdlc` 폴더의 해시를 비교한다.
- 실행하는 외부 명령은 `src/lint.ts`의 `spawnSync('git', …)`뿐이다. `PATH`나 다른 환경 변수를 읽는 코드는 없다.
- 출력 끝의 안내 줄은 `src/cli.ts`의 `run()`에서 이 순서로 붙는다: "다음:" 줄(`AGENTS.md`를 만든 경우), lint hook 신뢰 안내, git hook 안내, lint 결정의 안내.
- 이 컴퓨터의 도구: hc 0.1.22(`~/.local/bin/hc`), codex-cli 0.172.0, Claude Code 2.1.332.

코드와 이 컴퓨터에서 확인한 사실(2026-11-29, 브랜치 `orchestration-fanout`).

- `src/init.ts`는 `SKILL_DESTS`의 두 곳(`.claude/skills/ai-sdlc`, `.agents/skills/ai-sdlc`)에 원본의 같은 파일을 같은 규칙(`syncSkill`)으로 쓴다. 이 저장소의 두 ai-sdlc 폴더가 같다는 테스트(R12)가 있다.
- `scripts/lint.sh` 양식(`src/lint.ts`의 `LINT_SCRIPT_TEMPLATE`)은 lint 명령이 0이 아니면 무엇으로 끝나든 2로 끝난다. 명령을 찾지 못한 127도 2가 된다.
- hc가 띄운 Codex(작업 폴더는 이 저장소)에서 이 저장소의 `scripts/lint.sh`가 `pnpm: command not found`로 2를 돌려주자, Codex의 Stop hook이 약 90초에 48번 막았고 터미널을 정리할 때까지 멈추지 않았다. 원인은 hc가 띄운 프로그램의 `PATH`에 `~/Library/pnpm/bin`이 없는 것이다(`docs/specs/skills.md`의 "현재 상태").

## 요구사항
"대상"은 `harness init`을 실행한 현재 폴더다. "원본"은 이 저장소의 `.claude/skills/ai-sdlc/`다. "orchestration 원본"은 이 저장소의 `.claude/skills/orchestration/`이다.

| ID | 요구사항 | 확인 방법 |
|---|---|---|
| R1 | `harness init`은 대상의 `.claude/skills/ai-sdlc/`(Claude Code용)와 `.agents/skills/ai-sdlc/`(Codex용)에 원본의 모든 파일을 만든다. Claude Code용은 원본과 같은 내용이고, Codex용은 R32대로 Claude Code 블록을 뺀 내용이며, Claude Code용과 같은 폴더를 가리키면 R32에 따라 건너뛴다. `.DS_Store`는 복사하지 않는다. | 자동 테스트: 빈 임시 폴더에서 실행한 뒤 두 대상 폴더의 파일 목록이 원본과 같고, Claude Code용의 해시는 원본과, Codex용의 해시는 블록을 뺀 원본과 같다. |
| R2 | `docs/STATUS.md`, `docs/specs/.gitkeep`, `docs/archive/.gitkeep`을 만든다. `docs/specs/`나 `docs/archive/`가 이미 있으면 그 폴더에는 아무것도 만들지 않는다. | 자동 테스트: 빈 폴더에서 세 파일이 생긴다. `docs/specs/a.md`가 있는 폴더에서는 `docs/specs/.gitkeep`이 생기지 않는다. |
| R3 | `AGENTS.md`를 아래 "화면과 인터페이스"의 내용으로 만든다. | 자동 테스트: 생성된 파일이 기대 내용과 같다. |
| R4 | 다시 실행하면 스킬 파일은 원본 내용(Codex용 ai-sdlc는 R32를 적용한 내용)이 된다. R7로 건너뛰는 하드 링크 파일, R31과 R32로 건너뛰는 폴더, `docs/` 아래 파일, `AGENTS.md`는 바뀌지 않는다. | 자동 테스트: 첫 실행 뒤 대상의 `SKILL.md`, `docs/STATUS.md`, `AGENTS.md`를 고치고 다시 실행한다. Claude Code용 `SKILL.md`는 원본의 해시로, Codex용 `SKILL.md`는 블록을 뺀 원본의 해시로 돌아오고, 나머지 둘은 고친 내용과 수정 시각이 그대로다. 하드 링크된 스킬 파일은 R7의 테스트로 확인한다. |
| R5 | 다룬 파일마다 한 줄씩 상태를 출력한다: `created`, `updated`, `unchanged`, `skipped`. R31, R32로 폴더를 건너뛰면 폴더당 한 줄을 쓴다. 성공하면 종료 코드는 0이다. | 자동 테스트: 첫 실행과 두 번째 실행의 출력과 종료 코드가 아래 예시와 같다. |
| R6 | 스킬은 실행할 때 원본에서 읽는다. 원본을 고친 뒤 다시 링크하거나 빌드하지 않아도 다음 `harness init`에 반영된다. | 자동 테스트: 원본 위치를 임시 폴더로 바꿔 실행하고, 원본 파일을 고친 뒤 다시 실행하면 대상이 바뀐다. 수동: 링크된 상태에서 원본 `SKILL.md`를 고치고 대상에서 다시 실행한다. |
| R7 | 대상 폴더 밖에는 쓰지 않는다(R22의 예외 참조). 대상 스킬 파일이나 `.claude/settings.json`의 내용을 읽기 전에 `lstat`으로 링크 수(`nlink`)를 확인한다. 링크 수가 2 이상이면 파일을 읽거나 쓰지 않고 `skipped    <경로> (하드 링크)`를 출력한 뒤 나머지 작업을 이어 간다. 이 줄 때문에 종료 코드는 바뀌지 않는다. 대상과 그 파일을 가리키는 다른 경로의 내용, ACL, 확장 속성은 그대로다. 링크 수가 1인 파일을 갱신할 때는 같은 아이노드에 쓴다. 하드 링크가 아닌 대상 스킬 파일을 읽지 못하면 R9대로 오류와 함께 1로 끝난다. 네트워크를 쓰지 않는다. | 자동 테스트: 쓰려는 경로가 모두 대상 폴더 아래다. 하드 링크된 스킬과 설정의 갱신을 건너뛰며 대상과 대상 밖 파일의 내용과 아이노드가 그대로다. 하드 링크가 없는 스킬은 내용이 갱신되고 아이노드는 그대로다. CLI에서 건너뛰는 두 상태 줄이 예시와 같고 나머지 초기화도 마친다. 권한이 `000`인 하드 링크도 건너뛰고, 링크가 하나만 남은 읽을 수 없는 스킬 파일은 오류와 함께 1로 끝난다(root에서는 건너뛴다). 코드 검토: 네트워크를 쓰는 모듈과 의존성이 없다. |
| R8 | 대상이 이 저장소 자신이면 스킬 파일을 `unchanged`로 보고하고 내용을 망가뜨리지 않는다. | 자동 테스트: 원본과 대상이 같은 폴더인 상태로 실행한 뒤 스킬 파일 해시가 그대로다. |
| R9 | `harness`, `harness --help`는 사용법을 출력하고 0으로 끝난다. 모르는 명령이나 옵션은 사용법을 stderr에 출력하고 1로 끝난다. 파일을 쓰지 못하면 경로와 이유를 stderr에 출력하고 1로 끝난다. | 자동 테스트: 각 경우의 출력과 종료 코드. 쓰기 실패는 읽기 전용 폴더로 확인한다. |
| R10 | `README.md`에 처음 한 번 하는 링크 절차와 `harness init` 사용법, 다시 실행했을 때의 동작을 적는다. | 수동: `README.md`의 명령을 그대로 따라 해서 성공한다. |
| R12 | 이 저장소의 `.agents/skills/ai-sdlc/`는 `.claude/skills/ai-sdlc/`에 R32를 적용한 것과 내용이 같다. | 자동 테스트: 두 폴더의 파일 목록이 같고, `.agents` 쪽 파일마다 원본에서 블록을 뺀 내용과 같다. |
| R11 | intent의 성공 기준: 빈 프로젝트에서 한 번 실행한 뒤 그 폴더의 Claude Code에서 `/ai-sdlc`가 동작한다. | 수동: 임시 폴더에서 `harness init` 뒤 Claude Code를 열어 `/ai-sdlc`를 실행한다. |

### lint hook (`lint-hook-option` 주기)
"lint hook 파일"은 `scripts/lint.sh`, git의 `pre-commit`, `.claude/settings.json`, `.codex/hooks.json` 네 가지다. 내용은 아래 "화면과 인터페이스"의 "생성되는 lint hook 파일"에 있다. 이 절에서 "lint hook 파일을 만들지 않는다"고 한 실행에서도 `.claude/settings.json`은 R35에 따라 orchestration hook만 든 내용으로 만든다(`orchestration-fanout` 주기).

| ID | 요구사항 | 확인 방법 |
|---|---|---|
| R13 | stdin과 stdout이 모두 터미널이고, `--lint`와 `--lint-command`가 없고, 대상에 `scripts/lint.sh`가 없으면 파일을 쓰기 전에 lint를 강제할지 묻는다. `y`나 `yes`(대소문자 무시)면 lint 명령을 묻고, 그 밖의 답이나 빈 답이면 lint hook 파일을 하나도 만들지 않는다. | 자동 테스트: 터미널로 표시한 가짜 stdin/stdout으로 `y`, `n`, 빈 답을 주고 출력과 파일 목록을 본다. |
| R14 | lint 명령 질문은 R21의 기본값이 있으면 `[기본값]`으로 보여 주고 빈 답이면 그것을 쓴다. 기본값이 없는데 빈 답이면 lint hook 파일을 만들지 않고 출력 끝에 `lint 명령을 입력하지 않아 lint hook을 만들지 않았습니다.`를 쓴다. | 자동 테스트: 기본값이 있는 경우와 없는 경우에 빈 답과 직접 입력한 답을 준다. |
| R15 | 대상에 `scripts/lint.sh`가 없을 때, `harness init --lint`는 묻지 않고 R21의 기본값으로 lint hook 파일을 만든다. 기본값이 없으면 아무 파일도 쓰지 않고 이유를 stderr에 출력하고 1로 끝난다. `harness init --lint-command <명령>`은 묻지 않고 그 명령으로 만든다. `--lint`와 함께 주면 `--lint-command`의 명령을 쓴다. 값이 비었거나, 없거나, 줄바꿈이 있으면 stderr에 `--lint-command에 한 줄짜리 명령을 주세요.`와 사용법 줄을 쓰고 1로 끝난다. `scripts/lint.sh`가 이미 있으면 두 옵션 모두 R20을 따른다. | 자동 테스트: `scripts.lint`가 있는 대상과 없는 대상에서 `--lint`, `--lint-command "true"`, 두 옵션을 함께, `--lint-command`만(값 없음), 줄바꿈이 든 값으로 실행한다. `scripts/lint.sh`가 있고 `scripts.lint`가 없는 대상에서 `--lint`가 0으로 끝난다. 실패한 경우는 실행 전후 파일 목록이 같다. |
| R16 | 터미널이 아니고 `--lint`와 `--lint-command`가 없으면 묻지 않고 lint hook 파일을 만들지 않으며, 출력 끝에 그 사실과 `--lint`를 한 줄로 알린다. | 자동 테스트: 터미널이 아닌 stdin으로 실행한 출력과 파일 목록. |
| R17 | `scripts/lint.sh`는 대상 루트에서 lint 명령을 돌린다. 성공하면 아무것도 출력하지 않고 0, 실패하면 안내 한 줄과 명령의 출력을 stderr에 쓰고 2로 끝난다. 실행 권한이 있다. R33, R34의 경우는 그쪽을 따른다. | 자동 테스트: 명령이 `true`, `false`인 스크립트를 대상의 하위 폴더에서 실행해 stdout, stderr, 종료 코드를 본다. |
| R18 | git hook: 대상이 git 저장소이고 `core.hooksPath`가 없고 `git rev-parse --git-path hooks/pre-commit`의 파일이 없으면, 그 경로에 `scripts/lint.sh`를 부르는 실행 파일을 만든다. 이미 있는데 내용이 harness가 만드는 것과 같으면 `unchanged`, 다르면 `skipped`(이미 있음)다. `core.hooksPath`가 있거나 git 저장소가 아니면 `skipped`로 이유와 함께 보고한다. hook은 커밋하는 브랜치의 최상위에 `scripts/lint.sh`가 없으면 아무것도 하지 않고 0으로 끝난다(같은 저장소의 다른 브랜치와 worktree가 이 hook을 함께 쓴다). 이미 있거나 `core.hooksPath` 때문에 만들지 않았으면 출력 끝에 `git pre-commit을 만들지 않았습니다. 기존 hook에 sh scripts/lint.sh 를 더하면 커밋할 때도 lint를 돕니다.`를 쓴다. | 자동 테스트: 임시 git 저장소에서 lint가 실패하는 명령으로 만든 뒤 `git commit`이 0이 아닌 코드로 끝나고, 성공하는 명령이면 커밋된다. `pre-commit`이 있는 경우(harness가 만든 내용과 다른 내용), `core.hooksPath`가 있는 경우, git이 아닌 폴더를 각각 보고 안내 줄을 본다. `scripts/lint.sh`를 지운 커밋도 hook이 막지 않는다. |
| R19 | 에이전트 hook: `.claude/settings.json`과 `.codex/hooks.json`이 없으면 각각 아래 내용으로 만든다. 있으면 건드리지 않고 `skipped`로 보고한다. `.claude/settings.json`은 R35를 따른다. | 자동 테스트: 생성된 내용이 spec의 코드 블록과 같다. 이미 있는 파일은 내용과 수정 시각이 그대로다. |
| R20 | 대상에 `scripts/lint.sh`가 있으면(harness가 만들었는지와 상관없이) 묻지 않고(`--lint`가 없어도, 터미널이 아니어도) 빠진 lint hook 파일만 만든다. `scripts/lint.sh`는 `skipped`이고 내용이 그대로다. 이때 `--lint-command`를 줬으면 출력 끝에 `scripts/lint.sh가 이미 있어 --lint-command의 명령을 쓰지 않았습니다. 명령을 바꾸려면 scripts/lint.sh를 고치세요.`를 쓴다. | 자동 테스트: 첫 실행 뒤 `.git/hooks/pre-commit`을 지우고 다시 실행하면 그 파일만 `created`다. |
| R21 | lint 명령의 기본값: 대상의 `package.json`에 `scripts.lint`가 있으면 `<pm> run lint`다. `<pm>`은 `packageManager` 필드의 이름(`pnpm@12.21.0`이면 `pnpm`), 없으면 잠금 파일(`pnpm-lock.yaml`→`pnpm`, `yarn.lock`→`yarn`, `bun.lock`·`bun.lockb`→`bun`), 그것도 없으면 `npm`이다. `package.json`이 없거나 읽지 못하거나 `scripts.lint`가 없으면 기본값이 없다. | 자동 테스트: 각 경우의 기본값. |
| R22 | R7의 예외: 쓰기는 대상 폴더 아래와, R18에서 git이 알려 준 `pre-commit` 한 파일에만 한다. 이 예외를 위해 `git` 명령을 실행하지만 네트워크는 쓰지 않는다. | 자동 테스트: git worktree를 대상으로 실행하면 원래 저장소의 hook 폴더에만 `pre-commit`이 생기고 그 경로가 절대 경로로 출력된다. 코드 검토: 실행하는 외부 명령이 `git rev-parse`, `git config --get`뿐이다. |
| R23 | lint hook을 만드는 실행에서 lint hook 파일을 하나라도 만들거나 `.claude/settings.json`을 R35에 따라 갱신하면 끝에 Claude Code 작업 공간 신뢰와 Codex 프로젝트·`/hooks` 신뢰가 필요하다는 안내를 출력한다. lint hook을 만들지 않는 실행에서 `.claude/settings.json`을 만들거나 고치면 `orchestration hook: Claude Code는 이 폴더의 작업 공간 신뢰를 수락해야 돕니다.`를 쓴다. | 자동 테스트: 출력이 아래 예시와 같다. 다른 lint hook 파일이 이미 있고 `.claude/settings.json`만 `updated`여도 lint hook 신뢰 안내가 나온다. |
| R26 | 대상이 git 저장소 안에 있지만 그 저장소의 최상위 폴더가 아니면, 묻지 않고(`--lint`, `--lint-command`가 있어도, `scripts/lint.sh`가 있어도) lint hook 파일을 하나도 만들지 않는다. 출력 끝에 `lint hook을 만들지 않았습니다. 대상이 git 저장소의 최상위 폴더가 아닙니다(<최상위 경로>).`를 쓰고 0으로 끝난다. | 자동 테스트: 임시 git 저장소의 하위 폴더에서 터미널 입력, `--lint`, `--lint-command`로 각각 실행한 출력과 파일 목록. |
| R24 | intent의 성공 기준: 강제를 켠 프로젝트에서 lint 오류가 있는 수정을 시키면 Claude Code와 Codex가 각각 작업을 끝내려다 lint 출력을 받고 고친 뒤에 끝낸다. | 수동: 임시 프로젝트에서 각 도구로 세션을 열어 lint 오류를 넣게 시키고 기록을 남긴다. |
| R25 | intent의 성공 기준: 이 저장소에서 `harness init --lint`로 hook을 켜고, 주석을 넣은 파일을 커밋하면 `local/no-comments`로 커밋이 실패한다. | 수동: 이 저장소에서 실행하고 `git commit`의 출력과 종료 코드를 남긴다. |

### orchestration 스킬 (`orchestration-skill` 주기)
스킬의 내용은 `docs/specs/skills.md`에 있다. 여기서는 설치만 정한다.

| ID | 요구사항 | 확인 방법 |
|---|---|---|
| R27 | `harness init`은 대상의 `.claude/skills/orchestration/`에 orchestration 원본의 모든 파일을 같은 내용으로 만든다. 대상의 `.agents/skills/orchestration/`에는 아무것도 만들지 않는다. `.DS_Store`를 빼는 것과 다시 실행할 때 덮어쓰는 규칙은 R1, R4와 같고(대상에 harness가 설치하지 않은 같은 이름의 폴더가 있으면 R31), 출력 줄은 `.agents/skills/ai-sdlc/` 줄 다음에 온다. 대상이 이 저장소 자신이면 R8과 같이 `unchanged`다. | 자동 테스트: 빈 폴더에서 실행한 뒤 orchestration 원본과 대상 폴더의 해시가 같고 `.agents/skills/orchestration`이 없다. 대상에서 표식을 남기고 고친 orchestration 파일이 다시 실행하면 `updated`로 원본 내용이 된다. 첫 실행과 두 번째 실행의 출력이 아래 예시와 같다(R5). |
| R28 | `PATH`의 어느 폴더에도 실행할 수 있는 `hc` 파일이 없으면 출력 끝 안내 줄의 맨 뒤에 `hc(herdr-core)를 찾지 못했습니다. orchestration 스킬을 쓸 때 hc가 없으면 하위 에이전트를 Claude Code의 Agent 도구로 띄웁니다.`를 쓴다. 종료 코드와 쓰는 파일은 그대로다. `hc`를 실행하지 않는다. | 자동 테스트: 빈 폴더만 든 `PATH`, 실행 권한 없는 `hc`만 있는 `PATH`, 실행할 수 있는 가짜 `hc`가 있는 `PATH`로 각각 실행한 출력과 종료 코드. 코드 검토: 실행하는 외부 명령이 R22 그대로다. |
| R29 | 이 저장소의 `.agents/skills/orchestration/`은 `.claude/skills/orchestration/`과 내용이 같다. | 자동 테스트: 두 폴더의 파일 목록과 해시가 같다. |
| R30 | 도움말이 orchestration 스킬과 그 설치 위치(Claude Code용에만)를 알린다. 내용은 아래 "도움말"과 같다. | 자동 테스트: 도움말이 spec의 예시와 같다. |
| R31 | 대상의 `.claude/skills/orchestration`이 이미 있는데 harness가 설치한 것이 아니면, 그 안에 아무것도 쓰지 않는다. 출력에는 그 자리에 `skipped    .claude/skills/orchestration/ (harness가 설치한 스킬이 아님)` 한 줄을 쓰고 나머지를 이어 간다. 이 줄 때문에 종료 코드가 바뀌지 않는다. "harness가 설치한 것"은 심볼릭 링크가 아닌 폴더이고, 그 안의 `SKILL.md`가 심볼릭 링크가 아닌 파일이며, 그 frontmatter(첫 줄 `---`부터 다음 `---` 줄까지)에 앞뒤 공백을 뺀 `installed-by: harness` 줄이 있는 것이다. orchestration 원본의 `SKILL.md`에는 이 표식이 `metadata:` 아래에 있다. 대상의 `SKILL.md`가 하드 링크면 R7에 따라 표식을 읽지 않고 그 파일의 `skipped` 줄을 출력한다. 설치 표식을 확인할 수 없으므로 폴더의 갱신도 건너뛴다. | 자동 테스트: 표식이 없는 `SKILL.md`, frontmatter 밖에만 있는 표식, 닫히지 않은 frontmatter, `SKILL.md` 없이 다른 파일만 있는 폴더, 빈 폴더, 폴더 대신 파일, 링크인 `SKILL.md`, 대상 밖을 가리키는 링크에서 각각 그 내용과 링크 너머가 그대로이고 `skipped` 줄이 나오며 `AGENTS.md`가 만들어진다. `SKILL.md`가 하드 링크면 그 파일을 `skipped`로 보고하고 폴더에 새 파일을 만들지 않는다. CRLF 줄바꿈과 파일 끝에서 닫히는 frontmatter의 표식도 찾는다. 원본에 표식이 있다. 출력이 아래 예시와 같다. |

### 하위 에이전트와 Codex용 ai-sdlc (`orchestration-fanout` 주기)

| ID | 요구사항 | 확인 방법 |
|---|---|---|
| R32 | "Claude Code 블록"은 원본의 `.md` 파일에서 줄 전체가 `<!-- claude-code -->`인 줄부터, 그 뒤에 처음 오는 줄 전체가 `<!-- /claude-code -->`인 줄까지(두 줄 포함)다. Codex용 `.agents/skills/ai-sdlc/`에 쓰거나 비교할 때는 이 블록을 모두 뺀 내용을 쓴다. 줄 끝은 LF, CRLF, CR을 인정하고 블록 밖의 바이트는 그대로 둔다. 대상의 Codex용 폴더나 그 상위 폴더가 심볼릭 링크여서 두 폴더의 장치 번호와 아이노드 번호가 같으면 Codex용 파일은 쓰지 않는다. 그 자리에 `skipped    .agents/skills/ai-sdlc/ (Claude Code용과 같은 폴더)` 한 줄을 쓰고 나머지 작업을 이어 간다. 이 줄 때문에 종료 코드는 바뀌지 않는다. 블록이 닫히지 않았거나, 여는 줄 없이 닫는 줄이 있거나, 블록 안에 다시 여는 줄이 있으면 아무 파일도 쓰지 않고 stderr에 `오류: 원본 <파일>의 claude-code 표시가 짝이 맞지 않습니다.`를 쓰고 1로 끝난다. (Build에서 고침, 2026-11-29 사용자 승인: 다른 오류와 같은 `오류:` 머리말을 쓴다.) Claude Code용과 orchestration에는 적용하지 않는다. | 자동 테스트: 블록이 있는 가짜 원본으로 실행해 Codex용에서 블록만 빠지고 Claude Code용은 원본과 같다. LF, CRLF, CR이 섞인 원본에서도 블록 밖의 줄바꿈과 UTF-8이 아닌 바이트가 그대로다. Codex용 폴더나 그 상위 폴더가 링크인 경우 Claude Code용이 그대로이고 Codex용은 한 줄로 건너뛴다. 파일 시스템이 대소문자를 구분하지 않으면 대소문자만 다른 경로의 링크도 확인한다. 짝이 맞지 않는 세 경우마다 파일 목록이 실행 전과 같고 종료 코드가 1이다. 다시 실행하면 Codex용이 `unchanged`다. 이 저장소에서 실행하면(R8) 두 폴더 모두 `unchanged`다. |
| R33 | `scripts/lint.sh`는 환경 변수 `HARNESS_SUBAGENT`가 비어 있지 않으면 lint 명령을 돌리지 않고 아무것도 출력하지 않고 0으로 끝난다. | 자동 테스트: 명령이 `false`인 스크립트를 `HARNESS_SUBAGENT=1`로 실행하면 0이고 출력이 없다. 빈 값이거나 변수가 없으면 R17대로 2다. 세 경우 모두 `sh -u`에서 확인한다. |
| R34 | `scripts/lint.sh`는 lint 명령이 126이나 127로 끝나면 `lint 명령을 실행하지 못해 검사하지 못했습니다(종료 코드 <코드>). PATH에 명령이 있고 실행할 수 있는지 확인하세요.`와 명령의 출력을 stderr에 쓰고 1로 끝난다. | 자동 테스트: 명령이 `없는-명령-xyz`(127)와 실행 권한이 없는 파일(126)인 스크립트의 stderr와 종료 코드. Test에서 Codex와 Claude Code가 1에 막히지 않고 끝나는지 본다. |

### orchestration hook (`orchestration-fanout` 주기, Test 중 추가)
"orchestration hook"은 Claude Code의 UserPromptSubmit hook이다. 요청마다 아래 "생성되는 lint hook 파일"의 `.claude/settings.json`에 든 명령을 돌려, 그 출력을 Claude Code의 맥락에 넣는다.

| ID | 요구사항 | 확인 방법 |
|---|---|---|
| R35 | `harness init`은 실행마다 `.claude/settings.json`을 다룬다(R31로 orchestration을 건너뛰어도, R26이어도). 쓸 내용은 lint hook을 만드는 실행이면 orchestration hook과 Stop hook을 든 것, 아니면 orchestration hook만 든 것이다(아래 "생성되는 lint hook 파일"). 파일이 없으면 만든다(`created`). 하드 링크면 R7에 따라 내용을 읽지 않고 `skipped`(하드 링크)로 보고하며 orchestration hook을 더하라는 안내는 출력하지 않는다. 두 hook을 든 내용과 같거나, 이번에 쓸 내용과 같으면 `unchanged`다. orchestration hook만 든 내용과 같은데 이번에 두 hook을 쓰면 고친다(`updated`). 기존 파일의 `lstat`, 열기 또는 읽기가 `ENOENT` 이외의 오류로 실패하거나 내용이 그 밖의 경우라면 건드리지 않고 `skipped`(이미 있음)로 보고한 뒤 나머지 작업을 이어 간다. 이 접근 단계에서 오류가 났거나 hook 명령의 JSON 문자열이 들어 있지 않으면 출력 끝에 `.claude/settings.json이 이미 있어 orchestration hook을 넣지 않았습니다. 그 파일의 "hooks" 객체(없으면 만들어서)에 "UserPromptSubmit" 배열이 없으면 만들고, 그 배열에 다음 항목을 더하세요: { "hooks": [{ "type": "command", "command": "[ -n \"${HARNESS_SUBAGENT:-}\" ] \|\| echo '질문에 답하기, 파일 몇 개 읽기, 한 파일에서 20줄 이하를 고치는 작은 일이 아니면, 시작하기 전에 orchestration 스킬을 읽고 그 절차대로 하위 에이전트에게 나눠 맡기시오.'" }] }`를 쓴다. 출력 줄은 lint hook을 만드는 실행이면 지금 자리(git `pre-commit` 다음), 아니면 `AGENTS.md` 줄 다음이다. | 자동 테스트: 빈 폴더에서 lint 없이, `--lint-command`로 실행한 내용이 spec의 코드 블록과 같다. 다시 실행하면 `unchanged`다. lint 없이 만든 뒤 `--lint-command`로 다시 실행하면 `updated`이고 두 hook을 든 내용이 된다. 하드 링크된 설정은 권한이 `000`이어도 `skipped`(하드 링크)로 보고하며 기존 내용은 그대로다. 이 경우 안내를 출력하지 않는다. 두 hook을 든 파일에서 lint 없이 실행하면 `unchanged`다. 예전 lint용 내용, 사용자가 쓴 내용, hook 명령이 든 사용자의 내용에서 각각 내용과 수정 시각이 그대로이고, 안내가 앞의 둘에만 있다. `{}`인 경우에도 `"hooks"` 객체와 `"UserPromptSubmit"` 배열을 만드는 방법을 알린다. 읽기 권한이 없으면 `skipped`와 안내를 출력하고 성공한다(root에서는 건너뛴다). macOS ACL로 `lstat`과 갱신용 열기를 각각 막아도 같은 상태 줄과 안내를 출력하고 Codex hook을 만든다(root이거나 ACL을 적용할 수 없는 환경에서는 건너뛴다). |
| R36 | orchestration hook의 명령은 `HARNESS_SUBAGENT`가 비어 있지 않으면 아무것도 출력하지 않고 0으로 끝난다. 비어 있으면 아래 hook 줄 한 줄을 stdout에 쓰고 0으로 끝난다. hook 줄의 작은 일 기준은 orchestration의 `description`과 같은 글자다. | 자동 테스트: 생성된 파일의 명령을 `sh -uc`로 `HARNESS_SUBAGENT=1`, 빈 값, 없음으로 돌린 stdout과 종료 코드. 기준 문구가 orchestration의 `description`에 있다. 수동: R37. |
| R37 | intent의 성공 기준: hook을 둔 연습용 저장소에서 세션 3의 첫 시도처럼 스킬을 읽지 않았던 요청을 새 세션으로 다섯 번 보내면 다섯 번 모두 orchestration을 읽고 시작한다. | 수동: 세션마다 스킬을 읽었는지만 보고 끊는다. 기록을 `docs/archive/orchestration-fanout-plan-2026-11-29.md`의 증거에 남긴다. |

hook 줄(R36):
```
질문에 답하기, 파일 몇 개 읽기, 한 파일에서 20줄 이하를 고치는 작은 일이 아니면, 시작하기 전에 orchestration 스킬을 읽고 그 절차대로 하위 에이전트에게 나눠 맡기시오.
```

## 화면과 인터페이스

### 처음 한 번
```
cd <harness 저장소>
pnpm install
pnpm add --global link:"$PWD"
```

### 빈 프로젝트에서 실행
터미널에서 실행하면 lint 질문이 먼저 나온다. 여기서는 Enter(아니오)로 답했다.
```
$ cd ~/some-project
$ harness init
lint를 hook으로 강제할까요? 커밋할 때와 에이전트가 작업을 끝낼 때 lint를 돌리고, 실패하면 막습니다. [y/N]
harness init: /Users/me/some-project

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
orchestration hook: Claude Code는 이 폴더의 작업 공간 신뢰를 수락해야 돕니다.
$ echo $?
0
```

### 다시 실행 (원본 `SKILL.md`가 그사이 바뀐 경우)
```
$ harness init
lint를 hook으로 강제할까요? 커밋할 때와 에이전트가 작업을 끝낼 때 lint를 돌리고, 실패하면 막습니다. [y/N]
harness init: /Users/me/some-project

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
$ echo $?
0
```

### Claude Code용과 Codex용 ai-sdlc가 같은 폴더인 경우 (R32)
대상의 `.agents/skills/ai-sdlc/`가 `.claude/skills/ai-sdlc/`를 가리키는 링크다. 다른 파일은 아직 없다.
```
$ harness init < /dev/null
harness init: /Users/me/some-project

  created    .claude/skills/ai-sdlc/SKILL.md
  created    .claude/skills/ai-sdlc/templates.md
  skipped    .agents/skills/ai-sdlc/ (Claude Code용과 같은 폴더)
  created    .claude/skills/orchestration/SKILL.md
  created    docs/STATUS.md
  created    docs/specs/.gitkeep
  created    docs/archive/.gitkeep
  created    AGENTS.md
  created    .claude/settings.json

다음: AGENTS.md의 <TODO>에 실제 명령을 적고, Claude Code에서 /ai-sdlc, Codex에서 $ai-sdlc 를 실행하세요.
orchestration hook: Claude Code는 이 폴더의 작업 공간 신뢰를 수락해야 돕니다.
lint hook을 만들지 않았습니다. 묻지 않고 만들려면 harness init --lint 나 harness init --lint-command "<명령>" 을 실행하세요.
$ echo $?
0
```

### 갱신할 파일이 하드 링크인 경우 (R7)
갱신할 스킬 파일과 Stop hook을 더할 `.claude/settings.json`이 각각 하드 링크인 경우의 상태 줄이다. 나머지 작업을 이어 가며, 이 두 줄 때문에 종료 코드는 바뀌지 않는다.
```
  skipped    .claude/skills/ai-sdlc/SKILL.md (하드 링크)
  skipped    .claude/settings.json (하드 링크)
```

orchestration의 `SKILL.md`가 하드 링크라면 설치 표식을 읽지 않고 그 폴더 전체를 건너뛰며 다음 한 줄을 출력한다(R31).
```
  skipped    .claude/skills/orchestration/SKILL.md (하드 링크)
```

### hc가 없는 경우 (R28)
안내 줄은 다른 안내 줄보다 뒤에 온다.
```
$ harness init < /dev/null
harness init: /Users/me/some-project

  ...
  unchanged  .claude/skills/orchestration/SKILL.md
  ...
  skipped    AGENTS.md (이미 있음)
  unchanged  .claude/settings.json

lint hook을 만들지 않았습니다. 묻지 않고 만들려면 harness init --lint 나 harness init --lint-command "<명령>" 을 실행하세요.
hc(herdr-core)를 찾지 못했습니다. orchestration 스킬을 쓸 때 hc가 없으면 하위 에이전트를 Claude Code의 Agent 도구로 띄웁니다.
$ echo $?
0
```

### 같은 이름의 스킬이 이미 있는 경우 (R31)
대상에 사용자가 직접 만든 `.claude/skills/orchestration/`이 있다. `SKILL.md`에 harness 표식이 없으므로 건드리지 않는다.
```
$ harness init < /dev/null
harness init: /Users/me/some-project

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

다음: AGENTS.md의 <TODO>에 실제 명령을 적고, Claude Code에서 /ai-sdlc, Codex에서 $ai-sdlc 를 실행하세요.
orchestration hook: Claude Code는 이 폴더의 작업 공간 신뢰를 수락해야 돕니다.
lint hook을 만들지 않았습니다. 묻지 않고 만들려면 harness init --lint 나 harness init --lint-command "<명령>" 을 실행하세요.
$ echo $?
0
```

### 사용법과 오류
도움말은 아래 "도움말"에 있다.
```
$ harness foo
알 수 없는 명령: foo
사용법: harness init [--lint | --lint-command <명령>]
$ echo $?
1
```

### 생성되는 `AGENTS.md`
```
# AGENTS.md

## 작업 방식
새 기능과 변경은 ai-sdlc 스킬을 따른다.
산출물은 docs/ 에 둔다.

## 스킬
스킬을 만들거나 고칠 때는 Claude Code용 `.claude/skills/<이름>/`과 Codex용 `.agents/skills/<이름>/`에 같은 내용으로 둘 다 둔다. `ai-sdlc`와 `orchestration`은 `harness init`이 설치하고 덮어쓰므로 직접 맞추지 않는다. 두 환경의 `ai-sdlc`는 일부러 내용이 다르다.

## 명령
| 목적 | 명령 |
|---|---|
| 설치 | <TODO> |
| 테스트 | <TODO> |
| 빌드 | <TODO> |
| 배포 | <TODO> |
| 모델 평가 | <TODO 또는 없음> |
```

### lint hook: 터미널에서 묻는 경우
```
$ cd ~/some-project
$ harness init
lint를 hook으로 강제할까요? 커밋할 때와 에이전트가 작업을 끝낼 때 lint를 돌리고, 실패하면 막습니다. [y/N] y
lint 명령 [pnpm run lint]:
harness init: /Users/me/some-project

  created    .claude/skills/ai-sdlc/SKILL.md
  created    .claude/skills/ai-sdlc/templates.md
  created    .agents/skills/ai-sdlc/SKILL.md
  created    .agents/skills/ai-sdlc/templates.md
  created    .claude/skills/orchestration/SKILL.md
  created    docs/STATUS.md
  created    docs/specs/.gitkeep
  created    docs/archive/.gitkeep
  created    AGENTS.md
  created    scripts/lint.sh
  created    .git/hooks/pre-commit
  created    .claude/settings.json
  created    .codex/hooks.json

다음: AGENTS.md의 <TODO>에 실제 명령을 적고, Claude Code에서 /ai-sdlc, Codex에서 $ai-sdlc 를 실행하세요.
lint hook: Claude Code는 이 폴더의 작업 공간 신뢰를 수락해야, Codex는 이 프로젝트를 신뢰하고 /hooks에서 hook을 신뢰해야 돕니다.
```

`n`이나 빈 답이면 질문 두 번째 줄이 없고, 출력에 `scripts/lint.sh`, `.git/hooks/pre-commit`, `.codex/hooks.json` 줄이 없다. `.claude/settings.json`은 orchestration hook만 든 내용으로 `AGENTS.md` 줄 다음에 생기고, 안내는 `orchestration hook: Claude Code는 이 폴더의 작업 공간 신뢰를 수락해야 돕니다.`이다(R35, R23).

기본값이 없을 때(`package.json`에 `scripts.lint`가 없음) lint 명령에 빈 답을 한 경우:
```
$ harness init
lint를 hook으로 강제할까요? 커밋할 때와 에이전트가 작업을 끝낼 때 lint를 돌리고, 실패하면 막습니다. [y/N] y
lint 명령:
harness init: /Users/me/some-project

  ...
  skipped    AGENTS.md (이미 있음)
  unchanged  .claude/settings.json

lint 명령을 입력하지 않아 lint hook을 만들지 않았습니다.
```

### lint hook: 터미널이 아닌 경우
```
$ harness init < /dev/null
harness init: /Users/me/some-project

  unchanged  .claude/skills/ai-sdlc/SKILL.md
  ...
  skipped    AGENTS.md (이미 있음)
  unchanged  .claude/settings.json

lint hook을 만들지 않았습니다. 묻지 않고 만들려면 harness init --lint 나 harness init --lint-command "<명령>" 을 실행하세요.
```

```
$ harness init --lint < /dev/null
harness init: 대상의 package.json에서 lint 스크립트를 찾지 못했습니다. harness init --lint-command "<명령>" 으로 명령을 주세요.
$ echo $?
1
```

### lint hook: 다시 실행, 이미 파일이 있는 경우
```
$ harness init
harness init: /Users/me/some-project

  ...
  skipped    scripts/lint.sh (이미 있음)
  created    .git/hooks/pre-commit
  unchanged  .claude/settings.json
  skipped    .codex/hooks.json (이미 있음)

lint hook: Claude Code는 이 폴더의 작업 공간 신뢰를 수락해야, Codex는 이 프로젝트를 신뢰하고 /hooks에서 hook을 신뢰해야 돕니다.
```

`.claude/settings.json`이 harness가 만든 것이 아니거나 읽지 못한 경우(R35). 기존 파일의 `lstat`이나 열기가 실패한 경우에도 같은 상태 줄과 안내를 출력한다. 안내는 다른 안내 줄 사이에서 git `pre-commit` 안내 다음에 온다:
```
  skipped    .claude/settings.json (이미 있음)
...
.claude/settings.json이 이미 있어 orchestration hook을 넣지 않았습니다. 그 파일의 "hooks" 객체(없으면 만들어서)에 "UserPromptSubmit" 배열이 없으면 만들고, 그 배열에 다음 항목을 더하세요: { "hooks": [{ "type": "command", "command": "[ -n \"${HARNESS_SUBAGENT:-}\" ] || echo '질문에 답하기, 파일 몇 개 읽기, 한 파일에서 20줄 이하를 고치는 작은 일이 아니면, 시작하기 전에 orchestration 스킬을 읽고 그 절차대로 하위 에이전트에게 나눠 맡기시오.'" }] }
```

git hook의 그 밖의 줄:
```
  unchanged  .git/hooks/pre-commit
  skipped    .git/hooks/pre-commit (이미 있음)
  skipped    git pre-commit (core.hooksPath가 설정돼 있음)
  skipped    git pre-commit (git 저장소가 아님)
```
`unchanged`는 harness가 만든 것과 내용이 같은 경우다. 위의 둘째, 셋째 줄이면 출력 끝에 다음 안내가 붙는다.
```
git pre-commit을 만들지 않았습니다. 기존 hook에 sh scripts/lint.sh 를 더하면 커밋할 때도 lint를 돕니다.
```

`scripts/lint.sh`가 있는데 `--lint-command`를 준 경우:
```
$ harness init --lint-command "make lint"
...
  skipped    scripts/lint.sh (이미 있음)
...
scripts/lint.sh가 이미 있어 --lint-command의 명령을 쓰지 않았습니다. 명령을 바꾸려면 scripts/lint.sh를 고치세요.
```

`--lint-command`의 값이 없거나, 비었거나, 줄바꿈이 있는 경우:
```
$ harness init --lint-command ""
--lint-command에 한 줄짜리 명령을 주세요.
사용법: harness init [--lint | --lint-command <명령>]
$ echo $?
1
```

worktree에서는 hook 경로가 대상 밖이라 절대 경로로 보인다:
```
  created    /Users/me/some-project/.git/hooks/pre-commit
```

대상이 git 저장소의 하위 폴더인 경우(R26):
```
$ cd ~/monorepo/packages/web
$ harness init --lint
harness init: /Users/me/monorepo/packages/web

  ...
  created    AGENTS.md
  created    .claude/settings.json

다음: AGENTS.md의 <TODO>에 실제 명령을 적고, Claude Code에서 /ai-sdlc, Codex에서 $ai-sdlc 를 실행하세요.
orchestration hook: Claude Code는 이 폴더의 작업 공간 신뢰를 수락해야 돕니다.
lint hook을 만들지 않았습니다. 대상이 git 저장소의 최상위 폴더가 아닙니다(/Users/me/monorepo).
```

### 도움말
```
$ harness --help
사용법: harness init [--lint | --lint-command <명령>]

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
```

### 생성되는 lint hook 파일
`<lint 명령>`은 R14, R15에서 정한 명령이 그대로 들어간다.

`scripts/lint.sh` (실행 권한 있음)
```sh
#!/bin/sh
[ -n "${HARNESS_SUBAGENT:-}" ] && exit 0
cd "$(dirname "$0")/.." || exit 2
harness_lint() {
  <lint 명령>
}
output=$(harness_lint 2>&1)
code=$?
[ "$code" -eq 0 ] && exit 0
if [ "$code" -eq 126 ] || [ "$code" -eq 127 ]; then
  printf 'lint 명령을 실행하지 못해 검사하지 못했습니다(종료 코드 %s). PATH에 명령이 있고 실행할 수 있는지 확인하세요.\n%s\n' "$code" "$output" >&2
  exit 1
fi
printf 'lint가 실패했습니다. 아래 오류를 고치세요.\n%s\n' "$output" >&2
exit 2
```

git `pre-commit` (실행 권한 있음)
```sh
#!/bin/sh
script="$(git rev-parse --show-toplevel)/scripts/lint.sh"
[ -f "$script" ] || exit 0
exec sh "$script"
```

`.claude/settings.json` (lint hook을 만들지 않는 실행)
```json
{
  "hooks": {
    "UserPromptSubmit": [
      {
        "hooks": [
          { "type": "command", "command": "[ -n \"${HARNESS_SUBAGENT:-}\" ] || echo '질문에 답하기, 파일 몇 개 읽기, 한 파일에서 20줄 이하를 고치는 작은 일이 아니면, 시작하기 전에 orchestration 스킬을 읽고 그 절차대로 하위 에이전트에게 나눠 맡기시오.'" }
        ]
      }
    ]
  }
}
```

`.claude/settings.json` (lint hook을 만드는 실행)
```json
{
  "hooks": {
    "UserPromptSubmit": [
      {
        "hooks": [
          { "type": "command", "command": "[ -n \"${HARNESS_SUBAGENT:-}\" ] || echo '질문에 답하기, 파일 몇 개 읽기, 한 파일에서 20줄 이하를 고치는 작은 일이 아니면, 시작하기 전에 orchestration 스킬을 읽고 그 절차대로 하위 에이전트에게 나눠 맡기시오.'" }
        ]
      }
    ],
    "Stop": [
      {
        "hooks": [
          { "type": "command", "command": "sh \"$CLAUDE_PROJECT_DIR/scripts/lint.sh\"" }
        ]
      }
    ]
  }
}
```

`.codex/hooks.json`
```json
{
  "hooks": {
    "Stop": [
      {
        "hooks": [
          { "type": "command", "command": "sh \"$(git rev-parse --show-toplevel 2>/dev/null || pwd)/scripts/lint.sh\"" }
        ]
      }
    ]
  }
}
```

### 생성되는 `docs/STATUS.md`
`templates.md`의 `docs/STATUS.md` 양식 그대로다. 실행할 때 그 코드 블록을 읽어 쓴다.

## 범위 밖
- npm 레지스트리 게시, GitHub에서 바로 실행하는 방식.
- 전역(`~/.claude/skills/`) 설치.
- `CLAUDE.md` 생성.
- `docs/<branch_name>/intent.md` 같은 주기별 산출물 생성.
- 여러 스킬 중 골라 설치하는 기능.
- 대상 경로를 인자로 받는 기능, `--dry-run`, `--force` 같은 옵션. `--lint`와 `--lint-command`만 예외다(`lint-hook-option` 주기).
- 이미 있는 `.claude/settings.json`, `.codex/hooks.json`, `.codex/config.toml`, git `pre-commit`에 lint hook이나 orchestration hook을 합치는 일. 사용자가 직접 한다. R35의 orchestration hook만 든 파일을 고치는 것만 예외다.
- Codex에 orchestration hook을 두는 일. orchestration을 Codex용으로 설치하지 않는다.
- `~/.codex/config.toml`의 프로젝트 신뢰나 hook 신뢰를 대신 설정하는 일.
- 스테이지된 파일만 검사하는 lint, 파일을 고칠 때마다 도는 hook, 생성되는 `AGENTS.md`에 lint 명령 줄을 더하는 일.
- `ai-sdlc` 스킬 절차 안에서 lint hook을 묻는 기능.
- 대상의 스킬 폴더에서 원본에 없는 파일을 지우는 일.
- 대상의 `.agents/skills/`(Codex)에 orchestration 스킬을 설치하는 일(`orchestration-skill` 주기).
- 이미 있는 `scripts/lint.sh`를 새 양식(R33, R34)으로 바꾸는 일. 사용자가 지우고 다시 만든다(`orchestration-fanout` 주기).
- hc나 Codex, Claude Code를 설치하거나 설정하는 일. `~/.config/herdr-core/`의 hc 템플릿을 만드는 일도 하지 않는다.

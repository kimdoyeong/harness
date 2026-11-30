# harness

AI 코딩 에이전트와 일할 때 쓰는 스킬 모음이다. 지금은 `ai-sdlc`와 `orchestration` 두 스킬이 들어 있다.

## ai-sdlc

기능 하나를 Plan, Design, Build, Test, Deploy, Maintain 여섯 단계로 나눠 진행하게 하는 스킬이다. [Claude Code](https://claude.com/claude-code)와 Codex에서 쓴다. 각 단계는 산출물 하나를 커밋하면서 끝나고, 다음 단계는 그 산출물을 읽으면서 시작한다. 판단이 필요한 결정은 모두 사용자가 내린다.

| 단계 | 남기는 것 | 사용자가 결정하는 것 |
|---|---|---|
| Plan | `docs/<branch_name>/intent.md` | 의도가 맞는지 |
| Design | `docs/specs/<spec_name>.md`, 목업 | 요구사항과 디자인 |
| Build | `docs/<branch_name>/plan.md`, 코드와 테스트 | 계획과 우려 사항 |
| Test | 테스트 출력 | 없음. 결과를 보고받는다 |
| Deploy | 머지, 릴리스 | 운영에 닿는 모든 실행 |
| Maintain | `docs/STATUS.md`, 다음 `intent.md` | 지금 고칠지, 미룰지, 닫을지 |

버그 수정이나 문구 수정처럼 의도와 요구사항이 바뀌지 않는 변경은 Plan과 Design을 건너뛰는 "작은 변경" 절차를 따른다. 질문에 답하기, 파일 몇 개 읽기, 한 파일에서 20줄 이하를 고치고 확인 명령 하나로 결과를 확인할 수 있는 일은 "작은 일"이라 이 스킬을 적용하지 않고 바로 한다.

Claude Code용에는 Build, Test, Deploy에서 일을 orchestration 스킬로 나눠 맡기라는 줄이 더 있다. Codex용에는 없다.

스킬은 절차만 정한다. 테스트, 빌드, 배포에 쓰는 실제 명령은 스킬을 쓰는 프로젝트의 `AGENTS.md`나 `CLAUDE.md`, README에 적어 둔다.

### 파일

- [`.claude/skills/ai-sdlc/SKILL.md`](.claude/skills/ai-sdlc/SKILL.md): 단계별 절차와 공통 규칙
- [`.claude/skills/ai-sdlc/templates.md`](.claude/skills/ai-sdlc/templates.md): `intent.md`, `spec.md`, `plan.md`, `STATUS.md` 양식
- `.agents/skills/ai-sdlc/`: Codex가 읽는 사본. 위 두 파일에서 Claude Code 블록(줄 전체가 `<!-- claude-code -->`인 줄부터 `<!-- /claude-code -->`인 줄까지)을 뺀 내용과 같아야 하며 `pnpm test`가 확인한다. 원본을 고친 뒤 이 저장소에서 `harness init`을 실행하면 사본이 맞춰진다.

### 사용

Claude Code에서는 `/ai-sdlc`, Codex에서는 `$ai-sdlc`를 입력하거나, 새 기능을 시작하거나 배포하려고 할 때 에이전트가 스스로 읽는다. 처음에는 Plan 단계부터 시작해 브랜치를 만들고 사용자를 인터뷰한다.

## orchestration

작업을 하위 에이전트에게 나눠 맡기는 절차를 정한 스킬이다. Claude Code에서만 쓴다. 하위 에이전트는 hc(herdr-core)의 터미널에 띄우므로, 사용자가 `hc attach <이름>`으로 들어가 지켜보거나 직접 답할 수 있다.

- 위임이 기본이다. 질문에 답하기, 파일 몇 개 읽기, 한 파일에서 20줄 이하를 고치고 확인 명령 하나로 결과를 확인할 수 있는 작은 일만 Claude Code가 직접 하고, 그 밖의 일은 묻지 않고 나눠 맡긴다. 띄우는 수의 상한은 없고, 띄운 뒤에 무엇을 몇 개 띄웠는지 알린다.
- 하위 에이전트는 Codex를 먼저 쓰고(`codex --no-daemon`), Codex가 없거나 실패하면 Claude Code를 띄운다. 둘 다 사용자 설정을 그대로 쓰고 권한을 넓히는 옵션을 주지 않는다. 부모의 `PATH`와 `HARNESS_SUBAGENT=1`을 넘겨 띄운다.
- 파일을 고치는 일은 하위 에이전트마다 겹치지 않는 범위(파일과 폴더)를 긋고 같은 폴더에서 동시에 맡긴다. 범위를 그을 수 없는 일은 차례로 맡긴다. 하위 에이전트는 커밋하거나 브랜치를 바꾸지 않는다.
- 결과와 발견마다 새 검증 에이전트가 반대 입장에서 확인하고, 첫 줄에 `판정: 확인`, `판정: 그럴듯함`, `판정: 기각` 가운데 하나를 쓴다. 검토와 조사는 관점마다(기본은 버그와 논리 오류, 보안, spec 일치) 따로 띄운다. 답이 여럿일 수 있는 일은 안을 둘 이상 만들게 하고 심사 에이전트가 하나를 고른다.
- 검증자는 주장 밖에서 찾은 문제를 `새 발견:`에 적고 중요나 사소를 붙인다. 변경 검증에서는 이번 변경이 만든 중요한 새 발견도 기각의 근거가 된다. 판정의 근거가 되지 않은 새 발견은 마지막에 모아 보고한다.
- `scripts/lint.sh`에 첫 검사 줄 `[ -n "${HARNESS_SUBAGENT:-}" ] && exit 0`이 있으면 새 양식이다. 새 양식에서는 하위 에이전트가 검사를 건너뛰고, 모두 끝난 뒤 부모가 한 번 검사해 오류를 그 범위의 하위 에이전트에게 돌려보낸다. 이 줄이 없는 양식에서는 파일을 고치는 작업을 하나씩 맡기고, 다시 만드는 방법을 알린다.
- 하위 에이전트는 끝나거나 막히면 `hc send`로 보고한다. 부모는 `hc wait`로 기다리고, 바뀐 파일과 테스트를 직접 확인한 뒤 사용자에게 보고한다. 더 시킬 일이 없는 터미널은 바로 정리한다.
- 작성자의 범위 하나나 적용한 안 하나를 결과 하나로 센다. 결과 하나는 처음과 고친 뒤 한 번으로 최대 두 번 검증한다. 다시 검증할 때는 앞 기각의 근거가 해결됐는지와 그 뒤에 바뀐 부분만 본다. 두 번째도 기각이면 사용자에게 묻는다. 사용자가 고침을 고르면 한 번만 더 검증하고 그 판정을 보고한다.
- hc가 없거나 Claude Code가 hc 터미널 밖에서 돌면 Claude Code의 Agent 도구로 같은 방식을 따른다. 이때는 Codex를 쓸 수 없다.
- 스킬을 읽을지는 Claude Code가 `description`을 보고 정하므로, 읽지 않고 직접 하는 때가 있다. 그래서 `harness init`이 `.claude/settings.json`에 UserPromptSubmit hook을 만든다. 대상에 harness가 만들지 않은 `.claude/settings.json`이 이미 있으면 넣지 않고, 더할 JSON 조각을 알린다. 이 hook은 요청마다 "작은 일이 아니면 시작하기 전에 orchestration 스킬을 읽고 그 절차대로 하위 에이전트에게 나눠 맡기시오"라는 줄을 맥락에 넣는다. `HARNESS_SUBAGENT`가 비어 있지 않은 하위 에이전트에는 넣지 않는다. Claude Code가 이 폴더의 작업 공간 신뢰를 수락해야 돈다.

### 필요한 것

- hc(herdr-core). Claude Code를 hc 터미널 안에서 열어야 hc로 맡긴다.
- Codex CLI. 없으면 Claude Code를 띄운다.

### 알아 둘 것

- Codex의 샌드박스는 보고에 쓰는 `hc send`를 막는다. Codex가 권한 상승을 요청하는데, Codex 설정에 자동으로 승인하는 설정(`approvals_reviewer = "auto_review"` 등)이 없으면 사람이 승인할 때까지 멈춘다. Claude Code 하위 에이전트도 권한 설정에 따라 `hc send`마다 승인을 묻는다. 멈추면 부모가 무엇을 묻는지 알려 준다.
- 하위 에이전트가 부모와 같은 폴더에서 신뢰 창을 띄우면 부모가 수락한다. 수락한 폴더는 Codex(`~/.codex/config.toml`)와 Claude Code(`~/.claude.json`)에 신뢰한 프로젝트로 남는다.
- 하위 에이전트의 실행 파일은 부모의 `PATH`에서 찾는다. 같은 이름이 여러 곳에 있으면 `PATH` 앞쪽의 실행 파일이 뜬다.
- 스킬에 없는 hc 사용법은 `hc --skill`이 출력하는 설명서를 따른다.

### 파일

- [`.claude/skills/orchestration/SKILL.md`](.claude/skills/orchestration/SKILL.md): 위임 절차
- `.agents/skills/orchestration/`: 이 저장소의 Codex가 읽는 사본. 내용이 같아야 하며 `pnpm test`가 확인한다. `harness init`은 이 사본을 대상 프로젝트에 설치하지 않는다.

## harness CLI

프로젝트에 `ai-sdlc`와 `orchestration`을 쓸 준비를 한 줄로 끝내는 명령이다. npm에 게시하지 않으며, 이 저장소를 clone한 컴퓨터에서 링크해 쓴다.

### 설치 (처음 한 번)

Node 22.18 이상(23.0~23.5 제외)과 pnpm이 필요하다. CLI는 TypeScript를 빌드 없이 실행한다.

```sh
git clone https://github.com/kimdoyeong/harness.git
cd harness
pnpm install
pnpm add --global link:"$PWD"
```

`ERR_PNPM_GLOBAL_BIN_DIR_NOT_IN_PATH` 오류가 나면 `pnpm setup`을 실행하고 터미널을 새로 연 뒤 마지막 줄을 다시 실행한다.

링크로 설치되므로 저장소의 스킬이나 CLI 코드를 고치면 다시 설치하지 않아도 바로 반영된다. 지울 때는 `pnpm remove --global harness`.

### 사용

대상 프로젝트 폴더에서 실행한다.

```sh
cd ~/some-project
harness init
```

터미널에서 실행하면 먼저 lint를 hook으로 강제할지 묻는다. 아래는 Enter(아니오)로 답한 경우다. lint hook은 아래 "lint hook" 절에 있다.

```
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
```

`ai-sdlc`는 Claude Code용과 Codex용 두 곳에, `orchestration`은 Claude Code용에만 설치한다. `.claude/settings.json`에는 orchestration hook(위 "orchestration" 절)을 넣는다. lint hook을 켜면 같은 파일에 lint의 Stop hook도 넣는다. Codex용 `ai-sdlc`에는 Claude Code 블록을 뺀 내용을 쓴다. 블록 표시의 짝이 맞지 않으면 아무것도 쓰지 않고 1로 끝난다. hc가 `PATH`에 없으면 마지막 줄에 `hc(herdr-core)를 찾지 못했습니다. orchestration 스킬을 쓸 때 hc가 없으면 하위 에이전트를 Claude Code의 Agent 도구로 띄웁니다.`가 나온다. 이때도 스킬은 설치되고 종료 코드는 0이다.

다시 실행하면 아래 표에 따라 스킬과 설정을 갱신한다. `--lint`나 `--lint-command`를 주면 빠진 lint hook 파일도 만든다.

| 대상 | 다시 실행했을 때 |
|---|---|
| 대상 스킬 파일이나 `.claude/settings.json`이 하드 링크인 경우(링크 수가 2 이상) | 내용을 읽기 전에 `skipped`(하드 링크)로 표시하고 기존 파일을 그대로 둔다. orchestration의 `SKILL.md`가 하드 링크면 설치 표식을 확인할 수 없어 그 폴더의 갱신도 건너뛴다. 해당 파일을 갱신하려면 하드 링크를 끊은 뒤 다시 실행한다. |
| `.claude/skills/ai-sdlc/`, `.agents/skills/ai-sdlc/`, `.claude/skills/orchestration/`의 파일 중 저장소에 있는 것 | 저장소 내용으로 덮어쓴다. Codex용 `ai-sdlc`는 Claude Code 블록을 뺀 내용으로 덮어쓴다. 대상에서 고친 내용은 묻지 않고 사라지며 `updated`로 표시된다. |
| 심볼릭 링크를 통해 Claude Code용과 같은 폴더를 가리키는 Codex용 `ai-sdlc` | Codex용을 건너뛴다(`skipped`). 처음 실행할 때도 같다. |
| 스킬 폴더에 직접 더한 파일, 다른 스킬 폴더 | 건드리지 않는다. |
| harness가 설치하지 않은 `.claude/skills/orchestration/`(심볼릭 링크이거나, `SKILL.md`의 frontmatter에 `installed-by: harness` 줄이 없는 것) | 건드리지 않는다(`skipped`). 처음 실행할 때도 같다. 설치된 스킬에서 이 줄을 지우면 harness가 더는 덮어쓰지 않고, 폴더를 지우고 다시 실행하면 새로 설치한다. |
| `docs/STATUS.md`, `AGENTS.md` | 이미 있으면 건드리지 않는다(`skipped`). |
| `docs/specs/`, `docs/archive/` | 폴더가 이미 있으면 아무것도 만들지 않는다(`skipped`). |
| `.claude/settings.json` | harness가 만든 내용이면 그대로 둔다(`unchanged`). orchestration hook만 든 것은 lint hook을 켜는 실행에서 lint의 Stop hook을 더한다(`updated`). 파일을 읽지 못하거나 그 밖의 내용(예전에 harness가 lint용으로 만든 것 포함)이면 건너뛴다(`skipped`). 읽지 못했거나 orchestration hook이 없으면 `UserPromptSubmit` 배열에 더할 항목을 마지막에 알린다. |
| `scripts/lint.sh`, `.codex/hooks.json`, git `pre-commit` | 이미 있으면 건드리지 않는다(`skipped`). git `pre-commit`은 harness가 만든 것과 같으면 `unchanged`다. `scripts/lint.sh`가 있으면 묻지 않고 빠진 hook만 만든다. |

현재 폴더 밖에는 쓰지 않는다. 예외는 git `pre-commit` 하나다. git worktree에서는 hook 폴더가 원래 저장소에 있어서 그 경로에 쓰고, 출력에 절대 경로로 보인다. 파일을 쓰지 못하면 그때까지 한 일을 출력하고 종료 코드 1로 끝난다.

### lint hook

강제하기로 하면 커밋할 때와 에이전트(Claude Code, Codex)가 작업을 끝낼 때 lint를 돌리고, 실패하면 막는다. 커밋은 실패하고, 에이전트는 lint 오류를 받아 고칠 때까지 끝내지 못한다.

```
$ harness init
lint를 hook으로 강제할까요? 커밋할 때와 에이전트가 작업을 끝낼 때 lint를 돌리고, 실패하면 막습니다. [y/N] y
lint 명령 [pnpm run lint]:
...
  created    scripts/lint.sh
  created    .git/hooks/pre-commit
  created    .claude/settings.json
  created    .codex/hooks.json
```

- lint 명령의 기본값은 `package.json`의 `scripts.lint`가 있을 때 `<패키지 매니저> run lint`다. 패키지 매니저는 `packageManager` 필드, 잠금 파일, `npm` 순으로 정한다. Enter를 누르면 기본값을 쓰고, 다른 명령을 입력해도 된다.
- 터미널이 아닌 곳(파이프, CI, 에이전트)에서는 묻지 않는다. 그때는 옵션을 준다.
  - `harness init --lint`: 기본값으로 만든다. `scripts/lint.sh`가 없는데 기본값도 없으면 아무것도 쓰지 않고 1로 끝난다. `scripts/lint.sh`가 이미 있으면 그대로 두고 빠진 hook만 만든다.
  - `harness init --lint-command "make lint"`: 이 명령으로 만든다.
- 명령은 `scripts/lint.sh` 한 곳에만 들어간다. 바꾸려면 이 파일만 고친다. `scripts/lint.sh`가 이미 있으면 `--lint-command`를 줘도 그 명령을 쓰지 않고 그렇다고 알린다. 이 파일과 `.claude/settings.json`, `.codex/hooks.json`은 커밋한다.
- git `pre-commit`은 `.git/hooks/`에 있어 커밋되지 않는다. clone한 곳에서는 `harness init`을 다시 실행하면 빠진 hook만 다시 만든다.
- git `pre-commit`은 같은 저장소의 모든 브랜치와 worktree가 함께 쓴다. `scripts/lint.sh`가 없는 브랜치에서는 아무것도 하지 않고 커밋을 통과시킨다.
- 이미 다른 `pre-commit`이 있거나 `core.hooksPath`(husky 등)를 쓰면 git hook을 만들지 않는다. 그때는 기존 hook에 `sh scripts/lint.sh`를 더하라는 안내가 나온다.
- 대상이 git 저장소의 하위 폴더(모노레포의 패키지 등)면 lint hook을 만들지 않는다. hook이 저장소 최상위의 `scripts/lint.sh`를 찾기 때문이다.
- hook을 만든 뒤 직접 해야 하는 일:
  - Claude Code: 그 폴더의 작업 공간 신뢰 창을 수락한다.
  - Codex: 그 프로젝트를 신뢰하고, `/hooks`에서 hook을 검토해 신뢰한다. hook 정의가 바뀌면 다시 신뢰해야 한다.
- lint가 끝내 통과하지 않으면 에이전트는 계속 고치려 한다. 멈추려면 Esc를 누른다.
- lint 명령을 찾지 못하거나 실행하지 못하면(종료 코드 127, 126) 막지 않는다. `PATH`에 명령이 있고 실행할 수 있는지 확인하라는 안내를 쓰고 1로 끝난다. 에이전트가 `PATH`가 다른 환경에서 돌 때 hook이 끝없이 막는 일을 피하려는 것이다. 커밋은 1에도 실패한다.
- 환경 변수 `HARNESS_SUBAGENT`가 비어 있지 않으면 검사하지 않고 통과한다. orchestration 스킬이 하위 에이전트를 이 값으로 띄우고, 하위 에이전트가 모두 끝난 뒤 부모가 한 번 검사한다. 같은 폴더에서 동시에 고치는 하위 에이전트가 서로의 파일 때문에 막히지 않게 하려는 것이다.
- `HARNESS_SUBAGENT`가 비어 있지 않으면 git `pre-commit`도 lint를 건너뛴다. 하위 에이전트는 커밋하지 않고 부모가 끝에 lint를 실행한다.
- 첫 검사 줄 `[ -n "${HARNESS_SUBAGENT:-}" ] && exit 0`이 있으면 새 양식이다. 이 줄이 없는 `scripts/lint.sh`를 새 양식으로 바꾸려면 파일을 지우고 `harness init --lint-command "<명령>"`으로 다시 만든다. `harness init`은 이미 있는 `scripts/lint.sh`를 고치지 않는다.

### 개발

```sh
pnpm test        # 타입 검사, 린트, 테스트. src/ 줄 커버리지가 90% 아래면 실패한다
pnpm typecheck   # 타입 검사만
pnpm lint        # 린트만
```

코드에 주석을 쓰지 않는다. ESLint의 `local/no-comments` 규칙(`eslint.config.js`)이 `bin/harness.ts`의 셔뱅을 뺀 모든 주석을 오류로 잡는다.

요구사항은 [`docs/specs/cli.md`](docs/specs/cli.md)에 있다.

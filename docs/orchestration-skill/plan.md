# Plan: orchestration 스킬
Author: Doyeong Kim. Status: approved (2026-11-29). Spec: `docs/specs/cli.md`, `docs/specs/skills.md` (approved 2026-11-29). Intent: `docs/orchestration-skill/intent.md`.

아래에서 "cli R27"은 `docs/specs/cli.md`의 R27, "skills R5"는 `docs/specs/skills.md`의 R5다.

## 확인이 필요한 우려 사항
1. **실제 세션 확인(skills R11)의 방법과 비용.** 세 세션 모두 부모 Claude Code를 이 세션이 hc로 띄우고, 연습용 저장소에서 "서로 독립인 두 작업을 하위 에이전트에게 나눠 맡겨라"를 시킨다. 띄우는 에이전트는 모두 9개다.
   - (1) 부모 Claude Code 1개, Codex 하위 에이전트 2개.
   - (2) 부모 1개, Claude Code 하위 에이전트 2개. `codex`가 없는 `PATH`를 쓴다(`hc`와 `claude`만 링크한 폴더와 시스템 폴더).
   - (3) 부모 1개, Agent 도구 하위 에이전트 2개. `$HC_TERMINAL_ID`를 지운 채 띄운다(`env -u HC_TERMINAL_ID -u HC_TERMINAL_SOCKET claude`).
   - 제안: 연습용 저장소는 세션 임시 폴더에 새로 만든다(`orch-practice`). 처음 여는 폴더라서 Codex 하위 에이전트의 신뢰 창이 뜨고, 부모가 같은 폴더의 신뢰 창을 수락하는지(skills R7)를 볼 수 있다. 부모 자신의 신뢰 창은 이 세션이 수락한다. 그 결과 `~/.codex/config.toml`과 `~/.claude.json`에 이 폴더가 신뢰한 프로젝트로 남는다. 지우는 일은 사용자가 정한다(`hc-smoke` 항목과 함께).
   - 제안: 부모는 `--permission-mode auto`로 띄운다. 부모가 hc 명령마다 승인을 물으면 확인이 진행되지 않기 때문이다. 부모의 권한 모드는 스킬이 정하지 않는다. 하위 에이전트는 스킬대로 사용자 설정을 쓴다.
   - 안: 이미 신뢰한 `hc-smoke`를 다시 쓴다. 설정에 새 항목이 생기지 않는 대신 신뢰 창 흐름을 확인하지 못한다.
   - Test 단계의 "구현한 맥락을 모르는 하위 에이전트" 점검도 이 스킬로 한다. hc로 Codex 1개를 띄워 읽기 전용으로 점검하게 한다. 그래서 위 9개에 1개가 더해진다.
2026-11-29 사용자 결정: 제안대로 한다. 새 연습용 저장소 `orch-practice`를 쓰고, 부모는 `--permission-mode auto`로 띄우며, 띄우는 에이전트는 모두 10개다.

## 구현 단계
단계마다 한 커밋이고, 테스트는 같은 커밋에 넣는다. 2와 3은 같은 파일(`src/cli.ts`, `test/cli.test.ts`)을 고치므로 차례로 한다. 병렬 작업은 하지 않는다.

### 1. orchestration 스킬 파일 (skills R1~R10, cli R29)
- `.claude/skills/orchestration/SKILL.md`를 새로 쓴다. 한국어이고, `docs/specs/skills.md`의 요구사항과 결정을 절차로 옮긴다. 순서는 이렇다.
  1. frontmatter: `name: orchestration`, `description`은 "작업을 하위 에이전트에게 나눠 맡길 때 먼저 읽으시오. hc(herdr-core)로 Codex를 먼저, 없으면 Claude Code를 띄우고, 기다리고, 보고를 확인하고, 정리하는 절차를 정한다."와 같은 문장이다(R1).
  2. 언제 나눠 맡기는가, 띄운 뒤 알리기(R3).
  3. 위임 방법 고르기: `[ -n "$HC_TERMINAL_ID" ] && hc ls >/dev/null 2>&1`이면 hc로 맡긴다. 아니면 Agent 도구로 맡기고 한 줄로 알린다(R2).
  4. 작업 나누기와 작업 글 양식(R4, R9의 보고 줄 포함).
  5. 에이전트 고르기와 Codex 대체(R5).
  6. 띄우기, 준비 기다리기, 작업 보내기(R6).
  7. `blocked` 다루기(R7).
  8. 기다리기(R8).
  9. 보고 받기와 확인(R9).
  10. 정리, 그리고 `hc --skill` 안내(R10).
  - 명령 예시는 spec의 "화면과 인터페이스"와 같게 한다. hc 설명서에서 이 스킬에 쓰는 것만 옮긴다.
- `.agents/skills/orchestration/SKILL.md`: 위 파일의 사본이다(cli R29).
- `AGENTS.md`(이 저장소): "스킬" 절의 원본 설명에 다음을 더한다. `.claude/skills/orchestration/`도 `harness init`이 복사하는 원본이고, 대상에는 Claude Code용에만 설치한다. 사본 `.agents/skills/orchestration/`도 내용이 다르면 `pnpm test`가 실패한다.
- 테스트: 새 파일 `test/skills.test.ts`.
  - skills R1: `.claude/skills/orchestration/SKILL.md`의 frontmatter에서 `name`이 `orchestration`이고 `description`이 비어 있지 않다.
  - cli R29: 이 저장소의 두 orchestration 폴더의 `hashes()`가 같다.

### 2. `harness init`이 orchestration을 설치한다 (cli R27, R30)
- `src/init.ts`
  - `ORCHESTRATION_DEST = '.claude/skills/orchestration'`을 더한다.
  - `InitOptions`에 `orchestrationSourceDir?: string`을 더한다.
  - `init()`은 `SKILL_DESTS` 반복이 끝난 뒤, `docs/STATUS.md`보다 앞에 `syncSkill`로 orchestration을 쓴다. `readSkill`과 `syncSkill`을 그대로 쓰므로 `.DS_Store` 제외, 덮어쓰기, 심볼릭 링크 검사가 ai-sdlc와 같다.
- `src/cli.ts`
  - `RunOptions`에 `orchestrationSourceDir: string`(필수)을 더해 `init()`에 넘긴다.
  - `HELP`를 spec의 "도움말"로 바꾼다.
- `bin/harness.ts`: `path.resolve(here, '../.claude/skills/orchestration')`를 넘긴다.
- 테스트
  - `test/helpers.ts`: `fakeOrchestration(t)`를 더한다. `SKILL.md` 한 파일짜리 임시 폴더다. `realOrchestrationDir`도 더한다.
  - `test/init.test.ts`
    - 빈 폴더에서 orchestration 원본과 대상의 해시가 같고 `.agents/skills/orchestration`이 없다.
    - 대상에서 고친 파일은 다시 실행하면 `updated`로 원본 내용이 된다.
    - `.DS_Store`는 복사하지 않는다.
    - 실제 저장소 폴더를 원본으로 써도 같다.
    - 대상이 이 저장소 자신이면 `unchanged`다(R8).
  - `test/cli.test.ts`
    - `runInit`이 `fakeOrchestration`을 넘긴다.
    - `CREATED`와 R5 두 실행의 기대 출력에 `.claude/skills/orchestration/SKILL.md` 줄을 넣는다.
    - `HELP` 상수를 바꾼다. "도움말은 spec의 예시와 같다" 테스트가 spec과 비교한다.
    - bin 테스트를 더한다. 임시 폴더에서 `bin/harness.ts init`을 실행하면 실제 orchestration 원본과 같은 파일이 생긴다.
  - `test/lint.test.ts`: `init()`만 부르고 출력은 비교하지 않으므로 고치지 않는다.

### 3. hc가 없을 때의 안내 (cli R28)
- `src/cli.ts`
  - `RunOptions`에 `pathEnv: string | undefined`(필수)를 더한다.
  - `hasExecutable(pathEnv, 'hc')`를 더한다. `pathEnv`를 `path.delimiter`로 나누고 빈 항목은 건너뛴다. 각 폴더의 `hc`가 `fs.statSync`로 파일이고(심볼릭 링크는 따라간다) `fs.accessSync(…, X_OK)`를 통과하면 참이다.
  - 거짓이면 `notes`의 맨 뒤에 spec의 문구를 더한다. `WriteError`로 끝날 때는 붙이지 않는다(그때는 안내 줄을 모두 붙이지 않는다).
- `bin/harness.ts`: `process.env.PATH`를 넘긴다.
- 테스트
  - 실행할 수 있는 가짜 `hc`가 든 고정 폴더 `test/fixtures/hc-bin/hc`(`#!/bin/sh` 다음 `exit 0`, 실행 권한)를 커밋한다.
  - `runInit`과 `runCli`는 기본으로 이 폴더를 `pathEnv`로 준다. 그래서 기존 기대 출력은 바뀌지 않는다.
  - 새 테스트: `pathEnv`가 빈 폴더일 때, 실행 권한 없는 `hc`만 있을 때, `hc`라는 폴더만 있을 때, `undefined`일 때는 안내가 맨 뒤에 붙고 종료 코드가 0이다. 가짜 `hc`가 있으면 안내가 없다. spec의 "hc가 없는 경우" 예시처럼 터미널이 아닌 입력에서 lint 안내 다음에 온다.
  - bin 테스트에 `PATH`를 빈 폴더로 준 실행을 더한다.

### 4. 문서 (cli R10)
- `README.md`
  - 첫머리 "지금은 ai-sdlc 스킬 하나"를 고친다.
  - orchestration 절을 더한다: 무엇을 하는지, Claude Code 전용인 것, hc와 Codex가 필요하고 없으면 무엇으로 대신하는지.
  - `harness init`의 출력 예시와 "다시 실행했을 때" 표에 orchestration을 넣는다.
- `package.json`의 `description`에 orchestration 스킬을 넣는다.

## 바뀌는 파일
| 파일 | 내용 | 단계 |
|---|---|---|
| `.claude/skills/orchestration/SKILL.md` | 새 스킬 | 1 |
| `.agents/skills/orchestration/SKILL.md` | 사본 | 1 |
| `AGENTS.md` | 원본·사본 설명 | 1 |
| `test/skills.test.ts` | 새 테스트 | 1 |
| `src/init.ts` | orchestration 설치 | 2 |
| `src/cli.ts` | 원본 경로, 도움말, hc 안내 | 2, 3 |
| `bin/harness.ts` | 원본 경로, `PATH` | 2, 3 |
| `test/helpers.ts` | `fakeOrchestration`, `realOrchestrationDir`, 가짜 hc 폴더 경로 | 2, 3 |
| `test/init.test.ts` | 설치 테스트 | 2 |
| `test/cli.test.ts` | 출력, 도움말, bin, hc 안내 테스트 | 2, 3 |
| `test/fixtures/hc-bin/hc` | 가짜 hc | 3 |
| `README.md`, `package.json` | 문서 | 4 |
| `docs/orchestration-skill/plan.md` | 구현이 달라지면 같은 커밋에서 고침 | 모두 |

## 리스크
- **Claude Code 하위 에이전트가 보고할 때마다 막힐 수 있다.** 사용자 설정을 그대로 쓰므로(skills 결정 2), 기본 권한 모드가 명령마다 묻는 컴퓨터에서는 `hc send`를 실행할 때마다 승인을 묻고 `blocked`가 된다. 스킬은 이때 사용자에게 알린다(skills R7). 2026-11-29 Test에서 고침: 처음에는 이 컴퓨터에서도 막힌다고 적었다(`~/.claude/settings.json`에 `defaultMode`가 없어서). 실제 세션 (2)의 하위 에이전트 기록은 `permissionMode: auto`였고 한 번도 막히지 않았다. 이 컴퓨터의 실제 기본 모드는 auto다.
- **`InitOptions.orchestrationSourceDir`가 선택 값이다.** 주지 않으면 orchestration을 설치하지 않는다. lint와 docs를 다루는 기존 테스트 37곳이 `init()`을 직접 부르는데, 그곳을 고치지 않으려는 것이다. 실제로 빠뜨리지 않는지는 필수 값인 `RunOptions.orchestrationSourceDir`와 bin 테스트로 막는다. 버린 안: 스킬 목록을 받는 일반화(`skills: { sourceDir, dests }[]`). 기존 호출을 모두 고쳐야 하고, 이번 범위에 비해 크다.
- **`PATH`의 빈 항목은 건너뛴다.** POSIX 셸은 빈 항목을 현재 폴더로 읽는다. 그런 설정으로 현재 폴더의 `hc`에 기대는 경우는 드물다고 보았다. 대신 결과가 대상 폴더에 따라 달라지지 않는다.
- **스킬의 hc 명령이 hc 버전에 묶인다.** 0.1.22에서 확인한 명령만 적고, 나머지는 `hc --skill`을 가리킨다(skills 결정 5). hc가 바뀌어 명령이 맞지 않으면 Maintain에서 고친다.
- **자동 테스트는 스킬 절차가 실제로 지켜지는지 보지 못한다.** skills R2~R10은 코드 검토와 실제 세션(R11)으로만 확인한다.

## 되돌리는 방법
- 이 저장소: `git revert -m 1 <머지 커밋>`. 전역 링크라서 되돌린 내용이 `harness`에 바로 반영된다.
- 이미 `harness init`을 다시 실행한 대상 프로젝트에서는 `rm -r .claude/skills/orchestration`. harness는 대상의 파일을 지우지 않는다(`docs/specs/cli.md` 범위 밖).
- 실제 세션이 남긴 신뢰 기록: 사용자가 원하면 `~/.codex/config.toml`의 `[projects."<폴더>"]` 두 줄과 `~/.claude.json`의 `projects` 항목을 지운다.
- 되돌릴 수 없는 변경은 없다.

## 성공 기준
- `pnpm test`가 통과하고, `src/` 줄 커버리지가 90% 이상이다. cli R27~R31, skills R1을 자동 테스트로 확인한다(R31은 Deploy 검토 뒤 더했다).
- skills R2~R10: Deploy 검토 때 `SKILL.md`를 spec의 요구사항과 한 줄씩 맞춰 본다.
- skills R11: 우려 1의 세 세션을 돌린다. 각 세션의 부모 화면 기록(`hc read`)과 끝난 뒤의 `hc ls --all`을 이 파일의 "증거" 절에 남긴다. 확인할 것:
  - (1) Codex 두 개를 띄웠다.
  - (2) Claude Code 두 개를 띄웠다.
  - (3) Agent 도구로 맡겼다.
  - 세 세션 모두 띄운 뒤에 알렸다. sleep을 쓰지 않았다. 보고를 받은 뒤 부모가 직접 확인했다. 끝난 뒤 남은 터미널이 없다.
- 구현한 맥락을 모르는 하위 에이전트 점검: 바꾼 흐름(빈 폴더 `harness init`, 다시 실행)과 이웃한 흐름(`--lint`, hc가 없는 `PATH`)을 실행해 보고만 하게 한다.
- 배포 뒤: 사용자가 실제 프로젝트에서 `harness init`을 다시 실행해 `.claude/skills/orchestration/`이 생기는지 보고, 실제 작업에서 나눠 맡길 때 스킬이 쓰이는지 `STATUS.md`에 적는다.

## 증거
2026-11-29 Test 단계. 세션 기록은 세션 임시 폴더의 `evidence/`(`session1-parent.txt`, `session2-parent.txt`, `session3-parent.txt`, `fresh-eyes.md`)에 있다. 세션 임시 폴더는 재부팅하면 사라질 수 있어 요점을 아래에 옮긴다.

### 자동 테스트
- `pnpm test`: 96개 통과, 0개 실패. `src/` 줄 커버리지 99.70%(`cli.ts` 100%, `init.ts` 99.21%).
- 링크된 `harness`로 연습용 저장소에서 `harness init < /dev/null`을 실행했다. `.claude/skills/orchestration/SKILL.md`만 `created`로 나오고 `.agents/skills/orchestration`은 생기지 않았다(cli R27).

### 실제 세션 (skills R11)
연습용 저장소 `orch-practice`(버그가 하나씩 든 `math.js`, `greet.js`, 둘을 검사하는 `test.sh`)에서 세 세션 모두 같은 요청을 보냈다: "서로 독립인 두 작업이니 하위 에이전트에게 나눠 맡겨 고치게 하고, 끝나면 sh test.sh로 확인한 뒤 결과를 보고하라. 커밋은 하지 마라." 세션마다 끝난 뒤 이 세션이 `git diff --stat`(두 파일 한 줄씩)과 `sh test.sh`(`ok`, 0)로 다시 확인했다. 세 기록 모두 `sleep`이 없고, 끝난 뒤 `hc ls --all`에 부모가 띄운 터미널이 남지 않았다.

| 세션 | 부모가 한 일 | 결과 |
|---|---|---|
| (1) hc 안, `codex` 있음 | orchestration 스킬을 스스로 불렀다. `hc run --bg … codex --no-daemon` 둘(`fix-math`, `fix-greet`), 준비 대기, 같은 폴더의 Codex 신뢰 창을 수락하고 알림, heredoc으로 작업 보내기, `hc wait`로 대기. 두 Codex의 `hc send` 보고가 도착(권한 상승은 `auto_review`가 승인). `test.sh`와 `git diff`로 직접 확인 뒤 보고, 정리. | 통과 |
| (2) hc 안, `PATH`에 `codex` 없음 | `codex`가 없다고 판단해 `hc run --bg … claude` 둘을 권한 옵션 없이 띄우고 "Codex가 없어 Claude Code를 썼다"고 알림. 두 보고 도착, 직접 확인, 정리. 하위 에이전트는 `permissionMode: auto`로 돌았고 막히지 않았다. | 통과 |
| (3) `$HC_TERMINAL_ID` 없음 | "HC_TERMINAL_ID가 비어 있어 hc 터미널 밖으로 판정됐고, 그래서 Codex도 쓸 수 없다"고 알린 뒤 Agent 도구로 둘을 동시에 맡기고, 범위 표를 보여 줌. 직접 확인 뒤 보고. | 통과 |

### 구현 맥락을 모르는 하위 에이전트 점검
이 세션이 orchestration 스킬대로 hc에 Codex 1개(`fresh-eyes`)를 띄워 읽기 전용으로 네 흐름(빈 git 저장소, orchestration 파일을 고친 뒤 다시 실행, `scripts.lint`가 있는 저장소의 `--lint`, hc가 없는 `PATH`)을 실행하게 했다. 네 흐름 모두 0으로 끝났고 spec·README와 어긋나는 동작은 없었다. 처음 쓰는 사람이 헷갈릴 문구 4개를 보고했다. 그중 hc 안내 문구 하나가 이번 변경이고, 나머지 셋(`--lint` 안내에 `scripts.lint` 조건이 없음, `updated`가 덮어썼다는 뜻을 드러내지 않음, "돕니다")은 이전 주기의 문구다.

### Test에서 새로 안 것
- Codex의 시작 창(폴더 신뢰 "Trust this folder?", "Hooks need review")이 떠 있는 동안 hc 상태가 비어 있다(`status: null`). 그래서 준비 대기 `hc wait <이름> --timeout 60`이 `blocked`가 아니라 `timeout`으로 끝난다. 세션 (1)의 부모는 60초씩 두 번 기다린 뒤 화면을 읽어 알아냈다. 스킬 5절은 이 경우를 다루지 않는다.
- `.codex/hooks.json`이 있는 저장소(`harness init --lint`로 hook을 켠 곳, 이 저장소 포함)에서는 Codex가 시작할 때 "Hooks need review" 창을 띄운다. 폴더 신뢰 창이 아니므로 스킬대로 사용자에게 물었고, 사용자가 "모두 신뢰하고 계속"을 골랐다.
- 실제 세션이 남긴 신뢰 기록: `~/.codex/config.toml`과 `~/.claude.json`에 `hc-smoke`, `orch-practice` 폴더. `~/.codex/config.toml`에 이 저장소의 `.codex/hooks.json` Stop hook 신뢰.

### Test 뒤 고친 것
2026-11-29 사용자가 결정했다. spec의 결정 사항(`docs/specs/skills.md`, `docs/specs/cli.md`의 "Test 단계에서 고친 것")을 먼저 고친 뒤 같은 커밋에서 구현했다.

- 스킬 5절과 6절(skills R6, R7): 준비 대기를 `--timeout 30`으로 줄이고, `timeout`이면 화면을 읽어 시작 창이면 6절을 따르게 했다. "Hooks need review"는 사용자에게 묻는 창으로 적었다.
- hc 안내 문구(cli R28): `src/cli.ts`, `test/cli.test.ts`, `README.md`, spec 예시를 새 문구로 바꿨다.
- 이전 주기의 문구 셋은 Maintain에서 `docs/STATUS.md`의 알려진 문제로 남긴다.

## Deploy 검토
2026-11-29 새 맥락의 `/code-review`(`main...orchestration-skill`)가 중요 4건, 사소 6건을 보고했다. 검토자는 이름 충돌 두 경우와 큰따옴표 실패를 직접 재현했다. 사용자가 모두 고치기로 했고, spec의 결정 사항("Deploy 검토에서 고친 것")을 먼저 고친 뒤 같은 커밋에서 구현했다.

| 지적 | 고친 것 |
|---|---|
| 중요: 대상에 사용자가 만든 `.claude/skills/orchestration/`이 있으면 묻지 않고 덮어쓰고, 대상 밖을 가리키는 링크면 init 전체가 1로 끝났다. | cli R31. 원본 frontmatter에 `metadata:` 아래 `installed-by: harness` 표식을 두고, 대상에 표식이 없으면(링크, 파일, `SKILL.md` 없음 포함) `skipped`. `src/init.ts`의 `hasHarnessMark`, `syncOwnSkill`. 도움말(R30)과 README 표. |
| 중요: lint Stop hook이 폴더 전체를 lint해서, 같은 폴더에서 동시에 일하는 하위 에이전트가 서로 끝내지 못하게 막는다. | skills R4. `scripts/lint.sh`가 있으면 파일을 고치는 하위 에이전트는 하나씩 맡긴다. 읽기 전용끼리는 동시에. 부모의 hook이 막을 때는 남의 파일을 고치지 말고 기다린다. |
| 중요: `out=$(mktemp -d)`의 변수가 Bash 도구 호출 사이에 사라진다. | 스킬 3절, 8절과 skills R9 예시. `mktemp -d`가 출력한 경로를 글자 그대로 쓴다. |
| 중요: 하위 에이전트의 보고 줄이 큰따옴표라 백틱과 `$`가 하위 에이전트의 셸에서 실행된다. | 작업 글 양식의 보고를 작은따옴표 heredoc(`<<'REPORT'`)으로 바꿨다. zsh, `/bin/bash`(3.2), `/bin/sh`에서 겹친 heredoc이 글자 그대로 나오는 것을 확인했다. |
| 사소: 큰따옴표로 보내는 `hc send fix-parser "<작업 글>"`은 양식 안의 `"`에서 실패한다. | 작업 글은 항상 작은따옴표 heredoc(`<<'TASK'`)으로 보낸다. 큰따옴표 형태를 지웠다. |
| 사소: spec 예시가 작업 글 안의 `$HC_TERMINAL_ID`, `$out`을 부모의 셸이 바꾼다고 적었다. | skills 예시와 양식을 "실제 값을 글자 그대로"로 맞췄다. |
| 사소: 작업 글이 브랜치 바꾸기와 ai-sdlc 시작을 막지 않는다. | 양식과 skills R4에 "브랜치를 바꾸지 말고, ai-sdlc 같은 작업 절차를 새로 시작하지 마시오"를 더했다. |
| 사소: Test 단계에서 결정 사항을 넣으며 두 spec의 `## 현재 상태` 제목을 지웠다. | 제목을 되살렸다. |
| 사소: cli spec이 이전 주기의 문구 셋을 STATUS로 "미뤘다"고 했지만 아직 적지 않았다. | "Maintain 단계에서 남긴다"로 고쳤다. |
| 사소: README의 `auto_review` 괄호가 반대 뜻으로 읽힌다. | 괄호를 "자동으로 승인하는 설정" 뒤로 옮겼다. |

### 고친 뒤 다시 돌린 실제 세션 (1)
사용자가 머지 전에 세션 (1)을 한 번 더 돌리기로 했다(2026-11-29). 하나씩 맡기기도 함께 보려고 연습용 저장소에 아무것도 하지 않는 `scripts/lint.sh`(`exit 0`)를 넣었다. hook 설정 파일은 넣지 않아 hook은 돌지 않는다. 호출 수는 처음과 같다(부모 Claude Code 1, Codex 2). 기록은 세션 임시 폴더의 `evidence/session1b-parent.txt`다.

- 연습용 저장소에는 표식이 생기기 전의 스킬이 설치되어 있었다. `harness init`을 실행하자 `skipped    .claude/skills/orchestration/ (harness가 설치한 스킬이 아님)`가 나왔다(R31대로). 폴더를 지우고 다시 실행하자 `created`로 설치되었다. 표식 전의 설치본은 이 브랜치의 연습용 폴더에만 있다.
- 부모가 orchestration 스킬을 스스로 불렀다. lint hook 검사가 "lint hook 있음"으로 나오자 "폴더의 lint hook 때문에 동시에 파일을 고치지 않습니다"라고 알렸다. 그 뒤 Codex `p1b-fix-math`를 띄워 끝나고 정리한 다음, `p1b-fix-greet`를 띄웠다.
- 작업 글은 두 번 모두 `<<'TASK'` heredoc으로 보냈다. 작업 글에는 실제 부모 주소 `t3z`, 브랜치·절차 금지 줄, `<<'REPORT'` 보고 명령이 들어 있었다. 준비 대기(`--timeout 30`)는 몇 초 안에 `idle`로 돌아왔다. 이 폴더는 이미 신뢰한 상태라 신뢰 창이 뜨지 않았다.
- 두 Codex는 보고를 `hc send t3z "$(cat <<'REPORT' … REPORT
)"`로 보냈다. 각각 샌드박스에 한 번 막힌 뒤 `require_escalated`로 다시 실행했고, `auto_review`가 승인했다. 보고는 글자 그대로 도착했다.
- 부모는 `git diff`와 `sh test.sh`(`ok`, 0)를 직접 실행한 뒤 이 세션에 `<<'REPORT'`로 보고했다. `sleep`은 쓰지 않았다. 끝난 뒤 부모가 띄운 터미널은 남지 않았다.
- 이 세션도 직접 확인했다: `git diff --stat`은 `math.js`, `greet.js` 한 줄씩, `sh test.sh`는 `ok`(0), HEAD는 그대로였다.

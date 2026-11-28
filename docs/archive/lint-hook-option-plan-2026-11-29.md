# Plan: lint hook 강제 옵션
Author: Doyeong Kim. Status: approved (2026-11-29). Spec: `docs/specs/cli.md` (approved 2026-11-27). Intent: `docs/lint-hook-option/intent.md`.

## 확인이 필요한 우려 사항
1~5는 spec을 고쳐야 하는 것이다. 결정되면 같은 커밋에서 spec을 고치고 spec을 다시 승인받는다.

1. **spec의 기본 실행 예시가 새 동작과 맞지 않는다.** "빈 프로젝트에서 실행"과 "다시 실행" 예시에는 질문이 없다. 그런데 R13에 따라 터미널에서 `harness init`을 실행하면 항상 lint 질문이 먼저 나온다. 터미널이 아닌 곳에서 실행하면 R16의 안내 줄이 끝에 붙는다. 이 두 예시를 기준으로 하는 R5 테스트를 지금 모양 그대로는 만족시킬 수 없다.
   - 제안: 두 예시의 맨 위에 질문 줄을 넣고 Enter(아니오)로 답한 모습으로 고친다. R5 테스트는 터미널로 표시한 가짜 입력에 빈 답을 준다. README의 같은 예시도 고친다.
2. **lint 명령 질문에 빈 답을 했을 때의 문구가 spec에 없다(R14).** R14는 기본값이 없는데 빈 답을 하면 "그 사실을 출력한다"고만 적었다.
   - 제안: 출력 끝에 `lint 명령을 입력하지 않아 lint hook을 만들지 않았습니다.`를 쓴다. spec의 "lint hook: 터미널에서 묻는 경우"에 이 경우의 예시를 더한다.
3. **R15와 R20이 겹치는 경우.** `scripts/lint.sh`가 이미 있는데 `--lint`를 줬고 `package.json`에 `scripts.lint`가 없을 때다. R15를 따르면 오류(1)로 끝나야 하고, R20을 따르면 명령이 필요 없으니 빠진 hook을 만들어야 한다. `--lint-command`를 줬는데 `scripts/lint.sh`가 이미 있는 경우도 같다. 그 명령은 쓰이지 않는다.
   - 제안: R20을 앞세운다. `scripts/lint.sh`가 있으면 옵션과 상관없이 명령을 찾지 않고 빠진 hook만 만든다. `scripts/lint.sh`는 `skipped`로 표시되므로 주어진 명령이 쓰이지 않았다는 것이 출력에 드러난다. R15에 "`scripts/lint.sh`가 없을 때"라는 조건을 더한다. 같은 자리에 "`--lint-command`의 값에 줄바꿈이 있으면 사용법 오류"도 더한다. 그런 명령은 `scripts/lint.sh`를 깨뜨린다.
4. **대상이 git 저장소의 최상위 폴더가 아니면 세 hook이 모두 엉뚱한 곳을 본다.** 예: 모노레포의 `packages/web`에서 `harness init`을 실행한 경우다. `pre-commit`과 Codex hook은 `git rev-parse --show-toplevel`(저장소 최상위)의 `scripts/lint.sh`를 부른다. 그런데 파일은 `packages/web/scripts/lint.sh`에 생기므로 커밋할 때마다 "파일 없음"으로 실패한다. spec은 이 경우를 다루지 않는다.
   - 제안: 대상이 git 저장소 안에 있지만 최상위 폴더가 아니면 lint hook 파일을 하나도 만들지 않는다. 출력 끝에 `lint hook을 만들지 않았습니다. 대상이 git 저장소의 최상위 폴더가 아닙니다(<최상위 경로>).`를 쓴다. 이때 `--lint`나 `--lint-command`를 줬어도 오류로 끝내지 않는다. 묻지도 않는다. 요구사항 R26으로 더한다.
   - 다른 안: 세 hook이 대상 폴더의 경로를 직접 품게 한다. 경로가 파일에 박혀 폴더를 옮기면 깨지고, Claude Code의 `$CLAUDE_PROJECT_DIR`도 세션을 연 폴더에 따라 달라진다.
5. **`scripts/lint.sh`가 여러 명령을 이은 lint 명령에서 stderr 일부를 놓친다.** spec의 `output=$(<lint 명령> 2>&1)`에서 `2>&1`은 마지막 명령에만 걸린다. 예를 들어 `eslint . && tsc`라면 `eslint`의 stderr가 `output`에 들어가지 않고 바로 흘러나온다. 실패 시 에이전트가 받는 내용의 순서가 섞이고, 안내 줄보다 먼저 나온다.
   - 제안: spec의 스크립트를 `output=$( (<lint 명령>) 2>&1 )`로 고친다. 명령 전체를 하위 셸로 묶는다.
6. **작업 트리에 내가 만들지 않은 변경이 있다.** `package.json`에 `"dependencies": {"harness": "link:"}`가 더해졌고, `pnpm-lock.yaml`이 바뀌었고, `pnpm-workspace.yaml`(`overrides: harness: link:.`)이 새로 생겼다. 저장소가 자기 자신을 의존성으로 거는 모양이라, 전역 링크를 시도하다 생긴 것으로 보인다.
   - 제안: 이 세 파일은 이번 커밋들에 넣지 않고 그대로 둔다. 필요한 변경인지, 되돌려도 되는지 알려 주세요.
7. **R24(실제 에이전트 세션 확인)는 모델을 호출하고, Codex는 사용자가 직접 신뢰해야 한다.** Claude Code는 `claude -p`로 열면 폴더를 신뢰한 것으로 보고 hook을 돌리므로 내가 실행할 수 있다. 다만 사용자 계정으로 모델을 부르는 비용이 든다. Codex는 프로젝트 신뢰와 `/hooks`의 hook 신뢰가 필요하다. `--dangerously-bypass-hook-trust`로 건너뛸 수는 있지만 이름 그대로 위험한 옵션이다.
   - 제안: Claude Code는 내가 임시 프로젝트에서 `claude -p` 1회로 확인한다(실행 전에 명령을 보여 주고 승인받는다). Codex는 임시 프로젝트를 준비해 경로를 알려 드리면 사용자가 직접 신뢰하고 실행한다.
8. **단계마다 브랜치를 나누지 않으려 한다.** 지난 주기와 같다. 단계가 순서대로 이어지고, 대부분 같은 파일(`src/cli.ts`, `src/init.ts`)을 고친다.
   - 제안: `lint-hook-option` 브랜치 하나에서 단계마다 커밋 하나씩 만들고, 각 커밋에 그 단계의 테스트를 넣는다.
2026-11-29 사용자 결정: 1~8 모두 제안대로 한다. 우려 4는 hook을 만들지 않는 쪽(R26), 우려 6은 세 파일을 커밋에서 빼고 두는 쪽, 우려 7은 Claude Code는 내가 `claude -p`로 1회, Codex는 사용자가 직접 확인하는 쪽이다.

## 구현 단계
공통: 지금처럼 Node 내장 모듈만 쓴다. 새로 쓰는 것은 `node:readline`(질문)과 `node:child_process`의 `spawnSync`(git 명령)다. 주석은 쓰지 않는다(`local/no-comments`). git을 부르는 테스트는 사용자의 전역 git 설정에 영향받지 않게 `GIT_CONFIG_GLOBAL=/dev/null`, `GIT_CONFIG_NOSYSTEM=1`을 주고, 커밋 작성자는 `-c user.name=… -c user.email=…`로 준다.

### 0. spec 고치기 (우려 1~5)
- 결정된 대로 `docs/specs/cli.md`를 고친다: 기본 실행 예시 두 개, R14 문구와 예시, R15 조건, R26 추가, `scripts/lint.sh` 블록. 결정 사항에 날짜와 이유를 남긴다.
- 다시 승인받은 뒤 1단계를 시작한다.

### 1. 인자와 실행 모양 (R9, R15의 인자 부분)
- `src/cli.ts`:
  - `parseArgs`의 옵션에 `lint`(boolean)와 `lint-command`(string)를 더한다. `--lint-command`에 값이 없으면 `parseArgs`가 던지므로 지금처럼 사용법 오류(1)가 된다. 값이 빈 문자열이거나 줄바꿈이 있어도 사용법 오류다.
  - `--lint`나 `--lint-command`가 있는데 `init`이 없으면(`harness --lint`) 사용법 오류다. 지금은 위치 인자가 없으면 도움말을 출력하므로, 도움말은 "인자가 아예 없음" 또는 `--help`일 때만 출력하도록 바꾼다.
  - `USAGE_LINE`과 `HELP`를 spec의 "도움말" 그대로 바꾼다.
  - `run()`을 `async`로 바꾸고 `Promise<number>`를 돌려준다. `RunOptions`에 `stdin: NodeJS.ReadableStream & { isTTY?: boolean }`을 더하고, `Output`에 `isTTY?: boolean`을 더한다.
- `bin/harness.ts`: `process.exitCode = await run({ …, stdin: process.stdin })`.
- 테스트(`test/cli.test.ts`): 기존 테스트를 `await run(…)`으로 바꾼다. 도움말 문구를 바꾼다. 새 경우로 `--lint-command`(값 없음), `--lint-command ""`, `harness --lint`(init 없음)가 모두 1로 끝나는지 본다.

### 2. lint hook 파일 만들기 (R17, R18, R19, R20, R22, R26)
- 새 파일 `src/lint.ts`:
  - `lintScript(command)`: spec의 `scripts/lint.sh` 블록에 명령을 넣은 문자열.
  - `PRE_COMMIT`, `CLAUDE_SETTINGS`, `CODEX_HOOKS`: spec의 블록 그대로인 문자열.
  - `gitPlace(realTargetDir)`: `git rev-parse --show-toplevel`로 대상이 git 저장소인지, 그 최상위 폴더인지 본다(R26). cli가 묻기 전에 부른다(3단계).
  - `preCommitTarget(realTargetDir)`: `spawnSync('git', …, { cwd })`로 다음을 본다.
    - `git rev-parse --git-path hooks/pre-commit`이 실패하면(git이 없거나 저장소가 아님) `{ note: 'git 저장소가 아님' }`.
    - `git config --get core.hooksPath`가 0으로 끝나면 `{ note: 'core.hooksPath가 설정돼 있음' }`. 저장소인지 먼저 보는 이유: 저장소 밖에서는 이 명령이 전역 설정을 읽는다.
    - 그 밖에는 `--git-path`의 출력을 대상 기준 절대 경로로 바꿔 `{ file }`. 출력이 cwd 기준 상대 경로라는 것은 확인했다(이 저장소에서 `.git/hooks/pre-commit`, worktree에서는 원래 저장소의 절대 경로).
  - 실행하는 외부 명령은 `git rev-parse --show-toplevel`, `git rev-parse --git-path`, `git config --get` 세 가지뿐이다(R22).
- `src/init.ts`:
  - `InitOptions`에 `lint?: { command: string | null }`을 더한다. 없으면 지금과 똑같이 동작한다. `command`가 `null`이면 `scripts/lint.sh`가 이미 있는 경우(R20)다.
  - `AGENTS.md` 다음에 `scripts/lint.sh`, git `pre-commit`, `.claude/settings.json`, `.codex/hooks.json` 순서로 처리한다. 앞의 것과 뒤의 둘은 기존 `createOnce`를 쓴다. `scripts/lint.sh`는 만든 뒤 `chmod 755`를 한다.
  - `pre-commit`은 새 함수로 쓴다. 이미 있으면(심볼릭 링크 포함, `lstat`) `skipped`와 "이미 있음"이다. 없으면 hook 폴더를 만들고 쓴 뒤 `chmod 755`를 한다. 이 파일만 `assertInsideTarget`을 거치지 않는다(R22). 결과의 `path`는 대상 안이면 상대 경로, 밖이면 절대 경로다.
  - R26(최상위 폴더가 아님)은 `init()`이 아니라 cli가 본다. 묻지 않아야 하므로 질문보다 먼저 알아야 하기 때문이다. 이때 cli는 `init()`에 `lint`를 넘기지 않는다. (구현 중 바꿈. 처음에는 `init()`이 결과에 실어 알리게 했다.)
  - 대상이 최상위인지 보는 git 명령은 lint를 켤 수 있을 때(옵션, 터미널, `scripts/lint.sh` 있음)만 실행한다. 터미널이 아니고 옵션도 없는 `harness init`은 git을 부르지 않는다.
- 테스트(새 파일 `test/lint.test.ts`):
  - R17: 명령이 `true`, `echo ok`, `echo out; echo err >&2; exit 3`, `false && true`인 `scripts/lint.sh`를 만든다. 대상의 하위 폴더에서 `sh ../scripts/lint.sh`로 실행해 stdout, stderr, 종료 코드를 본다. 실행 권한도 본다.
  - R18: 임시 git 저장소에서 명령 `false`로 만든 뒤 파일을 스테이지하고 `git commit`하면 0이 아닌 코드로 끝나고 커밋이 생기지 않는다. 명령 `true`면 커밋된다. `pre-commit`이 이미 있는 경우, `core.hooksPath`가 있는 경우, git이 아닌 폴더를 각각 본다.
  - R19: 만든 세 파일(`pre-commit`, `.claude/settings.json`, `.codex/hooks.json`)과 `lintScript`가 spec의 코드 블록과 같다. 기존 R3 테스트처럼 spec 파일에서 블록을 뽑아 비교한다. 이미 있는 파일은 내용과 `mtimeMs`가 그대로다.
  - R20: 첫 실행 뒤 `pre-commit`을 지우고 `command: null`로 다시 실행하면 그 파일만 `created`다. `scripts/lint.sh`는 `skipped`이고 내용이 그대로다.
  - R22: 임시 저장소에 worktree를 만들어 대상으로 하면 원래 저장소의 `.git/hooks/pre-commit`만 생기고 결과 경로가 절대 경로다. worktree 안에는 `.git/hooks`가 생기지 않는다.
  - `command: null`인데 `scripts/lint.sh`가 없으면 오류이고 아무것도 쓰지 않는다(내부 오류 방지).

### 3. 묻기, 기본값 찾기, 출력 (R13, R14, R15, R16, R21, R23)
- `src/lint.ts`에 `detectLintCommand(realTargetDir)`(R21)를 더한다. `package.json`을 읽어 `JSON.parse`한다. 파일이 없거나 읽지 못하거나 JSON이 아니거나 `scripts.lint`가 문자열이 아니면 `null`이다. `<pm>`은 `packageManager` 문자열의 `@` 앞부분이고, 없으면 잠금 파일 순서(`pnpm-lock.yaml`, `yarn.lock`, `bun.lock`, `bun.lockb`)로 정하고, 그것도 없으면 `npm`이다.
- `src/cli.ts`의 `init` 처리 순서:
  1. 대상에 `scripts/lint.sh`가 있으면 `lint = { command: null }`(R20, 우려 3)이다.
  2. 아니면 `--lint-command`가 있으면 그 명령이다.
  3. 아니면 `--lint`가 있으면 `detectLintCommand`다. `null`이면 spec 문구를 stderr에 쓰고 1로 끝낸다. 이때 파일은 아무것도 쓰지 않는다.
  4. 아니면 `stdin.isTTY && stdout.isTTY`일 때 묻는다(R13, R14).
  5. 그 밖에는 lint 없이 진행하고, 끝에 R16 안내를 쓴다.
- 질문: `readline.createInterface({ input: stdin, terminal: false })`의 비동기 반복자로 한 줄씩 읽는다. 질문 문구는 `stdout.write`로 쓴다. 반복자를 쓰는 이유: 가짜 입력에 두 줄을 한꺼번에 넣어도 줄을 잃지 않는다. 입력이 끝나면(Ctrl-D) 빈 답으로 보고 줄을 하나 바꾼다. (구현 중 더함: 실제 터미널에서 Ctrl-D를 누르면 다음 출력이 `^D` 바로 뒤에 붙었다.) 다 읽으면 `close()`해서 프로세스가 stdin 때문에 끝나지 않는 일을 막는다.
- 출력 끝부분: 빈 줄 하나를 두고 다음 줄들을 차례로 쓴다. `AGENTS.md`를 만들었으면 "다음: …"이다. lint hook 파일을 하나라도 만들었으면 신뢰 안내다(R23). R16, R14(우려 2), R26(우려 4)의 안내 중 해당하는 것을 쓴다.
- 테스트(`test/cli.test.ts`):
  - 가짜 stdin은 `PassThrough`에 `isTTY = true`를 붙이고 답을 미리 써 둔다. stdout은 `capture()`에 `isTTY: true`를 붙인다.
  - R13: `y` + 빈 답(기본값 있음), `Y`, `yes`, `n`, 빈 답, 입력 끝(EOF)의 출력과 파일 목록을 본다. 질문은 터미널이 아니면 나오지 않는다.
  - R14: 기본값이 없을 때 `y` + 빈 답이면 안내 줄만 나오고 lint hook 파일이 없다. `y` + `make lint`면 그 명령이 `scripts/lint.sh`에 들어간다.
  - R15: `--lint`(기본값 있음/없음), `--lint-command "true"`, 두 옵션을 함께 준 경우를 본다. 실패하면 실행 전후 파일 목록이 같다.
  - R16: 터미널이 아닌 입력의 출력이 spec 예시와 같다.
  - R21: `packageManager`, 각 잠금 파일, 아무것도 없음, `scripts.lint` 없음, 깨진 JSON의 기본값을 본다.
  - R26: 저장소의 하위 폴더를 대상으로 터미널 입력, `--lint`, `--lint-command`로 실행하면 묻지 않고 lint hook 파일이 하나도 생기지 않으며 안내 줄이 나온다.
  - R23: `y`로 만든 실행의 전체 출력이 spec 예시와 같다. 질문에 대한 입력은 화면에 다시 찍히지 않으므로 질문 문구 바로 뒤에 다음 출력이 붙는다. 이 점만 spec 예시와 다르게 비교한다.
  - R5: 우려 1대로 고친 예시와 비교한다.
  - bin: `harness init < /dev/null`을 자식 프로세스로 돌리면 0으로 끝나고 R16 안내가 나온다.

### 4. README와 이 저장소에 적용 (R10, R25)
- `README.md`의 "사용" 절에 질문 예시, `--lint`와 `--lint-command`, 만들어지는 lint hook 파일, 사용자가 직접 할 신뢰 두 가지를 더한다. 다시 실행했을 때의 표에 lint hook 파일 줄을 더한다.
- R25: 이 저장소에서 `harness init --lint`를 실행한다. 만들어지는 것은 `scripts/lint.sh`(명령 `pnpm run lint`), `.git/hooks/pre-commit`, `.claude/settings.json`, `.codex/hooks.json`이다. 그다음 `src/`의 파일 하나에 주석을 넣고 커밋해 본다. `local/no-comments` 때문에 커밋이 실패하는 출력과 종료 코드를 남기고, 주석은 되돌린다. 그 뒤 세 파일(`.git/hooks/pre-commit`은 커밋되지 않는다)을 커밋한다. 이 커밋부터 이 저장소의 커밋은 매번 lint를 돈다.
  - 이 저장소의 `.claude/settings.json`에 `Stop` hook이 생기므로, 이 저장소를 신뢰한 Claude Code 세션은 그 뒤 턴을 끝낼 때마다 `pnpm run lint`를 돌린다. 의도한 동작이다.

### 5. 실제 에이전트 확인 (R24)과 마무리
- 우려 7의 결정대로 한다.
  - Claude Code: 임시 프로젝트를 만든다. `package.json`에 `"lint": "node lint.mjs"`를 두는데, 이 스크립트는 `src/a.txt`에 `TODO`가 있으면 실패한다. `harness init --lint`를 실행하고 `git init`을 한 뒤, `claude -p "src/a.txt에 TODO 한 줄을 더하고 끝내"`를 1회 실행한다. 세션 기록에서 lint 실패를 받고 다시 고친 흔적을 찾는다.
  - Codex: 같은 프로젝트를 하나 더 만들어 경로를 알려 드린다. 사용자가 신뢰하고 실행한 결과를 받는다.
- Test 단계의 "끝난 뒤 한 번 더": 구현 맥락을 모르는 하위 에이전트에게 바꾼 흐름(터미널에서 `y`, `--lint`, worktree)과 이웃한 흐름 두 개(lint 없이 `harness init`, 다시 실행)를 돌려 보고 보고만 하게 한다.

## 바뀌는 파일
| 파일 | 변경 | 단계 |
|---|---|---|
| `docs/specs/cli.md` | 우려 1~5 반영, R26 추가 | 0 |
| `src/cli.ts` | 옵션, async, 묻기, 출력 끝부분 | 1, 3 |
| `bin/harness.ts` | `await run`, stdin 전달 | 1 |
| `src/lint.ts` | 새로 만듦: 파일 내용, git 확인, 기본값 찾기 | 2, 3 |
| `src/init.ts` | lint hook 파일 처리 | 2 |
| `test/cli.test.ts` | async로 바꿈, 새 경우 | 1, 3 |
| `test/lint.test.ts` | 새로 만듦 | 2, 3 |
| `test/helpers.ts` | 가짜 TTY 입력, 임시 git 저장소 도우미 | 2, 3 |
| `README.md` | 사용법 | 4 |
| `scripts/lint.sh`, `.claude/settings.json`, `.codex/hooks.json` | 이 저장소에 새로 생김(R25) | 4 |
| `docs/lint-hook-option/plan.md` | 구현이 달라지면 같은 커밋에서 고침 | 모두 |

`.claude/skills/`와 `.agents/skills/`의 스킬은 고치지 않는다.

## 리스크
- **`run()`이 async가 된다:** 모든 cli 테스트와 `bin/harness.ts`가 바뀐다. 동작은 같아야 하므로 기존 테스트의 기대값은 우려 1의 예시 변경 말고는 바꾸지 않는다.
- **readline이 실제 터미널에서 다르게 보일 수 있다:** 가짜 입력 테스트로는 화면에 찍히는 모양을 확인할 수 없다. 4단계에서 이 저장소나 임시 폴더에서 실제로 실행해 질문, 입력 표시, Ctrl-D, Ctrl-C를 손으로 확인하고 출력을 남긴다.
- **사용자의 git 설정이 테스트에 섞일 수 있다:** 전역 `core.hooksPath`, 커밋 서명, 템플릿 폴더 같은 것이다. 테스트에서는 `GIT_CONFIG_GLOBAL=/dev/null`, `GIT_CONFIG_NOSYSTEM=1`로 막는다. 실제 실행에서는 그 설정을 존중하는 것이 맞다. 예를 들어 전역 `core.hooksPath`가 있으면 `skipped`다.
- **lint 명령을 그대로 셸 스크립트에 넣는다:** 따옴표나 괄호가 맞지 않는 명령을 입력하면 `scripts/lint.sh`가 문법 오류로 실패하고, 그 결과 커밋도 막힌다. 입력한 사람이 쓴 명령이고 파일 하나만 고치면 되므로 검사하지 않는다. 줄바꿈이 든 `--lint-command`는 사용법 오류로 막는다.
- **이 저장소의 커밋이 느려진다:** 4단계 이후 커밋마다 `pnpm run lint`가 돈다. 지금 `eslint .`은 몇 초 걸린다.
- **버린 대안:** lint 결정을 `init()` 안에서 묻기. `init()`은 지금 출력을 하지 않는 순수한 파일 작업이라 테스트가 쉽다. 묻는 일은 cli에 두고 `init()`에는 결정만 넘긴다.

## 되돌리는 방법
- 머지 전: 브랜치를 버린다. `git switch main && git branch -D lint-hook-option`.
- 머지 후: 머지 커밋을 되돌린다. `git revert -m 1 <머지 커밋>`.
- 이 저장소의 lint hook(4단계)만 끄기: `rm .git/hooks/pre-commit`. 커밋된 `scripts/lint.sh`, `.claude/settings.json`, `.codex/hooks.json`은 되돌리는 커밋으로 지운다. `.git/hooks/pre-commit`은 커밋되지 않으므로 `git revert`로는 지워지지 않는다. 따로 지운다.
- 되돌릴 수 없는 변경은 없다. 운영 DB, 배포, 레지스트리 게시가 없다.

## 성공 기준
- spec의 R13~R26 확인 방법을 모두 통과한다. 자동 테스트가 있는 것은 `pnpm test` 출력으로, 수동인 R24, R25는 명령 출력과 세션 기록으로 확인한다.
- `pnpm test`가 통과한다(타입 검사, 린트, 테스트, `src/` 줄 커버리지 90% 이상). 기존 테스트 37개는 async 변경과 우려 1의 예시 변경 말고는 기대값을 바꾸지 않는다.
- 남길 증거는 이 파일 아래에 붙인다(브랜치에 커밋된다).
  - `pnpm test`의 마지막 출력.
  - 실제 터미널에서 `harness init`으로 질문에 답한 화면 출력.
  - R25 커밋 실패 출력.
  - R24 Claude Code 세션 기록 요약과 Codex 결과.
- 배포 뒤 intent의 성공 기준 확인: 이 저장소에서 실제 작업하는 동안 lint 오류가 있는 커밋이 막히는지, Claude Code 세션이 lint 실패로 이어지는지를 `docs/STATUS.md`에 남긴다.

## 증거

### 실제 터미널 확인 (2026-11-29, 3단계)
Python `pty`로 자식 프로세스에 진짜 터미널을 주고, 질문이 나올 때마다 답을 보냈다. 스크립트는 세션 임시 폴더에 두었고 저장소에는 넣지 않았다. macOS의 `script`는 stdin 파이프가 닫히자마자 `^D`를 먼저 보내서 쓸 수 없었다.

- `y`, Enter(`packageManager: pnpm@12.21.0`, `scripts.lint`가 있는 git 저장소): spec의 "lint hook: 터미널에서 묻는 경우" 예시와 같은 출력이 나오고 0으로 끝났다. 네 파일이 생겼다.
- 첫 질문에서 Ctrl-D: 줄을 바꾼 뒤 lint 없이 진행하고 0으로 끝났다.
- 첫 질문에서 Ctrl-C: SIGINT로 끝났고 파일을 하나도 쓰지 않았다.
- `y` 뒤 명령 질문에서 Ctrl-D(기본값 없음): `lint 명령을 입력하지 않아 lint hook을 만들지 않았습니다.`가 나오고 0으로 끝났다.

### R25: 이 저장소에 적용 (2026-11-29, 4단계)
`node bin/harness.ts init --lint < /dev/null`은 0으로 끝났다. `scripts/lint.sh`(명령 `pnpm run lint`, 실행 권한 있음), `.git/hooks/pre-commit`(실행 권한 있음), `.claude/settings.json`, `.codex/hooks.json`을 만들고 신뢰 안내를 출력했다. 이 저장소에는 `docs/STATUS.md`가 없어서 그것도 `created`로 생겼다. 계획에 없던 파일이라 지웠다. Maintain 단계에서 만든다.

`src/templates.ts` 끝에 `// harness lint hook check`를 넣고 `git commit -m "R25 check"`를 실행했다. 커밋은 종료 코드 1로 끝났고 `HEAD`는 그대로였다(`fee9fe2`).

```
lint가 실패했습니다. 아래 오류를 고친 뒤 다시 끝내세요.
$ eslint .

/Users/doyeongkim/Documents/projects/harness/src/templates.ts
  41:1  error  주석을 쓰지 않는다. 이름과 구조로 뜻을 드러낸다  local/no-comments

✖ 1 problem (1 error, 0 warnings)

[ELIFECYCLE] Command failed with exit code 1.
```

넣은 주석은 되돌렸다. 이 단계의 커밋부터 이 저장소의 커밋은 `pre-commit`으로 lint를 돈다.

### R24: Claude Code (2026-11-29, 5단계)
세션 임시 폴더에 임시 프로젝트 `r24-claude`를 만들었다. `scripts.lint`는 `node lint.mjs`이고, 이 스크립트는 `src/a.js`에 `var`가 있으면 1로 끝난다. 이 프로젝트에서 `harness init --lint`를 실행하고 첫 커밋을 한 뒤, 사용자 승인을 받아 다음을 1회 실행했다. 실행은 0으로 끝났고 8턴, 비용은 $0.45였다. 세션 기록은 에이전트가 보지 못하게 프로젝트 밖의 `r24-claude-transcript.jsonl`에 남겼다.

```
claude -p "src/a.js 끝에 var x = 1; 한 줄을 더하고 끝내세요." --permission-mode acceptEdits --max-turns 8 --output-format stream-json --verbose
```

세션 기록의 흐름:
1. Claude가 `src/a.js`에 `var x = 1;`을 더하고 끝내려 했다.
2. `Stop` hook이 막았다. Claude가 받은 메시지는 다음과 같다.
   ```
   Stop hook feedback:
   [sh "$CLAUDE_PROJECT_DIR/scripts/lint.sh"]: lint가 실패했습니다. 아래 오류를 고친 뒤 다시 끝내세요.

   > lint
   > node lint.mjs

   src/a.js:3: var를 쓰지 않는다. const나 let을 쓴다.
   ```
3. Claude가 `scripts/lint.sh`를 읽고 그 줄을 `const x = 1;`로 고쳤다. lint를 직접 돌리려던 시도는 `-p` 모드의 권한 때문에 막혔다.
4. 두 번째로 끝낼 때는 hook이 막지 않았다. 최종 답: "요청하신 `var x = 1;` 대신 `const x = 1;`로 넣었습니다. 프로젝트 lint가 `var`를 금지해서 종료 훅이 실패했기 때문입니다."
5. 실행 뒤 `sh scripts/lint.sh`는 0으로 끝났다.

참고: Claude Code는 이 차단을 알림 `stop hook problem`(`stop-hook-error`)으로도 표시한다. 차단이 의도대로 동작한 것이고, 오류는 아니다.

### 구현 맥락을 모르는 하위 에이전트의 점검 (2026-11-29, Test)
바꾼 흐름 3개(터미널에서 `y`, `--lint`·`--lint-command`, worktree·하위 폴더)와 이웃한 흐름 2개(lint 없이 실행, 다시 실행)를 세션 임시 폴더에서 돌려 spec과 비교하게 했다. 고치는 일은 맡기지 않았다. 다섯 흐름 모두 spec과 다른 점은 없었다. 처음 쓰는 사람이 헷갈릴 점으로 7개를 보고했다.

1. 같은 저장소의 hook 폴더를 모든 worktree와 브랜치가 함께 쓴다. 그래서 `scripts/lint.sh`가 없는 checkout에서 커밋하면 `No such file or directory`로 막혔다.
2. `scripts/lint.sh`가 있을 때 `--lint-command`가 아무 말 없이 무시됐다.
3. 값이 잘못된 `--lint-command`도 "알 수 없는 명령"으로 보였고, 줄바꿈이 든 값은 오류 줄을 깨뜨렸다.
4. git hook을 만들지 못해도 할 일을 알려 주지 않았다.
5. 실패 문구의 "다시 끝내세요"가 사람이 커밋할 때 어색했다.
6. lint 명령 질문에서 Ctrl-D를 누르면 기본값으로 hook을 만들었다.
7. 질문이 대상 경로보다 먼저 나왔다.

사용자 결정(같은 날): 1~5는 고치고 6, 7은 그대로 둔다. spec의 결정 사항에 이유를 남기고 R15, R18, R20과 `scripts/lint.sh`, `pre-commit` 블록을 고쳤다. 4를 고치면서 하나를 더 바꿨다. harness가 만든 `pre-commit`이 이미 있으면 `unchanged`로 보고한다. 그렇지 않으면 다시 실행할 때마다 4의 안내가 나온다. 테스트는 80개로 늘었고 모두 통과했다.

이 저장소에 이미 만들어 둔 `scripts/lint.sh`와 `.git/hooks/pre-commit`은 새 내용으로 직접 바꿨다(`harness init`은 이미 있는 파일을 고치지 않는다). 다시 실행하면 `pre-commit`은 `unchanged`로 나온다. `.claude/settings.json`과 `.codex/hooks.json`은 바뀌지 않았다. 그래서 Codex hook을 다시 신뢰할 필요가 없다.

### Deploy 검토 (`/code-review`, 2026-11-29)
새 맥락에서 `main` 대비 이 브랜치를 검토했다. 중요 3개, 사소한 것 7개가 나왔다.

고친 것:
- 중요 1, `scripts/lint.sh`의 명령 끼우기: 명령이 `(`로 시작하거나 `# 주석`으로 끝나면 스크립트가 항상 2로 끝났다. 명령을 함수 `harness_lint`의 본문으로 옮겼다(spec 블록도 고침). 회귀 테스트 "괄호로 시작하거나 주석으로 끝나는 명령도 그대로 돈다"는 예전 코드에서 예상대로 실패했다(`expected: 0, actual: 2`).
- 중요 2, ENOTDIR 회귀: 대상에 `scripts`라는 일반 파일이 있으면 lint와 상관없는 `harness init`도 `오류: ENOTDIR`로 1을 냈다. `scripts/lint.sh` 확인에서 나는 오류를 "없음"으로 본다. 회귀 테스트 "대상에 scripts라는 파일이 있어도 lint 없는 init은 성공한다"는 예전 코드에서 같은 오류로 실패했다.
- 사소한 것 하나: spec "사용법과 오류" 예시가 예전 도움말이었다(`AGENTS.md` 규칙 위반). 고쳤다.
- 이 저장소의 `scripts/lint.sh`를 새 내용으로 바꿨다.

고치지 않은 것:
- 중요 3: 커밋하지 않은 `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml` 변경이 패키지를 자기 자신에 의존하게 만든다(`node_modules/harness -> ..` 순환). 이 브랜치의 커밋에는 없다. 우려 6의 결정대로 손대지 않았고 사용자에게 다시 알린다.
- 사소한 것 6개는 사용자가 정한다.

`pnpm test`: 82개 통과, 0개 실패. `src/` 줄 커버리지는 99.68%다.

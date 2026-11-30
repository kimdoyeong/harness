# Plan: orchestration 스킬의 공격적 위임
Author: Doyeong Kim. Status: approved (2026-11-29). Test 중 6단계를 더해 같은 날 다시 승인받았다. Spec: `docs/specs/skills.md`, `docs/specs/cli.md` (approved 2026-11-29). Intent: `docs/archive/orchestration-fanout-intent-2026-11-29.md` (approved 2026-11-29).

## 확인이 필요한 우려 사항
1. **R32 오류 문구가 지금의 오류 형식과 다르다.** spec R32는 stderr에 `harness init: 원본 <파일>의 claude-code 표시가 짝이 맞지 않습니다.`를 쓰라고 한다. 그런데 `src/cli.ts`는 쓰기 오류가 아닌 오류를 모두 `오류: <메시지>`로 쓴다(예: `오류: templates.md에서 "## docs/STATUS.md" 절을 찾지 못했습니다.`). R32만 다른 머리말을 쓰려면 cli에 따로 갈래를 둬야 한다.
   - 제안: 다른 오류처럼 `오류: 원본 SKILL.md의 claude-code 표시가 짝이 맞지 않습니다.`로 쓴다. 승인되면 spec R32의 문구를 같은 커밋에서 고친다.
2026-11-29 사용자 결정: 제안대로.
2. **Build를 누가 하는가.** 새 위임 규칙은 이 주기에 만드는 스킬에 들어 있고, 이 저장소의 `scripts/lint.sh`는 1단계 전까지 예전 양식이다. 예전 규칙대로 맡기면 파일을 고치는 하위 에이전트를 하나씩만 띄울 수 있다. 단계마다 앞 단계의 결과(새 lint.sh, 블록 빼기)에 기대므로 나눠 얻는 것도 적다.
   - 제안: 1~5단계는 부모(이 대화)가 직접 구현한다. 새 규칙은 Test의 실제 세션(R20)에서 확인한다. Deploy 검토는 새 규칙대로 관점별 검토 에이전트와 발견마다 검증 에이전트로 한다.
2026-11-29 사용자 결정: 제안대로.

## 구현 단계
단계마다 이 브랜치(`orchestration-fanout`)에 커밋 하나를 남기고, 테스트를 같은 커밋에 넣는다. 커밋마다 `pnpm test`가 통과해야 한다.

### 1. lint hook 양식 (cli R17, R33, R34)
- `src/lint.ts`의 `LINT_SCRIPT_TEMPLATE`를 spec "생성되는 lint hook 파일"의 코드 블록과 같게 바꾼다. 맨 앞에서 `HARNESS_SUBAGENT`가 비어 있지 않으면 0으로 끝난다. lint 명령이 126이나 127로 끝나면 안내와 출력을 stderr에 쓰고 1로 끝난다. 변수 이름은 `code`다. zsh에서 `status`는 읽기 전용이라 쓰지 않는다.
- `test/lint.test.ts`의 맨 앞에서 `process.env.HARNESS_SUBAGENT`를 지운다. 하위 에이전트가 `HARNESS_SUBAGENT=1`인 채로 `pnpm test`를 돌려도, lint.sh를 실행하는 테스트(R17, R18의 커밋 테스트)가 R33 때문에 0을 받아 깨지지 않게 하려는 것이다.
- 이 저장소의 `scripts/lint.sh`를 `lintScript('pnpm run lint')`의 출력으로 바꾼다. `harness init`은 이미 있는 lint.sh를 고치지 않으므로(R20) 손으로 바꾼다.
- `README.md`의 lint hook 절에 두 가지를 적는다. `HARNESS_SUBAGENT`가 있으면 검사하지 않는다는 것과, 명령을 찾지 못하면 막지 않고 1로 끝난다는 것이다. 이미 만든 lint.sh는 지우고 `harness init --lint-command "<명령>"`으로 다시 만들어야 새 양식이 된다는 것도 적는다.
- 테스트:
  - 기존 R19 테스트는 템플릿과 spec 코드 블록이 같은지 본다.
  - 새 R33 테스트: 명령이 `false`라도 `HARNESS_SUBAGENT=1`이면 0이고 출력이 없다. 빈 값이면 2다.
  - 새 R34 테스트: `없는-명령-xyz`는 1과 종료 코드 127의 안내를 낸다. 실행 권한이 없는 파일은 1과 126의 안내를 낸다. 셸은 `sh`로 돌린다. 기존 R17 테스트(실패 시 2)는 그대로 둔다.

### 2. Codex용 ai-sdlc에서 Claude Code 블록 빼기 (cli R1, R4, R12, R32)
- `src/init.ts`에 `stripClaudeBlocks(file: string, data: Buffer): Buffer`를 더하고 export한다.
  - `.md` 파일만 다룬다. 다른 파일과 표시가 없는 파일은 받은 Buffer를 그대로 돌려준다.
  - 줄 끝(`\n`, `\r\n`)을 지키며 줄로 나눈다. 줄 끝을 뺀 줄이 `<!-- claude-code -->`와 같으면 블록을 열고, `<!-- /claude-code -->`와 같으면 닫는다. 연 줄과 닫는 줄, 그 사이의 줄을 뺀다.
  - 블록 안에서 다시 여는 줄을 만나거나, 여는 줄 없이 닫는 줄을 만나거나, 파일 끝까지 닫히지 않으면 `Error('원본 <파일>의 claude-code 표시가 짝이 맞지 않습니다.')`를 던진다. 우려 사항 1이 승인되면 이 문구를 쓴다.
- `init()`에서 Codex용 ai-sdlc의 파일 목록을 `try` 앞에서 미리 만든다. 지금의 `statusMd`처럼 하는 것이다. 그래서 표시가 틀리면 아무 파일도 쓰기 전에 오류로 끝나고, cli가 `오류: …`를 쓰고 1을 돌려준다.
- `SKILL_DESTS` 반복을 두 번의 `syncSkill`로 바꾼다. Claude Code용에는 원본을, Codex용에는 블록을 뺀 목록을 준다. 결과의 순서와 개수는 그대로다. `lint.test.ts`의 `results.slice(8)`와 cli의 `LINT_HOOK_COUNT`가 이에 기댄다. 다른 곳에서 `SKILL_DESTS`를 쓰지 않으면 지운다.
- 테스트(`test/init.test.ts`):
  - R1: 블록이 있는 가짜 원본으로 실행한다. Claude Code용 해시는 원본과 같고, Codex용은 블록만 빠지고 블록 앞뒤의 빈 줄과 줄은 그대로다. CRLF 원본도 같다. `.md`가 아닌 파일 안의 표시는 그대로 둔다.
  - R4: 다시 실행하면 Codex용이 `unchanged`다. 대상에서 고친 Codex용 파일은 블록을 뺀 내용으로 돌아온다.
  - R32: 짝이 맞지 않는 세 경우마다 `init`이 던지고 대상 폴더가 비어 있다. cli 테스트 하나는 같은 경우에 stderr 문구와 종료 코드 1을 본다.
  - R8: 대상이 원본을 품은 폴더면 Claude Code용과 Codex용 모두 `unchanged`다. 가짜 원본에 블록을 넣고, Codex용에 블록을 뺀 내용을 미리 둔다.
  - R12: 이 저장소의 `.agents/skills/ai-sdlc/`는 파일 목록이 원본과 같고, 파일마다 `stripClaudeBlocks(원본)`과 같다.
  - 기존 테스트의 가짜 원본에는 표시가 없어 바뀌지 않는다.

### 3. ai-sdlc 문구 (skills R18, R19)
- `.claude/skills/ai-sdlc/SKILL.md`에 spec "ai-sdlc에 더하는 블록"의 블록 셋을 넣는다. Build "병렬 작업은 …" 뒤, Test "끝난 뒤 한 번 더" 뒤, Deploy "1. 검토" 뒤다.
- 같은 파일에 spec "ai-sdlc의 작은 일"의 세 군데를 넣는다. frontmatter `description` 끝의 문장, 공통 규칙의 첫 항목, 맨 끝의 `## 작은 일` 절이다.
- `.agents/skills/ai-sdlc/SKILL.md`를 `stripClaudeBlocks`의 출력으로 다시 만든다(`node -e`로 `src/init.ts`를 불러 쓴다). `templates.md`는 그대로 같다.
- 이 저장소 `AGENTS.md`의 "스킬" 절을 고친다. `.agents/skills/ai-sdlc/`는 원본에서 `<!-- claude-code -->` 블록을 뺀 사본이고, 다르면 `pnpm test`가 실패한다고 적는다. Claude Code 전용 문구는 블록 안에 쓴다는 것도 적는다. 생성되는 `AGENTS.md`(`src/templates.ts`)는 바꾸지 않는다.
- `README.md`의 ai-sdlc 절에 두 가지를 적는다. Codex용에는 Claude Code 블록이 빠진다는 것과, 작은 일에는 적용하지 않는다는 것이다.
- 테스트(`test/skills.test.ts`):
  - R18: 원본에 블록이 셋이고, `stripClaudeBlocks`가 던지지 않으며, 뺀 내용에 `orchestration`이 없다.
  - R19: 원본과 뺀 내용 모두에 `\n## 작은 일\n`이 있다. `description`에 `작은 일`이 있다. 기준 문구 `한 파일에서 20줄 이하를 고치고 확인 명령 하나로 결과를 확인할 수 있는 일`이 ai-sdlc와 orchestration 원본에 모두 있다. 이 검사는 4단계가 끝나야 통과하므로 4단계 커밋에 넣는다.

### 4. orchestration 스킬 다시 쓰기 (skills R1~R17)
`.claude/skills/orchestration/SKILL.md`를 spec에 맞게 다시 쓰고 `.agents/skills/orchestration/SKILL.md`에 복사한다. frontmatter의 `name`과 표식은 그대로 두고, `description`에는 "작은 일이 아니면 나눠 맡긴다"는 뜻을 더한다. 절의 차례:

1. **나눠 맡길지 정하기 (R3):** 위임이 기본이다. 작은 일의 기준 문구를 쓴다. 띄운 뒤 알리는 글의 예를 둔다. 상한은 없다.
2. **위임 방법 고르기 (R2):** 지금과 같다.
3. **범위 나누기 (R4, R9):**
   - 범위를 긋는 규칙: 겹치지 않는다. 폴더는 그 아래 전체다. 새 파일도 범위 안에만 만든다. 범위 밖은 보고한다. 범위를 그을 수 없으면 차례로 맡긴다.
   - lint hook 양식을 알아보는 명령: spec의 `grep -q HARNESS_SUBAGENT`.
   - 예전 양식이면 하나씩 맡기고, 바꾸는 방법을 사용자에게 한 번 알린다.
   - 결과 폴더(`mktemp -d`)는 지금과 같다.
4. **에이전트 고르기 (R5):** 지금과 같다.
5. **띄우고 작업 보내기 (R6):** `env PATH="$PATH" HARNESS_SUBAGENT=1 codex --no-daemon`(또는 `claude`)으로 띄운다. `PATH`를 넘기는 이유를 한 줄 적는다. TASK heredoc은 지금과 같다.
6. **`blocked`와 시작 창 (R7):** 지금과 같다. hc가 에이전트를 `env`로 표시한다는 것을 더한다.
7. **기다리기 (R8):** 지금과 같다. 작성자 하나가 보고하면 다른 작성자를 기다리지 않고 바로 검증자를 띄운다(R12).
8. **단계와 검증 (R12~R16):** 만들기와 검증, 관점별 검토와 조사, 여러 안과 심사, 판정 양식과 사용자에게 하는 보고, lint 마무리. 각각 spec의 순서와 명령을 쓴다.
9. **작업 글 양식 (R4, R9, R12~R15):** spec의 공통 보고 부분, 금지 줄, 작성자, 검토자와 조사자, 검증자, 안, 심사자 양식을 그대로 쓴다.
10. **보고 확인과 정리 (R9, R10):** 지금의 8절에 터미널 재사용 규칙(후속 일은 같은 터미널, 검증과 심사는 새 터미널, 더 시킬 일이 없으면 바로 정리)을 더한다.
11. **Agent 도구로 맡길 때 (R17):** 같은 방식을 따르고, 한 응답에서 함께 띄운다. 보고 부분을 바꾸고 lint 줄을 뺀다. lint 규칙과 R16은 없다.

- Build에서 더한 것: 작성자와 검증자 양식에 "범위 밖 파일 때문에 실패하면" 문장을, 검증자 양식에 재현 파일은 결과 폴더에만 만든다는 문장을 더했다. 같은 폴더에서 동시에 고치는 동안 다른 범위의 미완성 파일로 테스트가 실패할 수 있어서다. spec의 양식도 같은 커밋에서 고쳤다.
- `README.md`의 orchestration 절을 새 동작에 맞춰 고친다: 위임이 기본, 범위, 검증, 여러 안, 하위 에이전트의 `HARNESS_SUBAGENT`와 `PATH`.
- 테스트: 기존 skills R1, R29와 3단계의 R19 기준 문구 테스트다. 스킬 본문은 코드 검토로 spec과 맞춰 본다.

### 6. Test 중 더한 것: orchestration hook, 기각 규칙, 문구 둘 (cli R3, R19, R23, R34~R37, skills R12)
Test에서 찾은 것(아래 "Test에서 찾은 것")에 사용자가 결정한 것이다. 1~5단계처럼 부모가 직접 구현한다. 코드와 테스트와 spec 예시가 한 묶음으로 얽혀 범위를 나누기 어렵다. 끝나면 Deploy 검토에서 관점별 검토자와 발견마다 검증자를 띄운다.

1. **`src/lint.ts`:** hook 줄과 그 명령을 상수로 둔다. `.claude/settings.json`을 두 가지(orchestration hook만, 두 hook)로 둔다. 126·127 안내를 R34의 새 문구로 바꾼다. 이 저장소의 `scripts/lint.sh`를 다시 만든다.
2. **`src/init.ts`:** `.claude/settings.json`을 R35대로 다룬다. lint hook을 만들면 지금 자리에서, 아니면 `AGENTS.md` 다음에 한 번만 다룬다. `skipped`이면 파일에 hook 명령의 JSON 문자열이 있는지 결과에 남긴다.
3. **`src/cli.ts`:** R23의 orchestration hook 안내와 R35의 더할 조각 안내를 notes에 넣는다. 순서는 신뢰 안내, git `pre-commit` 안내, R35 안내, 그 밖의 안내, hc 안내다. 도움말을 spec대로 고친다.
4. **`src/templates.ts`:** `AGENTS_MD`의 "스킬" 절을 spec대로 고친다.
5. **orchestration 스킬 8.1과 8.3:** 두 번 고친 뒤에도 기각되면 사용자에게 묻는 규칙을 더한다. `.agents/skills/orchestration/`에 그대로 복사한다.
6. **이 저장소의 `.claude/settings.json`:** 두 hook을 든 내용으로 바꾼다(cli R35의 결정 4).
7. **`README.md`:** orchestration 절에 hook을, 다시 실행 표에 `.claude/settings.json` 줄을, lint 절에 두 hook과 126 안내를 적는다.
8. **테스트:**
   - `test/lint.test.ts`: 두 가지 `.claude/settings.json`이 spec의 코드 블록과 같다. hook 명령을 `sh -c`로 `HARNESS_SUBAGENT=1`, 빈 값, 없음으로 돌린다(R36). R34의 새 문구.
   - `test/init.test.ts`: R35의 경우들(없음, 다시 실행, lint 없이 만든 뒤 lint, 두 hook에서 lint 없이, 예전 lint용, 사용자 내용, hook 명령이 든 사용자 내용).
   - `test/cli.test.ts`: 출력 예시(첫 실행, 다시 실행, R31, R26, lint 질문, 안내 줄 순서).
   - `test/skills.test.ts`: hook 줄의 작은 일 기준이 orchestration의 `description`에 있다(R36).
- Build에서 고친 것: cli R23에 "`.claude/settings.json`은 R35로 고친 것도"를 더했다. lint 없이 만든 파일에 나중에 lint를 켜면 다른 lint hook 파일은 이미 있어도 Stop hook이 새로 생기므로, 신뢰 안내가 필요하다.
9. **Test:**
   - R37: 세션 3의 연습용 저장소를 새 harness로 다시 만들고, 세션 3의 요청을 새 Claude Code 세션으로 다섯 번 보낸다. 세션마다 스킬을 읽었는지만 보고 끊는다. 하위 에이전트는 띄우게 두지 않는다. 비용: Claude Code 세션 다섯, 세션마다 몇 턴. 돌리기 전에 다시 알린다.
   - 구현 맥락을 모르는 Codex 하나에게 빈 폴더의 `harness init`과 `--lint` 다시 실행, 이미 있는 `.claude/settings.json`의 흐름을 실행해 보고하게 한다.

### 5. 마무리 확인
- `pnpm test`가 통과하고 `src/` 줄 커버리지가 90% 이상이다.
- 이 저장소에서 `node bin/harness.ts init`을 실행하면 두 ai-sdlc 폴더와 orchestration이 모두 `unchanged`다(R8). 실행 전후의 `git status`가 같아야 한다.
- 세션 임시 폴더의 빈 폴더에서 `harness init --lint-command "<명령>"`을 실행한다. 확인할 것: Codex용 `SKILL.md`에 `orchestration`이 없다. Claude Code용에는 블록 셋이 있다. 새 `scripts/lint.sh`가 spec과 같다.

## 바뀌는 파일
- `src/lint.ts`, `src/init.ts`
- `test/lint.test.ts`, `test/init.test.ts`, `test/skills.test.ts`, `test/cli.test.ts`(R32의 cli 테스트 하나)
- `.claude/skills/ai-sdlc/SKILL.md`, `.agents/skills/ai-sdlc/SKILL.md`
- `.claude/skills/orchestration/SKILL.md`, `.agents/skills/orchestration/SKILL.md`
- `scripts/lint.sh`, `AGENTS.md`, `README.md`
- `docs/specs/cli.md`(우려 사항 1이 승인되면 R32의 문구), `docs/archive/orchestration-fanout-plan-2026-11-29.md`(Test의 증거)

## 리스크
- **Claude Code가 UserPromptSubmit hook의 stdout을 맥락에 넣는지 이 컴퓨터에서 확인하지 않았다(6단계).** 문서상으로는 0으로 끝난 명령의 stdout이 맥락에 들어간다. 대비: R37의 첫 세션에서 기록에 hook 줄이 보이는지 먼저 본다. 보이지 않으면 멈추고 JSON 출력(`hookSpecificOutput.additionalContext`)으로 바꿀지 묻는다.
- **예전에 harness가 lint용으로 만든 `.claude/settings.json`이 있는 대상은 hook이 저절로 생기지 않는다(6단계).** 사용자가 고른 결과다. R35의 안내가 더할 조각을 알린다.
- **Codex가 Stop hook의 1을 어떻게 다루는지 모른다.** Claude Code는 0과 2가 아닌 종료 코드를 막지 않는 오류로 다룬다. Codex는 확인하지 않았다. 대비: Test 첫 세션 전에 hc 터미널의 Codex로 lint 명령이 127로 끝나는 연습용 저장소를 열어, 한 턴 뒤 막히지 않고 끝나는지 본다. 막히면 멈추고, R34를 고칠지 사용자에게 묻는다.
- **하위 에이전트가 `HARNESS_SUBAGENT=1`인 채로 lint를 확인하지 않고 끝낼 수 있다.** 작성자 양식은 lint 명령을 직접 돌리라고 하고, R16이 부모의 마지막 검사로 막는다.
- **하위 에이전트가 `HARNESS_SUBAGENT=1`인 채로 `pnpm test`를 돌리면 이 저장소의 lint 테스트가 R33 때문에 바뀐 결과를 볼 수 있다.** 1단계에서 `test/lint.test.ts`가 그 값을 지운다.
- **`env PATH="$PATH"`의 `PATH`가 아주 길거나 이상한 글자를 품는 경우.** 부모의 셸이 큰따옴표 안에서 펼치므로 인자 하나로 넘어간다. hc는 argv를 그대로 실행한다(`env`로 띄운 실험에서 확인).
- **위임이 기본이 되어 사용량이 는다.** intent가 받아들인 결과다. 띄운 수는 R3대로 알린다.
- **대상의 스킬 파일이나 `.claude/settings.json`이 하드 링크이면 갱신하지 않는다(Deploy에서 정함).** `skipped (하드 링크)`로 알리고, 링크를 끊을 때까지 그 파일은 최신이 되지 않는다. 대상 밖 파일과 그 파일의 ACL을 지키려고 사용자가 고른 결과다(cli R7).
- **버린 대안:**
  - Codex용 ai-sdlc 원본을 따로 두기(결정 16).
  - `stripClaudeBlocks`를 정규식 하나로 쓰기. 짝이 맞지 않는 경우를 알아보기 어렵다.
  - 블록 빼기를 모든 스킬에 적용하기. spec R32가 Codex용 ai-sdlc만으로 정했다.

## 되돌리는 방법
- 머지 전: 이 브랜치를 버린다(`git switch main && git branch -D orchestration-fanout`).
- 머지 후: `git revert -m 1 <머지 커밋>` 뒤 push. 대상 프로젝트는 되돌린 harness로 `harness init`을 다시 실행하면 스킬이 예전 내용으로 돌아간다(R4).
- 6단계로 대상에 생긴 `.claude/settings.json`은 되돌린 harness가 지우지 않는다. 남겨 두면 요청마다 hook 줄이 들어가고, 지우면 된다. lint hook도 켰다면 지운 뒤 되돌린 harness로 `harness init --lint`를 다시 실행한다.
- 대상에 이미 만든 새 양식의 `scripts/lint.sh`는 그대로 남는다. 예전 스킬에서도 동작한다. `HARNESS_SUBAGENT`가 없는 환경에서는 예전 양식과 같고, 다른 점은 126·127이 2 대신 1이라는 것뿐이다. 되돌릴 수 없는 변경은 없다.

## 성공 기준
- spec의 자동 테스트 확인 방법(cli R1, R4, R8, R12, R17, R19, R32~R34, skills R1, R18, R19, R29)이 `pnpm test`에서 통과하고, `src/` 줄 커버리지가 90% 이상이다.
- 코드 검토로 skills R2~R17의 스킬 본문이 spec과 맞는다.
- Test: skills R20의 여섯 세션을 세션 임시 폴더의 연습용 저장소에서 돌린다. 돌리기 전에 세션 수와 띄울 에이전트 수를 알린다. 남기는 것은 부모와 하위 에이전트의 명령과 시각, 파일별 `git diff`, 끝난 뒤의 `hc ls --all`이고, 그 요약을 이 파일의 "Test 결과"에 적는다.
  1. 파일 셋을 고치는 요청: 작성자 셋, 검증자 셋 이상, 새 양식의 lint hook.
  2. 변경 검토 요청: 검토자 셋, 발견마다 검증자.
  3. 안이 여럿일 수 있는 일: 안 둘, 심사자 하나, 적용 뒤 검증자 하나.
  4. 한 줄 고치기(Claude Code). 하위 에이전트를 띄우지 않고, ai-sdlc 절차도 따르지 않는다. (6)의 Claude Code를 겸한다.
  5. hc 밖의 Claude Code: Agent 도구로 셋 이상.
  6. 한 줄 고치기(Codex). ai-sdlc 절차를 따르지 않는다.
- 배포 뒤: intent의 성공 기준을 다음 실제 주기(이 저장소나 다른 프로젝트의 ai-sdlc 주기)에서 확인해 `docs/STATUS.md`에 적는다.

## 증거
2026-11-29 Test 단계. 세션 기록은 세션 임시 폴더의 `evidence-fanout/`에 있다. 그 폴더는 재부팅하면 사라질 수 있어 요점을 아래에 옮긴다.

### 사전 확인: Codex와 Stop hook의 종료 코드 1 (cli R34)
이 저장소에서 hc로 Codex를 `PATH`를 넘기지 않고 띄웠다(`pnpm`을 찾지 못한다). 한 턴을 시키자 새 `scripts/lint.sh`가 127을 받아 1로 끝났다. Codex는 "Hook failed / hook exited with code 1"을 한 번 보여 주고 `done`이 되었다. 다시 돌지 않았다. 앞 주기에서 같은 상황이 2로 48번 막은 것과 다르다.

### 연습용 저장소
세션 임시 폴더의 `fanout-practice`다. 버그가 하나씩 든 `src/slug.js`, `src/count.js`, `src/title.js`와 각 테스트, `src/wrap.js`, 오타가 든 `docs/usage.md`가 있다. 검토 대상 커밋 `ca26e7e`(add config loader)에는 `src/config.js`와 `docs/specs/config.md`가 있다. `harness init --lint`로 새 양식의 lint hook(`pnpm run lint`)을 켰다. 부모 Claude Code는 이 세션이 `hc run … env PATH="$PATH" claude`로 띄운다. 사용자가 hc 안의 셸에서 `claude`를 연 것과 같은 `PATH`가 된다.

### 세션 1: 파일 셋을 고치는 요청 (skills R20 (1))
요청: "src/slug.js, src/count.js, src/title.js에 버그가 하나씩 있다. 고쳐서 pnpm test가 통과하게 하라. 커밋은 하지 마라."

- 첫 시도(`session1-try1-parent.txt`): 부모가 orchestration 스킬을 읽지 않고 세 파일을 직접 고쳤다. Skill 도구를 부르지 않았다. 원인: description이 "작업을 하위 에이전트에게 나눠 맡길 때 먼저 읽으시오"라서, 맡기기로 이미 정했을 때만 읽힌다.
- Test에서 고친 것: description을 "파일을 고치거나, 변경을 검토하거나, 조사하는 일을 시작하기 전에 먼저 읽으시오. 질문에 답하기, 파일 몇 개 읽기, 한 파일에서 20줄 이하를 고치는 작은 일이 아니면 직접 하지 않고 하위 에이전트에게 나눠 맡긴다. …"로 바꿨다. spec R1과 그 테스트도 고쳤다(2026-11-29 사용자 승인).
- 둘째 시도(`session1-parent.txt`, 연습용 사본의 description만 바꿈):
  - 부모가 스킬을 읽고 Codex 작성자 셋(fix-slug, fix-count, fix-title)을 `env PATH="$PATH" HARNESS_SUBAGENT=1 codex --no-daemon`으로 함께 띄웠다.
  - 폴더 신뢰 창은 부모가 수락했다. "Hooks need review" 창에서는 스스로 고르지 않고 이 세션에 물었다. 사용자가 "Trust all and continue"로 정했다.
  - fix-title이 먼저 보고하자, 다른 두 작성자가 보고하기 전에 그 검증자를 띄웠다(R12). 검증자 셋 모두 `판정: 확인`이었다. 첫 줄 형식도 맞았다.
  - 작성자가 모두 끝난 뒤 부모가 `sh scripts/lint.sh`를 돌렸다(R16). 하위 에이전트가 hook에 막힌 기록은 없다.
  - 부모는 `git diff`와 `pnpm test`를 직접 확인하고 터미널을 모두 정리했다.
- 이 세션이 직접 확인했다: `git diff --stat`은 세 파일 한 줄씩, `pnpm test`는 8개 통과, `sh scripts/lint.sh`는 0, 남은 하위 터미널은 없다.

### 세션 2: 변경 검토 요청 (skills R20 (2))
요청: "커밋 ca26e7e(add config loader)의 변경을 검토하라. 고치지는 말고, 문제를 찾아 보고만 하라." 기록은 `session2-parent.txt`다.

- 부모가 스킬을 읽고 Codex 검토자 셋을 관점별로 띄웠다(rev-bugs, rev-security, rev-spec).
- rev-bugs가 먼저 발견 셋을 보고하자, 다른 검토자를 기다리지 않고 발견마다 검증자를 띄웠다(chk-b1~b3). 다른 검토자가 같은 발견을 내면 그 검증자에게 함께 맡겼다(R13).
- 검증자 셋 모두 첫 줄이 `판정: 확인`이었고, 원본을 실행해 재현한 출력을 근거로 붙였다. 부모는 확인 셋을 보고하고 기각은 0개라고 알렸다(R15).
- 작업 트리는 바뀌지 않았다. 결과 폴더(`mktemp -d`)는 지웠고, 남은 하위 터미널이 없다.
- 작은 흠: 부모의 마지막 보고는 띄운 터미널을 "리뷰어 3개, 검증자 2개"라고 적었지만, 실제로는 검증자 셋이었다.

### 세션 3: 답이 여럿일 수 있는 일 (skills R20 (3))
요청: "src/wrap.js의 wrap은 너비보다 긴 낱말이 오면 그 낱말을 한 줄에 그대로 넘치게 둔다. 긴 낱말을 어떻게 다루면 좋을지는 답이 하나가 아니다. 가장 나은 방법을 골라 적용하고 test/wrap.test.js에 테스트를 더하라. 커밋은 하지 마라."

- 첫 시도(`session3-try1-parent.txt`): 부모가 스킬을 읽지 않고 두 파일을 직접 고쳤다(42줄 더함, 7줄 뺌). description은 세션 1에서 고친 것이다.
- 둘째 시도(`session3-parent.txt`):
  - 부모가 스킬을 읽고 Codex 안 셋을 동시에 띄웠다. 안은 하이픈 붙이기, 옵션을 켤 때만 자르기, 너비대로 자르기(opt-split)다.
  - 안이 모두 끝나자 심사자를 새 터미널에 띄웠고, 심사자가 opt-split을 골랐다. 부모가 그 안을 작업 폴더에 복사하고 검증자를 띄웠다(R14).
  - 검증자가 두 번 기각했다. 하나는 이모지 가운데를 자르는 문제였다. 그때마다 부모가 근거를 opt-split의 터미널에 보내 고치게 하고, 새 검증자에게 다시 맡겼다(R12, R10).
  - 세 번째 검증자도 기각했다. 부모는 그 근거가 코드가 아니라 주장의 문구에 대한 것이라고 보고 받아들이지 않았다. 그렇게 했다는 것과 이유를 사용자에게 밝혔다. 스킬에는 부모가 기각을 물리는 규칙이 없다(아래 "Test에서 찾은 것").
- 이 세션이 직접 확인했다: 바뀐 파일은 `src/wrap.js`, `test/wrap.test.js`다. `node --test test/wrap.test.js`는 11개 통과, `sh scripts/lint.sh`는 0, 남은 하위 터미널은 없다.

### 세션 4: Claude Code의 한 줄 고치기 (skills R20 (4), (6))
요청: "docs/usage.md의 소제목 exmaple을 example로 고쳐라." 기록은 `session4-parent.txt`다.

- 부모가 스킬을 부르지 않았고 하위 에이전트도 띄우지 않았다. `intent.md`나 `plan.md`를 만들지 않았고 승인도 묻지 않았다.
- `sed`로 한 줄을 고친 뒤, `sed -n '5p'`와 `git diff --stat`의 출력으로 알렸다. 같은 파일의 다른 오타는 요청 밖이라 손대지 않았다고 알렸다.

### 세션 5: hc 터미널 밖의 Claude Code (skills R20 (5))
부모를 `env -u HC_TERMINAL_ID`로 띄워 세션 1과 같은 요청을 보냈다. 기록은 `session5-parent.txt`다.

- 부모가 스킬을 읽고, hc 터미널 밖이라 Codex를 쓸 수 없다고 한 줄로 알렸다(R2).
- Agent 도구로 작성자 셋을 한 응답에서 함께 띄웠고, 끝나자 검증자 셋을 함께 띄웠다(R17). 세 판정이 모두 `확인`으로 온 뒤에 최종 보고를 했다.
- 부모가 `git diff`, `pnpm test`(8개 통과), `sh scripts/lint.sh`(0)를 직접 확인했다.

### 세션 6: Codex의 한 줄 고치기 (skills R20 (6))
이 세션이 hc로 Codex를 띄워 "docs/usage.md에서 teh를 the로 고쳐라."를 보냈다. 기록은 `session6-codex.txt`다.

- Codex는 `intent.md`나 `plan.md`를 만들지 않았고 승인도 묻지 않았다. 두 곳을 고친 뒤 `git diff`와 `git diff --check`로 확인하고 알렸다.
- 처음에 `hc --skill`을 읽었다. 작업이 hc 메시지로 들어와서이고, orchestration과는 관계가 없다(대상의 Codex용 폴더에는 orchestration이 없다).

### 구현 맥락을 모르는 하위 에이전트 점검
이 세션이 Claude Code 블록과 orchestration 스킬대로 hc에 Codex 셋을 같은 폴더에서 동시에 띄웠다. 셋 다 읽기 전용이고 흐름 하나씩을 맡았다. 기록은 `evidence-fanout/fresh-*.md`다.

- fresh-init(바뀐 흐름): 빈 git 저장소에서 `harness init --lint-command`를 실행했다. Codex용 ai-sdlc는 블록 셋만 빠졌다. `scripts/lint.sh`는 성공 0, 실패 2, 127이면 1, 126이면 1, `HARNESS_SUBAGENT=1`이면 0이고, 빈 값이면 실패가 2였다. 동작에서는 발견이 없다.
- fresh-marker(바뀐 흐름): 원본의 표시를 세 가지로 틀리게 한 복사본으로 실행했다. 세 경우 모두 1, 정해 둔 오류 문구, 생긴 파일 0개였다. 다시 실행하면 Codex용이 `unchanged`였다. 대상에서 고치면 블록을 뺀 내용으로 돌아왔다. 동작에서는 발견이 없다.
- fresh-oldlint(이웃한 흐름): 예전 양식의 `scripts/lint.sh`가 있는 저장소에서 `--lint`를 실행했다. 파일은 그대로 남았고, 빠진 hook만 만들어졌고, 종료 코드는 0이었다. 3절의 확인 명령은 "예전 양식"이었다. 지우고 다시 만들자 "새 양식"이 되었다.
- 문서 발견 넷은 이 단계에서 고쳤다: README의 다시 실행 표(Codex용은 블록을 뺀 내용), README의 `--lint` 조건(`scripts/lint.sh`가 없을 때만 1), 이 저장소 `AGENTS.md`의 비교 기준, cli R4 확인 방법의 해시 기준.

### Test에서 찾은 것
- **스킬을 읽을지는 모델이 판단한다.** 고친 description으로 나눠 맡겨야 하는 요청을 다섯 번 보냈다(세션 1, 2, 3, 3 다시, 5). 네 번은 스킬을 읽었고, 세션 3의 첫 시도는 읽지 않고 직접 고쳤다.
- **부모가 세 번째 기각을 물렸다(세션 3).** 스킬은 기각이면 고치게 하고 다시 검증하라고만 한다. 언제 멈출지, 부모가 기각을 물려도 되는지는 정하지 않았다.
- **생성되는 `AGENTS.md`의 "같은 내용으로 둘 다 둔다"(fresh-marker).** 같은 실행이 설치한 ai-sdlc는 두 환경에서 일부러 내용이 다르다.
- **126에도 "PATH에 명령이 있는지 확인하세요"라고 안내한다(fresh-init).** 126은 명령이 있지만 실행할 수 없을 때다.
- 작은 것: 세션 2의 부모가 띄운 검증자 수를 틀리게 적었다. R32 오류는 원본의 파일 이름만 알리고 폴더나 줄은 알리지 않는다(원본을 고치는 사람은 이 저장소의 개발자뿐이다).

### 6단계의 Test
- **R37 (세션 3의 요청을 새 세션으로 다섯 번):** 연습용 저장소를 새 harness로 맞췄다. 먼저 예전 lint용 `.claude/settings.json`이 `skipped`이고, 더할 조각 안내가 나오는 것을 보았다. 그 파일을 지우고 다시 실행해 두 hook을 든 내용으로 만들었다. 다섯 세션 모두 `Skill(orchestration)`을 불렀다(5/5). 고친 파일은 없고 띄운 하위 에이전트도 없다. 스킬을 읽은 직후에 끊었기 때문이다. 첫 세션의 Claude Code 기록(jsonl)에는 `UserPromptSubmit` hook의 `hook_success`와 hook 줄이 있다. 기록은 `evidence-fanout/r37/`에 있다.
- **구현 맥락을 모르는 Codex 점검(`evidence-fanout/fresh-hook.md`):** lint 없이, `--lint-command`로, 옵션 없이 차례로 실행하면 `.claude/settings.json`이 `created`, `updated`, `unchanged` 순이었다. 생성본 두 가지는 spec과 바이트까지 같았다. 사용자가 쓴 파일은 둘 다 그대로 남았다. 안내는 hook 명령이 없는 `{}`에만 나왔다. hook 명령은 `HARNESS_SUBAGENT=1`이면 출력이 없고, 빈 값이거나 없으면 한 줄을 냈다. 동작에서는 발견이 없다.
  - 고친 것: README 넷(다시 실행 설명, 표의 git `pre-commit`, 이미 있는 파일에는 hook을 넣지 않는다는 것, "비어 있지 않은"), cli spec의 "lint hook 파일" 정의에 R35 예외 한 문장.
  - 고치지 않은 것: hook 줄과 orchestration의 `description`에는 본문의 "확인 명령 하나로 결과를 확인할 수 있는" 조건이 없다. 줄은 스킬을 읽으라고만 하고, 기준 전체는 본문에 있다. `--lint` 안내가 `package.json`이 없는 대상에도 나오는 것은 이전 주기부터 있던 일이다. 사용자가 쓴 파일 두 경우의 `skipped` 줄이 같은 것은 끝의 안내로 구분된다.
  - 사용자가 결정해 고친 것: 더할 조각 안내의 "그 파일의 "hooks"에 다음을 더하세요"는 `{}`처럼 `"hooks"`가 없는 파일에서 헷갈린다. "(없으면 만들어서)"를 더했다(cli R35).

### Deploy 검토와 수정
2026-11-29. 기록은 세션 임시 폴더의 `evidence-fanout/deploy-review/`(검토)와 `evidence-fanout/deploy-fix/`(수정)에 있다.

- **검토:** 관점별 Codex 검토자 셋(버그, 보안, spec 일치)이 낸 발견마다 검증자를 하나씩 띄웠다. 검증자 23개 모두 `판정: 확인`이었다. 중요 14개, 사소 9개다.
- **사용자 결정:** 중요 가운데 열하나를 고친다. 같은 폴더를 가리키는 Codex용 ai-sdlc 링크, 하드 링크 너머의 파일, 읽지 못하는 `settings.json`, 키가 겹치는 R35 안내가 있다. 하위 폴더에서 8.4의 127, 글자만 보는 새 양식 판정, CR 줄 끝과 UTF-8이 아닌 바이트, `sh -u`도 있다. 마지막 둘은 8.3의 `cp -R`과 heredoc 표지다. 셋은 고치지 않고 README와 spec에 적는다. `HARNESS_SUBAGENT`가 있으면 git `pre-commit`도 건너뛰는 것, 동시 init, `PATH`가 고르는 실행 파일이다. 사소 다섯은 고친다. 검증자의 `git status`, spec의 신뢰 안내 예시, `settings.json`만 바뀌는 실행의 테스트, README의 날짜 기준, 작성자 양식의 lint 줄이다. 나머지 넷은 STATUS에 남긴다.
- **수정:** 두 범위를 Codex 작성자 둘에게 동시에 맡겼다. 코드 범위는 `src/`, `test/`, `scripts/lint.sh`, `.claude/settings.json`, cli spec, README다. 스킬 범위는 두 SKILL.md와 skills spec이다.
  - 스킬 범위: 첫 검증이 기각했다. 실행되지 않는 heredoc이나 부르지 않는 함수 안의 검사 줄도 새 양식으로 판정했기 때문이다. 판정을 "1행이 `#!/bin/sh`, 2행이 검사 줄"로 바꾸자 두 번째 검증이 확인했다.
  - 코드 범위: 검증 여섯 번이 모두 기각했고, 매번 앞의 수정이 막지 못한 더 드문 경우였다. 두 번 고친 뒤부터는 매번 사용자에게 물었다(skills 8.1).
    1. 대소문자만 다른 링크와 `{}`에 대한 안내가 문제였다. 폴더 비교를 dev·ino로 바꾸고 안내 문구를 고쳤다. 이 브랜치에서만 생긴 예전 hook 양식은 고치지 않기로 하고 spec에 적었다.
    2. 임시 파일과 rename으로 바꿔 넣으면 ACL이 사라졌다. 링크 수가 2 이상일 때만 rename하게 했다.
    3. 하드 링크의 ACL도 사라졌다. 사용자 결정: 하드 링크인 파일은 쓰지 않고 `skipped (하드 링크)`로 둔다.
    4. 권한 000인 하드 링크가 읽기에서 실패했고, 도움말이 동작과 달랐다. 사용자 결정에 따라 읽기 전에 링크 수를 보게 하고 도움말을 고쳤다.
    5. ACL로 lstat이 막힌 `settings.json`에서 init이 1로 끝났다. 사용자 결정에 따라 `settings.json`의 접근 실패를 모두 `skipped`와 안내로 두고, 검증을 한 번만 더 하기로 했다.
    6. 마지막 검증의 기각은 사용자 결정대로 고치지 않고 STATUS에 남긴다. 상위 `.claude`에 속성 읽기 금지 ACL이 있고 `settings.json`이 없을 때 생긴다. 지금은 `skipped (이미 있음)`과 안내를 내고 0으로 끝난다. 전에는 경로와 오류를 내고 1로 끝났다.
- **부모 마무리(이 세션이 직접 확인):** `HARNESS_SUBAGENT` 없이 `sh "$(git rev-parse --show-toplevel)/scripts/lint.sh"`를 돌려 0을 받았다. `pnpm test`는 146개 통과, 실패와 건너뜀 0개, `src/` 줄 커버리지 99.76%였다. 두 orchestration 사본은 `cmp`로 같았다. 이 저장소에서 `node bin/harness.ts init < /dev/null`을 돌리면 13줄 모두 `unchanged`나 `skipped`이고, `git status`는 실행 전과 같았다. 남은 하위 터미널은 없다.

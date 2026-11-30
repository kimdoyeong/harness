# Intent: orchestration 스킬의 공격적 위임
Author: Doyeong Kim (저장소 소유자). Status: approved (2026-11-29). 처음 승인한 뒤 Design 중 사용자의 요청으로 "ai-sdlc의 작은 일"을 더해 다시 승인받았다(2026-11-29). Test 중 사용자의 결정으로 "스킬을 읽게 하는 hook"과 "기각이 되풀이될 때"를 더했다(2026-11-29, 같은 날 다시 승인).

## Problem
orchestration 스킬이 하위 에이전트를 아껴 쓴다.

- 요청: "orchestration-skill update: claude code의 dynamic workflow같이 공격적인 서브에이전트 스폰 필요"
- 지금 스킬(1절, `docs/specs/skills.md` R3)은 작업을 서로 독립인 부분으로 나눌 수 있거나 떨어진 검토가 필요할 때만 띄운다. 그 밖의 일은 부모가 직접 한다. 단계(phase)를 엮는 방법, 결과마다 따로 검증하는 방법, 여러 안을 비교해 고르는 방법은 스킬에 없다.
- 모든 하위 에이전트가 부모와 같은 폴더에서 일한다. lint hook(`scripts/lint.sh`)이 있으면 파일을 고치는 하위 에이전트는 한 번에 하나만 띄운다(skills R4). 그래서 이 저장소처럼 hook을 켠 곳에서는 파일을 고치는 위임이 차례로만 돈다. 이 규칙은 지난 주기 Deploy 검토에서 더했다. 이유는 hook이 폴더 전체를 lint해서 옆 하위 에이전트가 고치는 중인 파일에 막히기 때문이다.
- `ai-sdlc` 스킬의 "작은 변경"은 Plan과 Design만 건너뛰고, 승인, Deploy 검토, `STATUS.md` 갱신은 그대로 따른다. 질문에 답하거나 한 줄을 고치는 일에도 이 절차가 걸린다.
- `ai-sdlc` 스킬은 하위 에이전트를 쓰는 지점(Build의 병렬 작업, Test의 "끝난 뒤 한 번 더", Deploy의 검토)이 있지만 orchestration을 가리키지 않는다.
- 비교 대상인 Claude Code의 dynamic workflow(Workflow 도구)는 여러 에이전트를 단계로 엮어 동시에 띄운다. 관점별로 검토하고, 발견마다 검증 에이전트를 둔다. 이 Claude Code에서 Workflow 도구는 사용자가 직접 요청했을 때만 쓰게 되어 있어, 스킬이 스스로 부를 수 없다.

## Proposed outcome
orchestration 스킬을 읽은 Claude Code가 dynamic workflow처럼 하위 에이전트를 적극적으로 띄운다. 일을 범위로 나눠 동시에 맡기고, 단계로 엮고, 결과를 다른 에이전트가 검증하게 한다.

인터뷰에서 고른 답(2026-11-29):
- **위임이 기본:** 작은 일이 아니면 부모가 직접 하지 않고 하위 에이전트에게 맡긴다.
- **단계 파이프라인과 검증:** 나눠 만들고, 각 결과나 발견마다 다른 에이전트가 반대 입장에서 검증한다.
- **관점별 동시 조사·검토:** 조사나 검토를 관점(예: 버그, 보안, spec 일치)마다 따로 띄워 동시에 돌린다.
- **같은 일을 여러 안으로:** 어려운 일은 여러 에이전트가 따로 만들고, 비교하거나 심사 에이전트가 골라 가장 나은 것을 쓴다.
- **규모:** 상한을 두지 않고 부모가 정한다. 띄운 뒤 몇 개를, 무슨 범위로 띄웠는지 알린다(지금과 같다).
- **동시 수정:** 하위 에이전트마다 겹치지 않는 범위(파일·폴더)를 긋고, 같은 폴더에서 동시에 돌린다. 사용자의 말: "국경 긋는 것 처럼 범위를 그으면 안되나?" lint hook이 범위 밖의 오류로 막지 않게 하는 방법은 Design에서 정한다. 범위를 긋기 어려운 일(같은 파일을 여러 에이전트가 고쳐야 하는 일)은 차례로 맡긴다. worktree는 쓰지 않는다.
- **hc가 없을 때:** Claude Code의 Agent 도구로 같은 방식(위임 기본, 단계, 검증, 여러 안)을 따른다.
- **ai-sdlc:** Claude Code용 `ai-sdlc` 스킬의 Build, Test, Deploy에 orchestration으로 나눠 맡기라는 줄을 더한다. Codex용에는 넣지 않는다. 사용자의 말: "codex에는 넣지 않는다."
- **스킬을 읽게 하는 hook (Test 중 추가):** 고친 description으로 나눠 맡겨야 하는 요청을 다섯 번 보냈더니 한 번은 스킬을 읽지 않고 직접 고쳤다. 스킬을 읽을지는 모델이 판단하기 때문이다. `harness init`이 orchestration과 함께 Claude Code의 UserPromptSubmit hook을 만들어, 요청마다 작은 일이 아니면 orchestration을 먼저 읽으라는 줄을 넣는다. lint hook을 켜지 않아도 만든다. 대상에 `.claude/settings.json`이 이미 있으면 건드리지 않고 안내한다. 사용자의 답(2026-11-29): "이번에 hook까지 더함", "orchestration과 함께 항상", "건드리지 않고 안내".
- **기각이 되풀이될 때 (Test 중 추가):** 같은 결과를 두 번 고친 뒤에도 검증자가 기각하면 부모는 더 고치게 하지 않고, 남은 기각의 근거를 사용자에게 보고해 정하게 한다. 부모가 기각을 스스로 물리지 않는다. 사용자의 답(2026-11-29): "두 번이면 사용자에게".
- **ai-sdlc의 작은 일:** orchestration이 직접 하는 작은 일에는 ai-sdlc도 적용하지 않는다. 단계, 승인, 산출물 없이 바로 한다. Claude Code용과 Codex용 모두다. 사용자의 말(Design 중, 2026-11-29): "ai-sdlc도 작은 일에 대해선 적용하지 않도록 수정좀"

**성공 기준:**

- hc 터미널 안의 Claude Code에 서로 독립인 파일 셋 이상을 고치는 요청을 하면, 범위를 나눠 셋 이상을 같은 폴더에서 동시에 띄운다. lint hook을 실제로 켠 연습용 저장소에서도 하위 에이전트가 서로의 파일 때문에 막히지 않고 끝나며, 저마다 자기 범위 밖의 파일을 고치지 않는다. 확인: 세션 기록(띄운 시각이 겹친다), 파일별 `git diff`, hook이 막은 기록.
- 같은 Claude Code에 변경의 검토를 요청하면, 관점별 검토 에이전트 둘 이상과 발견마다 검증 에이전트를 띄우고, 검증을 통과한 것만 보고한다. 확인: 세션 기록.
- 답이 여럿일 수 있는 어려운 일을 요청하면, 둘 이상의 안을 따로 만들게 하고 비교하거나 심사해 하나를 고른다. 확인: 세션 기록.
- 한 줄 고치기 같은 작은 일은 띄우지 않고 부모가 직접 한다. 확인: 세션 기록.
- hc 터미널 밖(`$HC_TERMINAL_ID` 없음)의 Claude Code는 첫째 기준과 같은 요청에 Agent 도구로 셋 이상을 동시에 맡긴다. 확인: 세션 기록.
- Claude Code용 `ai-sdlc`(이 저장소와 대상의 `.claude/skills/ai-sdlc/`)의 Build, Test, Deploy에 orchestration을 가리키는 줄이 있고, Codex용(`.agents/skills/ai-sdlc/`)에는 없다. 확인: 빈 폴더에서 `harness init`을 실행한 뒤 두 폴더를 비교하는 자동 테스트, 코드 검토.
- `harness init`을 실행한 연습용 저장소에서 한 줄 고치기를 요청하면, Claude Code와 Codex 모두 `intent.md`나 `plan.md`를 만들지 않고 계획 승인을 묻지 않고 고친 뒤 확인 명령의 출력으로 알린다. 확인: 세션 기록. 두 ai-sdlc 모두에 작은 일의 절이 있다: 자동 테스트.
- hook을 둔 연습용 저장소에서, 세션 3의 첫 시도처럼 스킬을 읽지 않았던 요청을 다섯 번 새 세션으로 보내면 다섯 번 모두 orchestration을 읽고 시작한다. hc가 띄운 하위 Claude Code(`HARNESS_SUBAGENT` 있음)에는 그 줄이 들어가지 않는다. 확인: 세션 기록, hook 명령을 직접 돌리는 자동 테스트.
- 같은 결과가 두 번 고친 뒤에도 기각되면 부모가 사용자에게 묻는다는 규칙이 orchestration 8.1에 있다. 확인: 코드 검토.
- 지금까지의 동작(`harness init`의 설치와 출력, hc 안내, R31)은 그대로다. 다만 `.claude/settings.json`은 lint hook을 켜지 않아도 만든다. 확인: `pnpm test`.

## Affected users and systems
- 쓰는 사람: `harness init`을 실행하는 본인. 스킬을 읽는 것은 대상 프로젝트의 Claude Code이고, `ai-sdlc`는 Codex도 읽는다.
- 바뀌는 것: `.claude/skills/orchestration/SKILL.md`와 사본, Claude Code용 `ai-sdlc`, 두 `ai-sdlc`의 작은 일 절, `docs/specs/skills.md`, `README.md`.
- Claude Code용과 Codex용 `ai-sdlc`가 달라지므로 함께 바뀌는 것: `harness init`의 `ai-sdlc` 설치(지금은 원본 하나를 두 곳에 같은 내용으로 쓴다, `docs/specs/cli.md` R1), 이 저장소의 사본 규칙(R12, `AGENTS.md`의 "스킬" 절), `src/init.ts`, 테스트, `docs/specs/cli.md`.
- lint hook을 푸는 방법에 따라 더 바뀔 수 있는 것: `scripts/lint.sh` 양식(`src/lint.ts`), `docs/specs/cli.md`, 이 저장소의 `scripts/lint.sh`.
- 외부 도구: hc, Codex CLI, Claude Code. 하위 에이전트가 늘어 사용량이 는다.

## Constraints
- worktree를 쓰지 않는다.
- Codex용 `ai-sdlc`에는 orchestration 이야기를 넣지 않는다. 작은 일의 절은 orchestration을 말하지 않으므로 Codex용에도 넣는다.
- Workflow 도구를 스킬이 스스로 부르게 하지 않는다.
- 지난 주기에 정한 것 중 이번 답과 부딪히지 않는 것은 그대로 둔다. Codex를 먼저 쓴다. 하위 에이전트는 사용자 설정을 그대로 쓴다. 하위 에이전트는 커밋하지 않는다. 부모가 결과를 직접 확인한다. 대상의 Codex용 폴더에는 orchestration을 설치하지 않는다.
- 실제 세션으로 확인하는 일은 하위 에이전트를 많이 띄워 비용이 크다. 돌리기 전에 세션 수와 띄울 에이전트 수를 알린다.

## Open questions
Design에서 정할 것:

1. lint hook이 범위 밖의 오류로 막지 않게 하는 방법. 후보: 하위 에이전트에서는 hook을 건너뛰고 부모가 모두 끝난 뒤 한 번 검사하기, hook이 자기 범위의 파일만 검사하기, 범위 밖의 오류만 있으면 막지 않기. `harness init`은 이미 있는 `scripts/lint.sh`를 고치지 않으므로, 양식을 바꾸면 이미 hook을 켠 프로젝트에는 적용되지 않는다. 그때 어떻게 할지.
2. 부모가 직접 할 "작은 일"의 기준.
3. "같은 일을 여러 안으로"는 같은 파일을 고치게 된다. worktree 없이 어떻게 할지. 예: 각 안은 작업 폴더를 고치지 않고 패치나 설계 글을 임시 폴더에 내고, 고른 안만 적용하기.
4. 검증 에이전트의 판정을 어떤 양식으로 받고, 무엇을 통과로 볼지.
5. 단계가 이어지면 hc 터미널이 많이 쌓인다. 단계마다 정리할지, 다음 단계에 다시 쓸지.
6. Claude Code용과 Codex용 `ai-sdlc`를 어떻게 다르게 만들지. 지금은 원본 `.claude/skills/ai-sdlc/` 하나를 대상의 두 곳에 같은 내용으로 쓰고(cli R1), 이 저장소의 `.agents/skills/ai-sdlc/`가 원본과 다르면 `pnpm test`가 실패한다(R12). 후보: Codex용 원본을 따로 두기, 설치할 때 Claude Code 전용 줄을 빼기.

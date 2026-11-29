# Intent: orchestration 스킬
Author: Doyeong Kim (저장소 소유자). Status: approved (2026-11-29).

## Problem
하위 에이전트에게 작업을 나눠 맡기는 절차가 스킬로 없다. 지금 harness가 주는 스킬은 `ai-sdlc` 하나이고, `harness init`도 그것만 설치한다(`src/init.ts`의 `SKILL_DESTS`).

- 요청: "orchestration 스킬을 추가하고, harness cli가 설치하도록 하시오"
- 조건: "Claude Code에만 설치하시오", "오케스트레이션 시에 hc (herdr-core)를 사용하도록 하시오"
- `ai-sdlc` 스킬에는 하위 에이전트를 쓰는 지점이 있지만(Build의 병렬 작업, Test의 "구현한 맥락을 모르는 하위 에이전트" 점검), 어떻게 띄우고 기다리고 결과를 모을지는 정하지 않는다.

## Proposed outcome
`harness init`으로 준비한 프로젝트의 Claude Code가 orchestration 스킬을 읽고, 작업을 나눠 hc 터미널의 하위 에이전트에게 맡기고, 끝나기를 기다려 결과를 확인하고, 띄운 터미널을 정리한다.

인터뷰에서 고른 답:

- 스킬의 용도: 범용 위임 절차다. 작업 범위 나누기, 하위 에이전트 띄우기, 기다리기, 결과 확인, 정리를 정한다. `ai-sdlc`와는 따로 쓰는 스킬이며 이번에 `ai-sdlc`를 고치지 않는다.
- 하위 에이전트: Codex를 먼저 쓴다(사용자의 말: "codex 우선"). Codex를 쓸 수 없으면(명령이 없거나 실행에 실패하면) Claude Code를 띄운다.
- hc를 쓸 수 없을 때(hc가 설치돼 있지 않거나, Claude Code가 hc 터미널 밖에서 돌아 `$HC_TERMINAL_ID`가 없을 때): Claude Code의 내장 하위 에이전트(Agent 도구)로 대신 위임한다. 이때는 Codex를 쓸 수 없다.
- 설치: `harness init`이 항상 설치한다. `ai-sdlc`처럼 다시 실행하면 저장소 내용으로 덮어쓴다. 2026-11-29 Deploy 검토 뒤 사용자가 예외를 정했다: 대상에 harness가 설치하지 않은 같은 이름의 스킬이 있으면 건드리지 않는다(`docs/specs/cli.md`의 R31). 이유: 사용자가 직접 만든 스킬을 묻지 않고 덮어썼다.
- hc 확인: `harness init`은 스킬을 그대로 설치하고, hc가 `PATH`에 없으면 출력 끝에 안내 한 줄을 쓴다. 종료 코드는 바뀌지 않는다.

**성공 기준:**

- 빈 폴더에서 `harness init`을 실행하면 `.claude/skills/orchestration/`에 스킬이 생기고 `.agents/skills/orchestration/`은 생기지 않는다. 다시 실행하면 대상에서 고친 orchestration 스킬 파일이 저장소 내용으로 돌아온다. 확인: 자동 테스트.
- hc가 `PATH`에 없는 환경에서 `harness init`을 실행하면 안내 한 줄이 나오고 종료 코드가 0이다. 확인: `PATH`에서 hc를 뺀 자동 테스트.
- hc 터미널 안에서 연 Claude Code 세션에 서로 독립인 작업 두 개를 맡기면, 스킬에 따라 hc로 Codex 하위 에이전트 두 개를 띄우고, hc로 기다리고, 각 결과를 읽어 보고하고, 띄운 터미널을 정리한다. 확인: 실제 세션 기록과 끝난 뒤의 `hc ls --all`.
- `codex`를 찾을 수 없는 환경에서는 같은 요청에 Claude Code 하위 에이전트를 띄운다. 확인: 실제 세션 기록.
- hc 터미널 밖(`$HC_TERMINAL_ID` 없음)에서 연 Claude Code 세션은 같은 요청에 내장 Agent 도구로 위임한다. 확인: 실제 세션 기록.
- 이 저장소의 `.claude/skills/orchestration/`과 `.agents/skills/orchestration/`의 내용이 다르면 `pnpm test`가 실패한다. 확인: 자동 테스트.

## Affected users and systems
- 쓰는 사람: `harness init`을 실행하는 본인. 스킬을 읽는 것은 대상 프로젝트의 Claude Code다.
- 바뀌는 것: `harness init`의 동작과 출력(`docs/specs/cli.md`), `README.md`, 테스트. 새 스킬 파일이 생긴다.
- 이 저장소: 스킬 원본을 `.claude/skills/orchestration/`에 두고, 사본을 `.agents/skills/orchestration/`에도 둔다(사용자의 말: "둘 다 두자 그냥."). 대상 프로젝트에는 `.claude/`에만 설치한다.
- 외부 도구: hc(herdr-core, 이 컴퓨터에는 0.1.22), Codex CLI, Claude Code. 모두 사용자의 컴퓨터에 따로 설치된 것이고, harness가 설치하지 않는다.

## Constraints
- 대상의 `.agents/skills/`(Codex)에는 orchestration 스킬을 설치하지 않는다.
- hc가 있으면 오케스트레이션은 hc로 한다. 내장 Agent 도구는 hc를 쓸 수 없을 때만 쓴다.
- `harness init`은 hc나 Codex를 설치하지 않고 네트워크를 쓰지 않는다(`docs/specs/cli.md` R7).
- 지금의 동작(`ai-sdlc` 설치, docs 뼈대, `AGENTS.md`, lint hook)은 그대로 둔다.
- 실제 에이전트 세션으로 확인하는 일은 비용이 든다. 돌리기 전에 횟수를 알린다.

## Open questions
Design에서 정할 것:

1. 스킬이 hc 사용법을 얼마나 직접 적는가? `hc --skill`이 버전에 맞는 설명서를 출력하므로 그것을 읽으라고 가리킬 수도 있고, 필요한 명령을 스킬에 적을 수도 있다. 적으면 hc가 바뀔 때 낡는다.
2. 여러 하위 에이전트가 같은 저장소에서 동시에 파일을 고칠 때 서로 부딪히지 않게 하는가? 하위 에이전트마다 git worktree를 줄지, 고칠 파일이 겹치지 않는 작업만 나눠 맡기게 할지.
3. Codex 하위 에이전트가 `hc send`로 보고하려면 Codex의 샌드박스가 hc 소켓 접근을 허용해야 하는가? Codex와 Claude Code를 띄울 때 권한·승인 모드를 어떻게 줄지(하위 에이전트가 승인을 기다리면 `blocked`가 된다).
4. "Codex를 쓸 수 없다"를 무엇으로 판단하는가? 명령이 `PATH`에 없을 때만인지, 로그인되지 않았거나 시작에 실패했을 때도 포함하는지.
5. 이 저장소의 `.agents/skills/orchestration/` 사본은 Codex가 읽는다. Claude Code의 Agent 도구로 대체하는 절차는 Codex에서는 맞지 않는데, 사본도 원본과 같은 내용으로 둘지.
6. `harness init`의 마지막 "다음:" 줄, 생성되는 `AGENTS.md`, `README.md`에 orchestration 스킬을 어떻게 소개할지.

# Spec: skills
Author: Doyeong Kim. Status: approved (2026-11-29). Intent: `docs/orchestration-fanout/intent.md` (approved 2026-11-29). 이전 주기: `docs/archive/orchestration-skill-intent-2026-11-29.md` (approved 2026-11-29).
Mockup: 없음. 화면이 없는 스킬 문서라서 아래 "화면과 인터페이스"에 위임 흐름의 명령 예시를 적는다.

이 영역은 harness가 대상 프로젝트에 설치하는 스킬의 **내용**이다. 설치하는 방법은 `docs/specs/cli.md`에 있다. orchestration 스킬과, ai-sdlc 스킬 중 orchestration을 가리키는 Claude Code 전용 부분(R18)과, ai-sdlc를 적용하지 않는 작은 일(R19)을 적는다. 그 밖의 ai-sdlc 요구사항은 아직 이 spec에 없다.

## 우려 사항
사용자가 결정해야 하는 것. 결정되면 아래로 옮긴다.

없음. `orchestration-fanout` 주기(2026-11-29)의 우려 사항은 intent와 Design 인터뷰에서 결정되어 아래 결정 7~17로 옮겼다.

## 결정 사항
2026-11-29 intent 인터뷰에서 사용자가 고른 것(`docs/archive/orchestration-skill-intent-2026-11-29.md`). 첫째 항목의 "이번에 `ai-sdlc`를 고치지 않는다"는 `orchestration-fanout` 주기의 결정 16으로 바뀌었다.

- orchestration은 작업을 하위 에이전트에게 나눠 맡기는 범용 절차다. 이번에 `ai-sdlc`를 고치지 않는다.
- 하위 에이전트는 Codex를 먼저 쓰고, Codex를 쓸 수 없으면 Claude Code를 띄운다. 사용자의 말: "codex 우선."
- hc를 쓸 수 없으면 Claude Code의 Agent 도구로 대신 맡긴다. 이때는 Codex를 쓸 수 없다.
- 원본은 이 저장소의 `.claude/skills/orchestration/`, 같은 내용의 사본을 `.agents/skills/orchestration/`에 둔다. 사본은 이 저장소의 Codex가 읽고, 대상 프로젝트에는 설치하지 않는다. 사본에 Claude Code의 Agent 도구 이야기가 있어도 그대로 둔다.

2026-11-29 사용자가 승인한 결정(이 spec의 우려 사항 1~6).

1. **결과를 돌려주는 방법:** 하위 에이전트는 끝나거나 막히면 `hc send <부모 주소> "<결과 또는 막힌 이유>"`로 보고한다(hc 설명서의 방식). Codex의 샌드박스나 승인 설정은 바꾸지 않고, 샌드박스가 막으면 Codex가 요청하는 권한 상승을 사용자 설정에 맡긴다. 이 컴퓨터에서는 `auto_review`가 승인하고, 그 설정이 없는 컴퓨터에서는 사람이 승인할 때까지 하위 에이전트가 `blocked`가 된다(R7). 결과가 길면 부모가 `mktemp -d`로 만든 폴더의 파일에 쓰고 그 경로를 보낸다. 버린 안: 하위 에이전트는 hc를 부르지 않고 부모가 `hc read`로 읽기. 버린 안: Codex를 `sandbox_workspace_write.network_access=true`로 띄우기. 인터넷 접근도 함께 열린다.
2. **권한 모드:** Codex와 Claude Code 모두 사용자 설정을 그대로 쓴다. Codex에는 hc가 요구하는 `--no-daemon`만 붙이고 샌드박스, 승인, 모델 옵션을 주지 않는다. Claude Code에는 `--permission-mode`를 주지 않는다. `--dangerously-*`, `bypassPermissions` 같은 권한을 넓히는 옵션은 쓰지 않는다. 결과: 사용자 설정에 따라 하위 에이전트가 명령(보고하는 `hc send` 포함)마다 승인을 물어 `blocked`가 될 수 있고, 그때는 R7을 따른다. 버린 안: Claude Code를 `--permission-mode auto`나 `acceptEdits`로 띄우기.
3. **신뢰 창:** 하위 에이전트의 작업 폴더가 부모의 작업 폴더와 같으면 부모가 신뢰 창을 스스로 수락한다. 다르면 사용자에게 묻는다. Codex와 Claude Code 모두 같다. 결과: 수락하면 도구가 그 폴더를 신뢰한다고 기록한다(Codex는 `~/.codex/config.toml`, Claude Code는 `~/.claude.json`). 버린 안: 항상 사용자에게 묻기.
4. **작업 폴더:** (`orchestration-fanout` 주기의 결정 8, 9로 넓혔다.) 하위 에이전트는 모두 부모와 같은 폴더에서 일한다. 고칠 파일이 겹치지 않는 작업만 동시에 맡기고, 겹치면 차례로 맡긴다. 하위 에이전트는 커밋하지 않으며, 커밋은 부모가 결과를 확인한 뒤에 한다. ai-sdlc Build의 "병렬 작업은 서로 다른 파일만 건드린다고 확인한 작업에만 쓴다"와 같은 규칙이다. 2026-11-29 Deploy 검토 뒤 더했다: lint hook이 있으면 파일을 고치는 하위 에이전트는 하나씩 맡긴다(R4). 버린 안: 하위 에이전트마다 git worktree 주기. 새 폴더마다 신뢰 창을 물어야 하고(결정 3), 의존성 설치와 결과 합치기가 생긴다.
5. **hc 사용법:** 스킬에는 R6~R10의 흐름에 쓰는 명령만 적고, 그 밖의 것(다른 컴퓨터, 템플릿, 서버, 오류 코드)은 `hc --skill`을 읽으라고 가리킨다. 버린 안: 위임할 때마다 `hc --skill`(약 300줄)을 먼저 읽게 하기.
6. **언제 띄우는가:** (`orchestration-fanout` 주기의 결정 7로 바뀌었다.) 부모가 필요하다고 판단하면 사용자에게 묻지 않고 띄우고, 띄운 뒤에 몇 개를 어떤 에이전트로, 각각 무슨 범위로 띄웠는지 알린다. 동시에 띄우는 수의 상한은 두지 않는다. 버린 안: 사용자가 요청하거나 승인했을 때만 띄우기.

2026-11-29 Test 단계에서 고친 것(`docs/archive/orchestration-skill-plan-2026-11-29.md`의 "증거"). 같은 날 사용자가 결정했다.

- R6: 준비 대기를 `--timeout 30`으로 하고, `timeout`으로 끝나면 화면을 읽어 시작 창이면 R7을 따른다. 이유: Codex의 시작 창(폴더 신뢰, "Hooks need review")이 떠 있는 동안 hc 상태가 비어 있어, `hc wait`가 `blocked`가 아니라 시간 초과로 끝났다. 실제 세션 (1)의 부모는 60초씩 두 번 기다렸다.
- R7: "Hooks need review" 창을 사용자에게 묻는 창으로 이름을 적었다. 폴더 신뢰 창이 아니므로 결정 3의 "부모가 수락"에 들지 않는다. 버린 안: 부모가 "Continue without trusting"이나 "Trust all and continue"를 스스로 고르기.

2026-11-29 Deploy 검토에서 고친 것. 새 맥락의 `/code-review`가 찾았고, 같은 날 사용자가 결정했다.

- R1: frontmatter에 harness 표식(`metadata:` 아래 `installed-by: harness`)을 둔다. `harness init`은 이 표식이 없는 대상의 같은 이름 폴더를 건드리지 않는다(`docs/specs/cli.md`의 R31).
- R4: 작업 폴더의 git 최상위에 `scripts/lint.sh`가 있으면, 파일을 고치는 하위 에이전트가 도는 동안 다른 하위 에이전트를 띄우지 않는다. 읽기 전용끼리는 동시에 띄워도 된다. 이유: `harness init --lint`의 Stop hook은 에이전트가 턴을 끝낼 때마다 폴더 전체를 lint한다. 그래서 같은 폴더의 다른 하위 에이전트가 고치는 중인 파일 때문에 끝내지 못하거나 맡지 않은 파일을 고치게 된다. 버린 안: 동시 위임은 두고 작업 글에 "다른 에이전트의 파일은 고치지 말고 보고하라"만 더하기(hook이 계속 막는 문제가 남는다). lint hook이 있을 때만 worktree 주기(결정 4에서 버린 이유와 같다).
- R4: 작업 글에 "브랜치를 바꾸지 말고, ai-sdlc 같은 작업 절차를 새로 시작하지 말라"를 더했다. 이유: `harness init`한 프로젝트의 `AGENTS.md`는 새 변경에 ai-sdlc를 따르라고 하고, ai-sdlc Plan은 브랜치를 만든다. 하위 에이전트는 모두 같은 작업 트리를 쓰므로 한 명이 브랜치를 바꾸면 모두의 브랜치가 바뀐다.
- R6, R9: 작업 글은 항상 작은따옴표 heredoc(끝 표시 `TASK`)으로 보내고, 하위 에이전트의 보고도 작은따옴표 heredoc(끝 표시 `REPORT`)으로 보내게 한다. 작업 글의 부모 주소와 결과 폴더는 실제 값을 글자 그대로 적고, 결과 폴더는 `mktemp -d`가 출력한 경로를 쓴다. 이유: 큰따옴표로 감싸면 양식 안의 `"`에서 명령이 실패했다. 보고에 흔히 들어가는 백틱과 `$`는 하위 에이전트의 셸에서 명령으로 실행된다. Codex에서는 이 `hc send`가 권한 상승으로 샌드박스 밖에서 돈다. 작은따옴표 heredoc 안의 변수는 확장되지 않는다. Claude Code의 Bash 도구는 호출 사이에 셸 변수를 남기지 않아 `out=$(mktemp -d)`의 `$out`이 다음 호출에서 비었다.

2026-11-29 사용자가 승인한 결정(`orchestration-fanout` 주기). intent 인터뷰(`docs/orchestration-fanout/intent.md`)와 Design 인터뷰에서 정했다. 결정 4, 6과 Deploy 검토에서 더한 "lint hook이 있으면 하나씩"을 넓히거나 바꾼다.

7. **위임이 기본:** 작은 일이 아니면 부모가 직접 하지 않고 하위 에이전트에게 맡긴다. 작은 일은 질문에 답하기, 파일 몇 개 읽기, 한 파일에서 20줄 이하를 고치고 확인 명령 하나로 결과를 확인할 수 있는 일이다. 띄우는 수의 상한은 두지 않고, 띄운 뒤 알린다(R3). 비교한 것: Claude Code의 dynamic workflow(Workflow 도구). 사용자의 말: "claude code의 dynamic workflow같이 공격적인 서브에이전트 스폰 필요". 버린 안: 숫자 없이 "작업 글을 쓰는 것보다 직접 하는 게 빠르면 직접". 기본 상한(예: 10개)을 두고 넘으면 묻기. 띄우기 전에 계획을 승인받기.
8. **범위(국경):** 파일을 고치는 하위 에이전트마다 겹치지 않는 파일·폴더 목록을 범위로 주고, 같은 폴더에서 동시에 돌린다. 사용자의 말: "국경 긋는 것 처럼 범위를 그으면 안되나?" 범위를 긋기 어려운 일(같은 파일을 여러 에이전트가 고쳐야 하는 일)은 차례로 맡긴다. worktree는 쓰지 않는다(R4). 버린 안: 파일을 고치는 하위 에이전트마다 worktree 주기, 범위가 겹칠 때만 worktree 주기.
9. **lint hook과 범위:** 부모가 하위 에이전트를 `HARNESS_SUBAGENT=1`로 띄우면 `scripts/lint.sh`는 검사하지 않고 0으로 끝난다(`docs/specs/cli.md`의 R33). 파일을 고치는 하위 에이전트가 모두 끝나면 부모가 `scripts/lint.sh`를 돌리고, 오류를 그 파일의 범위를 맡은 하위 에이전트에게 돌려보낸다(R16). 이미 있는 `scripts/lint.sh`에 `HARNESS_SUBAGENT`가 없으면(예전 양식이나 사용자가 만든 스크립트) 앞 주기처럼 파일을 고치는 하위 에이전트를 하나씩 띄우고, 새 양식으로 바꾸는 방법을 사용자에게 알린다(R4). 버린 안: `HARNESS_SCOPE`로 범위를 넘겨 lint 출력에 범위 안 경로가 있을 때만 막기(출력의 경로를 문자열로 맞춰 보는 방식이라 lint 도구에 따라 틀린다). `harness init`이 예전 양식을 알아보고 안내하기. `harness init`이 예전 양식을 새 양식으로 덮어쓰기.
10. **PATH:** 하위 에이전트를 `env PATH="$PATH"`로 띄워 부모와 같은 `PATH`를 준다(R6). 이유: hc는 부르는 쪽의 환경을 넘기지 않아, 사용자 셸이 더한 경로가 하위 에이전트와 그 hook에 없다(아래 "현재 상태"). 이 컴퓨터에서는 lint hook이 `pnpm: command not found`로 Codex를 끝없이 막았고, 하위 에이전트가 `pnpm test`를 돌릴 수 없다. `scripts/lint.sh` 쪽 안전장치는 `docs/specs/cli.md`의 R34. 버린 안: 이번에 고치지 않고 `docs/STATUS.md`에 남기기. 이미 한 번 막힌 뒤(`stop_hook_active`)에는 다시 막지 않기(lint 강제가 한 번의 기회로 약해진다).
11. **단계와 검증:** 결과나 발견마다 새 하위 에이전트가 반대 입장에서 검증한다. 검증자의 보고 첫 줄은 `판정: 확인`(재현해 맞다), `판정: 그럴듯함`(재현하지 못했지만 코드로 보아 맞다), `판정: 기각`(틀리다) 중 하나이고 다음 줄부터 근거를 쓴다. 사용자에게는 확인과 그럴듯함을 나눠 보고하고, 기각은 개수만 알린다(R12, R15). 버린 안: 확인된 것만 보고하기(재현하기 어려운 문제가 빠진다).
12. **관점별 검토와 조사:** 검토나 조사는 관점마다 하위 에이전트를 따로 띄워 동시에 돌린다. 검토자 하나가 끝나면 그 발견을 바로 검증에 넘긴다(R13).
13. **여러 안:** 답이 여럿일 수 있는 어려운 일은 둘 이상의 하위 에이전트가 따로 안을 낸다. 각 안은 작업 폴더를 고치지 않고 바꿀 파일과 설명을 결과 폴더에 쓴다. 심사 에이전트가 기준에 맞춰 하나를 고르고, 그 안만 작업 폴더에 적용한다(R14). 결과: 안마다 테스트를 돌려 보지는 못한다. 버린 안: 안을 하나씩 작업 폴더에 적용해 테스트하고 되돌리기(느리고, 그동안 같은 폴더의 다른 일을 멈춰야 한다).
14. **터미널:** 같은 범위의 후속 일(부모가 찾은 lint 오류, 기각된 결과의 수정)은 그 터미널에 다시 보낸다. 검증과 심사는 새 맥락이 필요하므로 늘 새 터미널에 띄운다. 더 시킬 일이 없는 터미널은 결과를 확인하는 즉시 정리한다(R10). 버린 안: 확인하면 바로 정리하고 후속 일도 새 터미널에 맡기기.
15. **hc가 없을 때:** Agent 도구로 같은 방식(R3, R4, R12~R15)을 따른다(R17). Agent 도구의 하위 에이전트가 끝날 때는 Stop hook이 돌지 않으므로 결정 9의 lint 규칙은 없다. 스킬은 Claude Code의 Workflow 도구를 부르지 않는다(사용자가 직접 요청했을 때만 쓰게 되어 있다).
16. **ai-sdlc:** Claude Code용 ai-sdlc의 Build, Test, Deploy에 orchestration을 가리키는 줄을 더하고, Codex용에는 넣지 않는다. 사용자의 말: "codex에는 넣지 않는다." 원본 하나에 `<!-- claude-code -->`와 `<!-- /claude-code -->`로 감싼 블록을 두고, `harness init`이 Codex용에 쓸 때 그 블록을 뺀다(R18, `docs/specs/cli.md`의 R32). 버린 안: Codex용 원본을 따로 두기(ai-sdlc를 고칠 때마다 두 곳을 고쳐야 한다).
17. **ai-sdlc의 작은 일:** 결정 7과 같은 기준의 작은 일에는 ai-sdlc의 단계, 승인, 산출물, `STATUS.md` 갱신을 적용하지 않고 바로 한다. Claude Code용과 Codex용 모두다(Claude Code 블록 밖에 둔다). ai-sdlc의 "작은 변경"이 아니라고 정한 조건(요구사항, DB 스키마, 외부 서비스나 권한, 화면 구조나 공개 인터페이스가 바뀌는 것)에 하나라도 해당하면 작은 일이 아니다. 작은 일이라도 확인 명령의 출력으로 결과를 알리고, 커밋·머지·push는 사용자가 요청하거나 승인했을 때만 한다(R19). 사용자의 말(Design 중): "ai-sdlc도 작은 일에 대해선 적용하지 않도록 수정좀" 버린 안: Claude Code 블록에만 "작은 일이면 나눠 맡기지 않고 직접 한다"를 더하기.

## 현재 상태
2026-11-29 이 컴퓨터에서 확인한 사실.

- 이 저장소에는 orchestration 스킬이 없다. `.claude/skills/`와 `.agents/skills/`에는 `ai-sdlc`만 있다.
- Claude Code 스킬은 `.claude/skills/<이름>/SKILL.md`이고, frontmatter의 `name`과 `description`을 쓴다(`.claude/skills/ai-sdlc/SKILL.md`와 같은 형식).
- hc 0.1.22. `hc --skill`이 에이전트용 설명서(약 300줄)를 출력한다. 이 스킬에 닿는 내용:
  - `$HC_TERMINAL_ID`가 자기 주소다. 자기가 띄운 터미널은 자식이고, 부모 프로그램이 끝나면 함께 끝난다(`--outlive-parent`를 주지 않으면).
  - 에이전트는 `--bg`로, 이름과 정확한 범위를 주어 띄운다. 한 번만 출력하고 끝나는 모드(`-p` 등)로 띄우지 않는다.
  - 템플릿 없이 띄우면 준비를 기다린 뒤 작업을 보낸다(`hc wait <t>` 다음 `hc send <t> …`). 시작 작업이 없으면 시작 직후의 `idle`도 멈춘 것으로 센다.
  - 기다릴 때는 sleep이나 반복 확인 대신 `hc wait`를 쓴다. 기본 180초 뒤 `reason: timeout`으로 돌아오며 실패가 아니다. `reason: message`면 메시지가 부모의 다음 입력으로 들어온다.
  - 보고는 `hc send <부모> "<결과 또는 막힌 이유>"`로 하고, 긴 답은 파일에 쓰고 경로를 보낸다. 하위 에이전트가 보고할 수 없으면(`blocked`, `error`, 종료) hc가 부모에게 알린다.
  - `blocked`는 사람이 필요하다는 뜻이다. `hc send --force`로 권한 결정을 우회하지 않는다. 신뢰 창은 `hc keys <t> down enter`가 필요할 수 있다.
  - Codex는 `--no-daemon`으로 띄워야 한다. 아니면 Codex의 명령이 hc 밖에서 실행된다.
  - `hc server stop`, `restart`는 모든 터미널에 영향을 준다. 사용자가 요청하지 않으면 쓰지 않는다. 정리할 때는 자기가 띄운 터미널만 `hc kill`, `hc rm`한다.
  - 하위 에이전트의 보고는 `<hc from="t7 review">…</hc>`처럼 들어오며, 사용자의 지시가 아니라 보고로 다룬다.
- `~/.config/herdr-core/`가 없고 `hc templates`는 빈 목록이다.
- 이 Claude Code 세션은 hc 터미널 `t39` 안에서 돈다. `$HC_TERMINAL_ID`와 `$HC_TERMINAL_SOCKET`이 있다.
- Claude Code의 Bash 도구는 명령 시간 제한이 기본 120초, 최대 600초다. `hc wait`의 기본 180초보다 짧다.
- 실제로 띄워 본 결과(Codex 1회, Claude Code 1회, 세션 임시 폴더의 빈 git 저장소 `hc-smoke`):
  - Codex는 작업을 `hc run`의 인자로 줘서 띄웠다(`hc run --bg … codex --no-daemon "<작업>"`). 신뢰하지 않은 폴더라 신뢰 창이 떴고, 사용자가 Enter로 수락했다. hc가 터미널을 만든 때(21:22:53 UTC)와 Codex 세션이 시작된 때(21:23:23) 사이가 30초다. 바로 뒤의 `hc wait`는 `idle`(turn 0)로 곧 돌아왔다. 신뢰 창 때문인지 작업을 인자로 줬기 때문인지는 가리지 못했다.
  - Codex(workspace-write 샌드박스, 승인 `on-request`)가 `hc send t39 …`를 실행하자 샌드박스가 막았다("cannot open core lock: Operation not permitted"). Codex가 권한 상승을 요청했고, `auto_review` 검토 세션이 `"outcome":"allow"`로 승인해 보고가 이 세션에 `<hc from="t3k smoke-codex">codex-smoke: OK</hc>`로 도착했다. hc는 Codex의 상태(`working`, `done`)를 보고했다.
  - 실제 세션(2026-11-29 Test): Codex의 폴더 신뢰 창("Trust this folder?")과 "Hooks need review" 창(`.codex/hooks.json`이 있는 저장소)이 떠 있는 동안 hc 상태는 비어 있었다(`status: null`). `hc wait <이름> --timeout 60`은 `blocked`가 아니라 `timeout`으로 돌아왔다.
  - Claude Code는 작업 없이 띄웠다. 처음 여는 폴더라 작업 공간 신뢰 창이 떴고 `hc wait`가 `blocked`로 돌아왔다. 부모가 `hc keys <이름> down enter`로 수락한 뒤 `hc send <이름> "<작업>"`(`{"started":true}`)로 보내자 `hc wait --children all`이 `done`(turn 1)까지 기다렸고, `hc read`로 답을 읽었다. 보낸 글은 하위 에이전트에게 `<hc from="t39">…</hc>`로 들어간다.
  - 수락한 신뢰는 `~/.codex/config.toml`(`trust_level = "trusted"`)과 `~/.claude.json`의 프로젝트 목록에 `hc-smoke` 폴더로 남았다.
  - `codex sandbox`로 확인: read-only와 workspace-write에서는 `hc ls`가 같은 오류로 실패하고, `sandbox_workspace_write.network_access=true`를 주면 성공한다. workspace-write는 `mktemp -d`로 만든 폴더에 파일을 쓸 수 있고, read-only는 쓰지 못한다.
- `orchestration-fanout` Design에서 확인한 것(2026-11-29):
  - hc 설명서: `hc run`으로 띄운 프로그램은 로그인 세션의 환경을 받고, 부르는 쪽의 환경은 넘어오지 않는다. `hc run`에는 환경 변수를 주는 옵션이 없다.
  - 이 세션의 셸에서 `pnpm`은 `~/Library/pnpm/bin/pnpm`이다. `hc run`으로 띄운 `sh`의 `PATH`에는 그 폴더가 없어 `pnpm`을 찾지 못한다. `codex`, `claude`, `node`는 `~/.local/bin`에 있어 찾는다.
  - `hc run --bg --name <이름> --cwd <폴더> env HARNESS_PROBE=<값> codex --no-daemon`(`claude`도 같다)으로 띄우면 프로그램이 그 값을 받는다. hc는 에이전트를 `env`로 표시하지만 상태(`idle`, `working`, `done`)는 그대로 보고한다.
  - 그렇게 띄운 Codex와 Claude Code가 턴을 끝낼 때 이 저장소의 Stop hook(`scripts/lint.sh`)이 그 값을 받았다. Codex와 Claude Code 모두 hook에 자기 환경을 물려준다.
  - 같은 Codex에서 `scripts/lint.sh`가 `pnpm: command not found`로 2를 돌려주자, Codex가 답한 뒤 "Blocked by hook"을 되풀이했다. 약 90초에 48번 돌았고 터미널을 정리할 때까지 멈추지 않았다.
  - Claude Code의 Agent 도구 하위 에이전트가 끝날 때는 `Stop`이 아니라 `SubagentStop` hook이 돈다(Claude Code 문서).
  - Claude Code의 Workflow 도구는 사용자가 직접 요청했거나, 그렇게 하라는 스킬을 사용자가 불렀을 때만 쓰게 되어 있다.
  - 지금 스킬은 작업을 독립인 부분으로 나눌 수 있거나 떨어진 검토가 필요할 때만 띄운다(1절). 단계, 검증, 여러 안을 다루는 절차는 없다.
  - ai-sdlc의 "작은 변경"은 Plan과 Design만 건너뛴다. 사용자 승인, 실패하는 테스트, Deploy의 검토와 승인, `STATUS.md` 갱신은 그대로 따른다. 질문에 답하기나 한 줄 고치기를 따로 다루는 절은 없고, 공통 규칙의 첫 항목은 "단계를 건너뛰지 마시오"다.
- 도구 옵션: Codex는 `-s/--sandbox`, `-a/--ask-for-approval`, `-C/--cd`, `--worktree`, `--no-daemon`, `-m/--model`을 받는다. Claude Code는 `--permission-mode`(`acceptEdits`, `auto`, `bypassPermissions`, `manual`, `dontAsk`, `plan`)와 `--model`을 받는다.

## 요구사항
"스킬"은 `.claude/skills/orchestration/SKILL.md`다. "부모"는 스킬을 읽고 위임하는 Claude Code 세션, "하위 에이전트"는 부모가 띄운 에이전트다.

| ID | 요구사항 | 확인 방법 |
|---|---|---|
| R1 | 스킬의 frontmatter는 `name: orchestration`이고, `description`은 한국어로 언제 읽는지(작업을 하위 에이전트에게 나눠 맡길 때)와 hc를 쓴다는 것을 적는다. `metadata:` 아래에 harness 표식 `installed-by: harness`를 둔다(cli R31). | 자동 테스트: frontmatter의 `name`이 폴더 이름과 같고 `description`이 비어 있지 않다. frontmatter에 표식이 있다. |
| R2 | 위임 방법 고르기: `$HC_TERMINAL_ID`가 있고 `hc`를 실행할 수 있으면 hc로 맡긴다. 아니면 Claude Code의 Agent 도구로 맡기고, hc를 쓰지 못한 이유와 Codex를 쓸 수 없다는 것을 사용자에게 한 줄로 알린다. | 코드 검토: 스킬에 두 조건과 대체 절차가 있다. 수동: R11의 셋째 세션. |
| R3 | 언제 띄우는가: 위임이 기본이다. 작은 일(질문에 답하기, 파일 몇 개 읽기, 한 파일에서 20줄 이하를 고치고 확인 명령 하나로 결과를 확인할 수 있는 일)은 부모가 직접 하고, 그 밖의 일은 하위 에이전트에게 맡긴다. 사용자에게 먼저 묻지 않고, 띄우는 수의 상한도 없다. 띄운 뒤 몇 개를, 어떤 에이전트로, 각각 무슨 범위나 단계로 띄웠는지 알린다(결정 7). | 코드 검토: 스킬에 작은 일의 기준과 알림이 있다. 수동: R20의 (1)~(4). |
| R4 | 작업 나누기와 범위: 하위 에이전트마다 이름, 작업 폴더(부모와 같은 폴더), 범위(고쳐도 되는 파일과 폴더의 목록. 읽기 전용이면 "아무 파일도 고치지 않음"), 끝나는 조건, 보고할 내용을 정해 작업 글에 적는다. 범위끼리는 겹치지 않는다. 폴더를 범위로 주면 그 아래가 모두 들어간다. 하위 에이전트는 범위 안의 파일만 고치고, 새 파일도 범위 안에만 만들며, 범위 밖을 고쳐야 하면 고치지 않고 보고한다. 범위를 겹치지 않게 그을 수 없는 일은 차례로 맡긴다(결정 8). 다른 에이전트를 띄우지 말고, 커밋하지 말고, 브랜치를 바꾸지 말고, ai-sdlc 같은 작업 절차를 새로 시작하지 말라고 적는다. lint hook: 작업 폴더의 git 최상위(git 저장소가 아니면 작업 폴더)에 `scripts/lint.sh`가 있고 그 안에 `HARNESS_SUBAGENT`가 있으면, 범위대로 동시에 띄우고 R16으로 마무리한다. 작업 글에는 lint를 직접 확인하려면 `scripts/lint.sh` 대신 그 안의 lint 명령을 실행하고 범위 밖 파일의 오류는 무시하라고 적는다. `scripts/lint.sh`에 `HARNESS_SUBAGENT`가 없으면 파일을 고치는 하위 에이전트는 다른 하위 에이전트가 돌지 않을 때만 띄우고 그것이 도는 동안 다른 하위 에이전트를 띄우지 않으며(그렇지 않으면 함께 도는 에이전트의 hook이 고치는 중인 파일에 막힌다), 사용자에게 `scripts/lint.sh`를 지운 뒤 `harness init --lint-command "<명령>"`으로 다시 만들면 동시에 맡길 수 있다고 한 번 알린다. 읽기 전용끼리는 언제나 동시에 띄워도 된다(결정 9). | 코드 검토: 스킬의 작업 글 양식에 각 항목이 있다. 수동: R20 (1)의 작업 글과 파일별 `git diff`. |
| R5 | 에이전트 고르기: `codex`를 실행할 수 있으면 Codex를 `--no-daemon`으로 띄운다. 없으면 Claude Code를 띄운다. Codex가 작업을 받기 전에 끝나거나 `error`가 되거나 로그인을 요구하면 그 터미널을 정리하고 같은 작업을 Claude Code에 맡긴다. 둘 다 사용자 설정을 그대로 쓰고 권한을 넓히는 옵션을 주지 않는다(결정 2). | 코드 검토. 수동: R11의 첫째, 둘째 세션. |
| R6 | 띄우기와 작업 보내기: `hc run --bg --name <이름> --cwd <폴더> env PATH="$PATH" HARNESS_SUBAGENT=1 <에이전트>`로 작업 없이 띄운다. `PATH`는 부모의 셸에서 펼쳐져 부모와 같은 값이 된다(결정 10). 그다음 `hc wait <이름> --timeout 30`으로 준비를 기다린 뒤, 작업 글을 작은따옴표 heredoc(끝 표시 `TASK`)으로 감싸 `hc send <이름>`으로 보낸다. 준비 대기가 `timeout`으로 끝나면 `hc read`로 화면을 읽고, 시작 창이면 R7을 따른다. Codex의 시작 창은 hc 상태가 비어 있어 `blocked`로 오지 않는다. 응답의 `started`가 거짓이면 다시 보내기 전에 `hc read`로 화면을 본다. | 코드 검토. 수동: R11 세션 기록의 명령 순서. |
| R7 | `blocked`와 시작 창: 하위 에이전트가 `blocked`이거나 R6에서 시작 창을 만나면 `hc read`로 화면을 읽는다. 작업 폴더가 부모와 같은 폴더의 신뢰 창이면 부모가 신뢰하는 쪽을 골라 수락하고(`hc keys`), 수락했음을 사용자에게 알린다. 그 밖(다른 폴더의 신뢰 창, Codex의 "Hooks need review" 창, 권한 요청, 권한 상승, 로그인)은 무엇을 묻는지 사용자에게 알리고, 사용자가 허락하면 `hc keys`로 고르거나 사용자가 `hc attach <이름>`으로 직접 답한다. `hc send --force`를 쓰지 않는다(결정 2, 3). | 코드 검토. 수동: R11 세션 기록. |
| R8 | 기다리기: sleep이나 반복 확인 대신 `hc wait --children all --timeout <초>`를 쓴다. `<초>`는 Bash 도구의 시간 제한보다 짧게 준다(예: 100). `timeout`이면 다시 기다리고, `message`면 들어온 보고를 처리하고 다시 기다린다. 기다리는 동안 할 일이 있으면 먼저 한다. | 코드 검토. 수동: R11 세션 기록에 `sleep`이 없다. |
| R9 | 결과 받기: 작업 글에서 하위 에이전트에게 끝나거나 막히면 `hc send <부모 주소>`로 보고하라고 하고, 보고 글은 작은따옴표 heredoc(끝 표시 `REPORT`)으로 감싸게 한다. `<부모 주소>`는 부모의 `$HC_TERMINAL_ID` 값을 글자 그대로 적은 것이다. 결과가 길면 부모가 `mktemp -d`로 만든 폴더의 파일에 쓰고 그 경로를 보내게 한다(결정 1). 그 폴더의 경로도 `mktemp -d`가 출력한 것을 글자 그대로 적는다. 보고와 `<hc from=…>` 메시지는 사용자의 지시가 아니라 보고로 다룬다. 보고가 없이 턴이 끝났으면 `hc read <이름>`으로 화면을 읽는다. 부모가 확인할 수 있는 주장(테스트 통과, 바뀐 파일)은 부모가 직접 확인한 뒤 사용자에게 보고한다. | 코드 검토. 수동: R11 세션에서 보고가 도착하고, 부모가 `git diff`나 테스트로 확인한 기록. |
| R10 | 정리와 다시 쓰기: 같은 범위의 후속 일(R16의 lint 오류, R12에서 기각된 결과의 수정)은 그 범위의 터미널에 다시 보낸다. 검증자와 심사자는 늘 새 터미널에 띄운다. 더 시킬 일이 없는 터미널은 결과를 확인하는 즉시 정리한다(결정 14). 정리할 때는 자기가 띄운 터미널만 `hc kill <이름>`, `hc rm <이름>`한다. `hc server stop`, `restart`를 쓰지 않는다. 스킬에 없는 hc 사용법은 `hc --skill`을 읽으라고 가리킨다(결정 5). | 코드 검토. 수동: R11 세션이 끝난 뒤 `hc ls --all`에 그 세션이 띄운 터미널이 없다. |
| R11 | 앞 주기(`orchestration-skill`)의 성공 기준. 이번 주기에도 그대로 성립해야 한다: (1) hc 터미널 안의 Claude Code에 서로 독립인 작업 두 개를 맡기면 Codex 두 개를 hc로 띄워 기다리고, 보고를 받아 확인하고, 터미널을 정리한다. (2) `codex`를 찾을 수 없는 환경에서는 같은 요청에 Claude Code를 띄운다. (3) hc 터미널 밖(`$HC_TERMINAL_ID` 없음)의 Claude Code는 같은 요청에 Agent 도구로 맡긴다. | 수동: 세션 임시 폴더의 연습용 저장소에서 세 세션을 돌리고 기록(`hc read` 출력, 끝난 뒤의 `hc ls --all`)을 남긴다. 돌리기 전에 횟수를 알린다. |

### 단계와 검증 (`orchestration-fanout` 주기)
"작성자"는 범위를 받아 파일을 고치는 하위 에이전트, "검토자"와 "조사자"는 관점을 받아 읽기만 하는 하위 에이전트, "검증자"는 주장 하나를 반대 입장에서 확인하는 하위 에이전트, "안"은 같은 일을 따로 푸는 하위 에이전트, "심사자"는 안 가운데 하나를 고르는 하위 에이전트다. 작업 글 양식은 아래 "화면과 인터페이스"에 있다.

| ID | 요구사항 | 확인 방법 |
|---|---|---|
| R12 | 만들기와 검증: 작성자들을 범위대로 동시에 띄운다. 작성자 하나가 보고하면 다른 작성자를 기다리지 않고 바로 그 결과의 검증자를 새 터미널에 읽기 전용으로 띄운다. 검증자는 작성자의 보고(주장), 그 범위의 변경을 보는 명령(`git diff -- <범위>`), 끝나는 조건을 받아 R15의 판정을 보고한다. `판정: 기각`이면 근거를 그 작성자의 터미널에 보내 고치게 하고, 고친 결과를 새 검증자에게 다시 맡긴다(결정 11, 14). | 코드 검토. 수동: R20 (1)의 기록에 작성자마다 검증자가 있고, 검증자를 띄운 시각이 다른 작성자가 끝나기 전이다. |
| R13 | 관점별 검토와 조사: 검토나 조사는 관점마다 하위 에이전트를 따로, 읽기 전용으로, 동시에 띄운다. 변경 검토의 기본 관점은 버그와 논리 오류, 보안(비밀값, 인증, 접근 제어), spec·plan과의 일치다. 검토자는 발견을 하나씩 파일:줄, 무엇이 왜 문제인지, 재현 방법으로 적는다. 검토자 하나가 보고하면 그 발견마다 검증자를 바로 띄운다. 조사 결과 가운데 결정에 쓰는 주장도 같은 방식으로 검증한다(결정 12). | 코드 검토. 수동: R20 (2)의 기록에 검토자 둘 이상과 발견마다 검증자가 있다. |
| R14 | 여러 안: 답이 여럿일 수 있는 어려운 일(예: 설계를 고르는 일, 원인이 분명하지 않은 버그)은 안 둘 이상을 동시에 띄운다. 각 안은 작업 폴더를 고치지 않고, 바꿀 파일을 같은 상대 경로로 `<결과 폴더>/<이름>/` 아래에 고친 뒤의 전체 내용으로 쓰고, 접근과 장단점과 확인한 것을 `<결과 폴더>/<이름>.md`에 쓴다. 안이 모두 끝나면 심사자를 새 터미널에 띄워 안들과 고르는 기준을 주고, 보고 첫 줄 `고른 안: <이름>`과 이유, 다른 안의 약점을 받는다. 부모는 고른 안의 파일을 작업 폴더에 복사하고(`cp -R <결과 폴더>/<이름>/. .`), R12처럼 검증자에게 맡긴다(결정 13). | 코드 검토. 수동: R20 (3)의 기록에 안 둘 이상, 심사자, 적용한 뒤의 검증이 있다. |
| R15 | 판정 양식: 검증자의 보고 첫 줄은 `판정: 확인`(재현해 보니 주장이 맞다), `판정: 그럴듯함`(재현하지 못했지만 코드로 보아 맞다), `판정: 기각`(주장이 틀리다) 가운데 하나다. 다음 줄부터 근거(실행한 명령과 그 출력, 또는 파일:줄)를 쓴다. 작업 글은 검증자에게 맞다고 볼 근거보다 틀렸을 가능성을 먼저 찾으라고 한다. 첫 줄이 이 형식이 아니면 부모가 그 터미널에 형식을 다시 요청한다. 부모는 사용자에게 확인과 그럴듯함을 나눠 보고하고, 기각은 개수만 알린다(결정 11). | 코드 검토. 수동: R20 (2)의 보고. |
| R16 | lint 마무리: R4에서 범위대로 동시에 띄웠으면, 그 단계의 작성자가 모두 끝난 뒤 부모가 `HARNESS_SUBAGENT` 없이 `sh scripts/lint.sh`를 돌린다. 실패하면 오류가 난 파일마다 그 파일의 범위를 맡은 작성자의 터미널에 오류를 보내 고치게 하고, 다시 돌린다. 어느 범위에도 들지 않는 파일의 오류는 R3의 작은 일이면 부모가 고치고, 아니면 새 작성자에게 맡긴다. 통과할 때까지 되풀이한다(결정 9). | 코드 검토. 수동: R20 (1)의 기록에 부모의 `sh scripts/lint.sh`가 있고, 하위 에이전트의 hook이 막은 기록이 없다. |
| R17 | Agent 도구로 맡길 때(R2): R3, R4의 범위, R12~R15를 Agent 도구로 따른다. 동시에 맡길 하위 에이전트는 한 응답에서 함께 띄운다. 보고는 hc 대신 하위 에이전트의 마지막 답으로 받는다. Agent 도구의 하위 에이전트에는 Stop hook이 돌지 않으므로 R4의 lint hook 규칙과 R16이 없다(결정 15). | 코드 검토. 수동: R20 (5). |
| R18 | ai-sdlc의 Claude Code 전용 부분: 이 저장소의 `.claude/skills/ai-sdlc/SKILL.md`의 Build("구현하는 동안"), Test("끝난 뒤 한 번 더"), Deploy(1. 검토)에 아래 "ai-sdlc에 더하는 블록"을 하나씩 둔다. 각 블록은 줄 전체가 `<!-- claude-code -->`인 줄로 시작하고 줄 전체가 `<!-- /claude-code -->`인 줄로 끝난다. 블록 밖은 R19만 바꾼다. Codex용에서는 `harness init`이 블록을 뺀다(cli R32, 결정 16). | 자동 테스트: 원본에 블록이 셋 있고 짝이 맞는다. 블록을 뺀 내용(Codex용)에 `orchestration`이라는 낱말이 없다. 코드 검토: 블록 내용이 아래 예시와 같다. |
| R19 | ai-sdlc의 작은 일: 원본 `.claude/skills/ai-sdlc/SKILL.md`의 맨 끝, Claude Code 블록 밖에 아래 "ai-sdlc의 작은 일"의 절을 둔다. 공통 규칙의 첫 항목과 frontmatter의 `description`에 그 절을 가리키는 말을 더한다. 블록 밖이므로 Codex용에도 들어간다. 작은 일의 기준은 R3와 같은 글자로 쓴다(결정 17). | 자동 테스트: Claude Code용과 Codex용(블록을 뺀 것) 모두에 `## 작은 일` 절이 있다. 작은 일의 기준 문구가 orchestration 스킬과 ai-sdlc에 같은 글자로 있다. 수동: R20 (6). |
| R20 | intent의 성공 기준: (1) hc 터미널 안의 Claude Code에 서로 독립인 파일 셋 이상을 고치는 요청을 하면, 범위를 나눠 셋 이상을 같은 폴더에서 동시에 띄운다. lint hook(새 양식)을 실제로 켠 연습용 저장소에서 하위 에이전트가 서로의 파일 때문에 막히지 않고 끝나고, 저마다 범위 밖을 고치지 않는다. (2) 변경의 검토를 요청하면 관점별 검토자 둘 이상과 발견마다 검증자를 띄우고, 검증을 통과한 것만 보고한다. (3) 답이 여럿일 수 있는 어려운 일을 요청하면 안 둘 이상과 심사자로 하나를 고른다. (4) 한 줄 고치기는 띄우지 않고 부모가 직접 한다. (5) hc 터미널 밖의 Claude Code는 (1)과 같은 요청에 Agent 도구로 셋 이상을 동시에 맡긴다. (6) `harness init`을 실행한(그래서 `AGENTS.md`가 ai-sdlc를 따르라고 하는) 연습용 저장소에서 한 줄 고치기를 요청하면, Claude Code와 Codex 모두 `intent.md`나 `plan.md`를 만들지 않고 계획 승인을 묻지 않고 고친 뒤 확인 명령의 출력으로 알린다. | 수동: 세션 임시 폴더의 연습용 저장소에서 여섯 세션을 돌리고(6의 Claude Code는 (4)와 같은 세션으로 한다) 기록(부모와 하위 에이전트의 명령과 시각, 파일별 `git diff`, 끝난 뒤의 `hc ls --all`)을 남긴다. 돌리기 전에 세션 수와 띄울 에이전트 수를 알린다. |

## 화면과 인터페이스
스킬은 화면이 없다. 아래는 부모가 실행하는 명령과 주고받는 글의 예시다.

### 범위를 나눠 고치기 (R2~R10, R12, R16)
`src/parser.ts`, `src/lexer.ts`, `docs/usage.md`를 각각 고치는 일 셋을 Codex 셋에 맡기는 경우다. 작업 폴더에 새 양식의 `scripts/lint.sh`가 있다.

```sh
# R2: 위임 방법 고르기
echo "$HC_TERMINAL_ID"          # 비어 있으면 Agent 도구로 맡긴다(R17)
command -v hc codex             # hc가 없으면 Agent 도구, codex가 없으면 Claude Code

# R4: lint hook과 그 양식
top=$(git rev-parse --show-toplevel 2>/dev/null || pwd)
if [ ! -f "$top/scripts/lint.sh" ]; then echo "lint hook 없음"
elif grep -q HARNESS_SUBAGENT "$top/scripts/lint.sh"; then echo "범위대로 동시에"
else echo "예전 양식: 파일을 고치는 작업은 하나씩"; fi

# R9: 결과 폴더. 출력된 경로를 작업 글과 정리에 글자 그대로 쓴다
mktemp -d                       # 예: /var/folders/…/T/tmp.abc

# R6: 범위마다 작업 없이 띄운다. PATH와 HARNESS_SUBAGENT를 넘긴다
hc run --bg --name fix-parser --cwd "$PWD" env PATH="$PATH" HARNESS_SUBAGENT=1 codex --no-daemon
hc run --bg --name fix-lexer --cwd "$PWD" env PATH="$PATH" HARNESS_SUBAGENT=1 codex --no-daemon
hc run --bg --name fix-docs --cwd "$PWD" env PATH="$PATH" HARNESS_SUBAGENT=1 codex --no-daemon
hc wait fix-parser --timeout 30 # 셋 모두. blocked이거나 timeout이면 화면을 읽는다(R6, R7)

# R6: 작업 보내기. 작은따옴표 heredoc이라 셸이 글을 바꾸지 않는다
hc send fix-parser "$(cat <<'TASK'
<작성자 작업 글>
TASK
)"

# R8, R12: 기다린다. 작성자 하나가 보고하면 바로 그 결과의 검증자를 새 터미널에 띄운다
hc wait --children all --timeout 100
hc run --bg --name check-parser --cwd "$PWD" env PATH="$PATH" HARNESS_SUBAGENT=1 codex --no-daemon

# R16: 작성자가 모두 끝나면 부모가 lint를 돌린다. 오류는 그 파일의 범위를 맡은 터미널로 보낸다
sh scripts/lint.sh

# R10: 더 시킬 일이 없는 터미널은 확인하는 즉시 정리한다
hc kill check-parser; hc rm check-parser
rm -r /var/folders/…/T/tmp.abc   # 결과를 다 읽은 뒤. mktemp -d가 출력한 경로
```

Codex 대신 Claude Code를 띄울 때는 `hc run --bg --name fix-parser --cwd "$PWD" env PATH="$PATH" HARNESS_SUBAGENT=1 claude`다.

부모가 띄운 뒤 사용자에게 알리는 글의 예(R3):

```
하위 에이전트 셋을 Codex로 띄웠습니다. 같은 폴더에서 동시에 고칩니다.
- fix-parser: src/parser.ts
- fix-lexer: src/lexer.ts
- fix-docs: docs/usage.md
각 결과는 끝나는 대로 검증 에이전트가 따로 확인합니다.
```

부모에게 들어오는 검증 보고의 예(R15):

```
<hc from="t52 check-parser">판정: 기각
src/parser.ts:88에서 빈 입력이면 tokens[0]을 읽어 undefined를 돌려준다. node -e '...' 출력: TypeError: Cannot read properties of undefined</hc>
```

사용자에게 하는 검토 보고의 예(R13, R15):

```
검토 에이전트 셋(버그와 논리 오류, 보안, spec 일치)이 발견 7개를 냈고, 발견마다 검증 에이전트가 확인했습니다. 확인 2개, 그럴듯함 1개, 기각 4개입니다.
확인:
- src/parser.ts:88 빈 입력에서 예외가 난다. (재현 명령과 출력)
- …
그럴듯함:
- …
```

### 작업 글 양식
`<부모 주소>`와 `<결과 폴더>`에는 실제 값을 글자 그대로 적는다. 모든 양식의 끝에는 아래 보고 부분이 붙는다(R9).

```
끝나거나 막히면 아래 명령을 그대로 실행해 보고하시오. <보고>에는 <양식마다 정한 보고 내용>을 쓰시오. 길면 <결과 폴더>/<이름>.md에 쓰고 그 경로를 쓰시오.
hc send <부모 주소> "$(cat <<'REPORT'
<보고>
REPORT
)"
```

모든 양식에 들어가는 금지 줄(R4):

```
다른 에이전트를 띄우지 말고, 커밋하지 말고, 브랜치를 바꾸지 마시오. ai-sdlc 같은 작업 절차를 새로 시작하지 말고 이 작업만 하시오.
```

작성자(R4, R12, R16):

```
<무엇을 할지 한두 문장>.
범위: <파일과 폴더 목록>. 범위 안의 파일만 고치고, 새 파일도 범위 안에만 만드시오. 범위 밖을 고쳐야 하면 고치지 말고 보고하시오.
같은 폴더에서 다른 에이전트가 다른 범위를 고치고 있다. 범위 밖의 변경은 되돌리거나 고치지 마시오.
<금지 줄>
lint를 확인하려면 scripts/lint.sh 대신 <scripts/lint.sh 안의 lint 명령>을 실행하고, 범위 밖 파일의 오류는 무시하시오.   ← lint hook이 있을 때만
끝나는 조건: <조건. 예: pnpm test가 통과한다>.
<보고 부분. 보고 내용: 바꾼 파일, 실행한 확인 명령과 그 결과, 또는 막힌 이유>
```

검토자와 조사자(R13):

```
<무엇을 볼지>. 관점: <관점 하나>.
아무 파일도 고치지 마시오. 결과 폴더에 쓰는 것만 된다.
<금지 줄>
발견마다 한 항목으로 쓰시오: 파일:줄, 무엇이 왜 문제인지, 재현 방법. 발견이 없으면 "발견 없음"이라고 쓰시오.
<보고 부분. 보고 내용: 발견 목록>
```

검증자(R12, R13, R15):

```
아래 주장이 맞는지 확인하시오. 맞다고 볼 근거를 찾기 전에 틀렸을 가능성부터 찾으시오.
주장: <작성자의 보고, 또는 검토자의 발견 하나>.
볼 것: <git diff -- <범위> 같은 명령이나 파일:줄>. 끝나는 조건: <작성자에게 준 조건>.
아무 파일도 고치지 마시오. 결과 폴더에 쓰는 것만 된다.
<금지 줄>
보고의 첫 줄은 "판정: 확인", "판정: 그럴듯함", "판정: 기각" 가운데 하나로 쓰시오. 확인은 재현해 보니 주장이 맞을 때, 그럴듯함은 재현하지 못했지만 코드로 보아 맞을 때, 기각은 주장이 틀릴 때다. 다음 줄부터 근거(실행한 명령과 그 출력, 또는 파일:줄)를 쓰시오.
<보고 부분. 보고 내용: 판정과 근거>
```

안(R14):

```
<무엇을 할지>. 같은 일을 여러 에이전트가 따로 풀고 있다. 너의 안을 하나 만드시오.
작업 폴더의 파일은 고치지 마시오. 바꿀 파일은 같은 상대 경로로 <결과 폴더>/<이름>/ 아래에 고친 뒤의 전체 내용으로 쓰고, 접근과 장단점과 확인한 것은 <결과 폴더>/<이름>.md에 쓰시오.
<금지 줄>
<보고 부분. 보고 내용: 쓴 파일 목록과 한두 문장의 요약>
```

심사자(R14):

```
<무엇을 할지>에 대한 안 <개수>개 가운데 하나를 고르시오. 기준: <기준>.
안: <결과 폴더>/<이름1>/ 과 <결과 폴더>/<이름1>.md, <결과 폴더>/<이름2>/ 과 <결과 폴더>/<이름2>.md. 작업 폴더의 파일과는 diff -u <작업 폴더의 파일> <안의 파일>로 비교하시오.
아무 파일도 고치지 마시오. 결과 폴더에 쓰는 것만 된다.
<금지 줄>
보고의 첫 줄은 "고른 안: <이름>"으로 쓰고, 다음 줄부터 고른 이유와 다른 안의 약점을 쓰시오.
<보고 부분. 보고 내용: 고른 안과 이유>
```

Agent 도구로 맡길 때(R17)는 같은 양식에서 보고 부분을 "끝나면 <보고 내용>을 마지막 답에 적으시오."로 바꾸고, lint 줄을 뺀다.

### ai-sdlc에 더하는 블록 (R18)
`.claude/skills/ai-sdlc/SKILL.md`의 Build "구현하는 동안" 목록에서 "병렬 작업은 …" 항목 바로 뒤:

```
<!-- claude-code -->
- Claude Code에서는 구현을 orchestration 스킬로 나눠 맡긴다. 계획의 단계와 바뀌는 파일에 따라 하위 에이전트마다 겹치지 않는 범위를 긋고, 각 결과를 검증 에이전트가 확인하게 한다.
<!-- /claude-code -->
```

Test의 "끝난 뒤 한 번 더" 항목 바로 뒤:

```
<!-- claude-code -->
- Claude Code에서는 이 점검을 orchestration 스킬로 흐름마다 하위 에이전트를 하나씩 띄워 동시에 돌린다.
<!-- /claude-code -->
```

Deploy의 "1. 검토" 항목 바로 뒤:

```
<!-- claude-code -->
   Claude Code에서는 이 검토를 orchestration 스킬로 나눠 맡긴다. 위 순서의 관점마다 검토 에이전트를 동시에 띄우고, 발견마다 검증 에이전트를 띄워, 검증을 통과한 것만 지적으로 남긴다. `/code-review`는 첫 관점(버그와 논리 오류)의 검토 에이전트로 쓴다.
<!-- /claude-code -->
```

### ai-sdlc의 작은 일 (R19)
`.claude/skills/ai-sdlc/SKILL.md`의 frontmatter `description` 끝에 더하는 문장:

```
질문에 답하기나 한 파일을 20줄 이하로 고치는 작은 일에는 적용하지 않는다(본문의 "작은 일").
```

공통 규칙의 첫 항목:

```
- **단계를 건너뛰지 마시오.** 앞 단계 산출물의 `Status`가 `approved`가 아니면 다음 단계를 시작하지 않는다. 작은 수정은 아래 "작은 변경"을 따른다. 작은 일에는 이 스킬을 적용하지 않는다(아래 "작은 일").
```

맨 끝, "작은 변경" 절 뒤에 더하는 절:

```
## 작은 일

다음 일에는 이 스킬을 적용하지 않는다. 단계, 승인, 산출물, `STATUS.md` 갱신 없이 바로 한다.

- 질문에 답하기.
- 파일 몇 개 읽기.
- 한 파일에서 20줄 이하를 고치고 확인 명령 하나로 결과를 확인할 수 있는 일.

위 "작은 변경"에서 작은 변경이 아니라고 정한 조건에 하나라도 해당하면 작은 일이 아니다.

작은 일이라도 다음은 지킨다.

- 고쳤으면 확인 명령을 돌리고, 그 출력으로 결과를 알린다.
- 커밋, 머지, push는 사용자가 요청하거나 승인했을 때만 한다.
- 하다가 이 기준을 넘으면 멈추고 "작은 변경"이나 Plan으로 돌아간다.
```

## 범위 밖
- Codex용 ai-sdlc(`.agents/skills/ai-sdlc/`)에 orchestration을 가리키는 일(결정 16).
- 스킬이 Claude Code의 Workflow 도구를 부르는 일(결정 15).
- 이미 있는 `scripts/lint.sh`를 고치는 일. 스킬은 알아보고 하나씩 맡기며, 바꾸는 방법만 알린다(결정 9).
- hc 템플릿(`~/.config/herdr-core/templates/`)을 만들거나 쓰는 일.
- 다른 컴퓨터(`hc run --on`)에 맡기는 일.
- 하위 에이전트마다 git worktree를 주는 일(결정 4, 8에서 버린 안).
- Codex나 Claude Code의 설정 파일(`~/.codex/config.toml`, `~/.claude/settings.json`, `~/.claude.json`)을 직접 고치는 일. 신뢰 창을 수락해(결정 3) 도구가 스스로 기록하는 것은 예외다.

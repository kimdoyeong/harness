# Status

단계: **Maintain** (2026-11-29부터)

## 배포된 것
- `main`에 `orchestration-fanout`을 머지했다(`ffc6ff4`, 2026-11-29). 같은 날 `origin/main`에 push했다.
  - orchestration 스킬: 작은 일이 아니면 직접 하지 않고 나눠 맡긴다. 작성자마다 범위를 주고, 결과마다 검증자를 새 터미널에 띄운다. 검토는 관점별로 하고, 답이 여럿일 수 있는 일은 안 여럿과 심사자로 고른다. 같은 결과가 두 번 고친 뒤에도 기각되면 사용자에게 묻는다. 하위 에이전트는 `env PATH="$PATH" HARNESS_SUBAGENT=1`로 띄운다.
  - ai-sdlc: Claude Code용에만 orchestration을 가리키는 블록이 있다. 두 환경 모두에 작은 일의 절이 있다.
  - `harness init`:
    - Codex용 ai-sdlc는 Claude Code 블록을 뺀 내용으로 설치한다.
    - `.claude/settings.json`에 orchestration hook(`UserPromptSubmit`)을 늘 넣고, lint를 켜면 `Stop` hook도 넣는다. harness가 만들지 않은 `settings.json`은 건드리지 않고, hook 명령이 없으면 더할 항목을 안내한다.
    - 대상의 스킬 파일이나 `settings.json`이 하드 링크이면 갱신하지 않고 `skipped (하드 링크)`로 둔다.
    - 새 양식의 `scripts/lint.sh`는 `HARNESS_SUBAGENT`가 있으면 건너뛰고, 명령을 찾지 못하거나(127) 실행할 수 없으면(126) 막지 않는 1로 끝난다.
  - 이 저장소: `.claude/settings.json`에 두 hook, 새 양식의 `scripts/lint.sh`.
- 그 전에 `orchestration-skill`(`3448e0a`)과 `lint-hook-option`(`b8c799d`)을 머지했다. 둘 다 2026-11-29, push함.
- npm에 게시하지 않는다. `harness` 명령은 전역 링크라서 머지한 내용이 바로 반영된다. 머지 뒤 `harness --help`에 하드 링크 줄이 나오는 것을 확인했다.
- 마이그레이션, 서비스, secret, 예약 작업은 없다.

## 배포 전 확인
- `pnpm test`: 146개 통과, 0개 실패, 0개 건너뜀. `src/` 줄 커버리지 99.76%. 머지한 `main`에서도 같다.
- 증거는 모두 `docs/orchestration-fanout/plan.md`의 "증거" 절에 있다. 다음 주기에 `docs/archive/orchestration-fanout-plan-<날짜>.md`로 옮긴다.
  - 실제 세션(skills R20) 여섯 개가 모두 통과했다. 파일 셋, 검토, 안 여럿, 두 환경의 한 줄 고치기, hc 밖이다.
  - 처음에는 description만으로 스킬을 읽게 했는데, 나눠 맡겨야 하는 요청 다섯 번 중 네 번만 읽었다. orchestration hook을 넣은 뒤에는 새 세션 다섯 번 모두 읽었다(R37).
  - 구현 맥락을 모르는 Codex 점검에서 동작 발견은 없었고, 문서 발견은 고쳤다.
  - Deploy 검토: 관점별 검토자 셋, 발견마다 검증자 23개. 모두 `확인`이었다(중요 14, 사소 9). 사용자 결정대로 중요 11과 사소 5를 고치고, 중요 3은 README와 spec에 적었다.
  - 고친 것의 검증: 스킬 범위는 두 번째에 `확인`이었다. 코드 범위는 여섯 번 모두 기각이었다. 매번 앞의 수정이 막지 못한 더 드문 파일 시스템 경우(대소문자만 다른 링크, ACL, 하드 링크, 권한 000)였다. 셋째부터는 사용자가 정했고, 마지막 기각은 아래 알려진 문제로 남겼다.
- 모델 평가: 해당 없음. 이 저장소에는 모델 평가가 없다.

## 실제 환경에서 확인할 것
- 실제 프로젝트에서 `harness init`을 다시 실행해 `.claude/settings.json`이 생기거나 안내가 나오는지, Codex용 ai-sdlc에 Claude Code 블록이 없는지 본다. Claude Code는 그 폴더의 작업 공간 신뢰를 수락해야 hook이 돈다. 사용자가 한다.
- 실제 작업에서 hook 때문에 orchestration을 읽고 나눠 맡기는지, 띄운 수와 사용량이 감당할 만한지 여기에 적는다.
- lint hook을 실제로 켠 저장소에서 하위 에이전트가 hook에 막히지 않고, 부모가 마지막에 lint를 돌리는지 본다.
- Claude Code가 `Stop` hook의 1(명령을 찾지 못함)에서 막히지 않고 턴을 끝내는지 아직 손으로 기록하지 않았다. Codex는 Test에서 확인했다.
- 자동 승인 설정(Codex `approvals_reviewer = "auto_review"`, Claude Code auto 모드)이 없는 컴퓨터에서 하위 에이전트가 보고할 때마다 `blocked`가 되는지. 이 컴퓨터에서는 확인하지 못했다.
- 이전 주기에서 남은 것: R24 Codex. 세션 임시 폴더의 `r24-codex`에서 Codex가 lint 실패를 받아 고친 뒤에 끝나는지 본다. 사용자가 직접 한다.

## 알려진 문제
2026-11-29 사용자가 이번에는 고치지 않기로 했다.

이번 주기의 Deploy 검토와 수정에서 나온 것:

- **상위 `.claude`의 속성을 읽지 못하면, 없는 `settings.json`을 "이미 있음"으로 보고한다.** 재현: `.claude/settings.json`을 지우고 `chmod +a 'everyone deny readattr' .claude` 뒤 `harness init --lint-command true`. 파일 없이 `skipped (이미 있음)`과 안내를 내고 0으로 끝난다. 이번 주기 전에는 경로와 오류를 내고 1로 끝났다.
- **`HARNESS_SUBAGENT`가 있으면 git `pre-commit`도 lint를 건너뛴다.** 재현: lint 오류가 있는 파일을 두고 `HARNESS_SUBAGENT=1 git commit`. README와 cli spec에 적었다.
- **`harness init`을 동시에 두 번 돌리면 `Stop` hook이 사라질 수 있다.** 재현: lint 없는 `init`과 `init --lint-command true`를 같은 대상에서 겹쳐 실행. cli spec에 적었다.
- **`env PATH="$PATH"`는 부모 `PATH`에서 앞에 있는 같은 이름의 실행 파일을 하위 에이전트로 띄운다.** README와 spec에 적었다.
- **hook 명령이 다른 키에 있어도 안내를 생략한다.** 재현: 생성된 `settings.json`의 `UserPromptSubmit` 키를 `Stop`으로 바꾸고 `harness init`. `skipped`만 나온다. R35가 문자열이 있는지만 보기 때문이다.
- **`sh -e`로 `scripts/lint.sh`를 돌리면 안내 없이 끝난다.** 명령의 결과를 대입문으로 받기 때문이다. harness가 만드는 호출에는 `-e`가 없다.
- **하위 에이전트의 "읽기 전용"은 작업 글로만 정한다.** 실행 인자로 막지는 않는다.

이번 주기의 Test에서 나온 것:

- **hook 줄과 orchestration의 `description`에 본문의 "확인 명령 하나로 결과를 확인할 수 있는" 조건이 없다.** 기준 전체는 본문에 있다.
- **R32 오류는 원본의 파일 이름만 알리고 폴더나 줄은 알리지 않는다.** 원본을 고치는 사람은 이 저장소의 개발자뿐이다.

이전 주기의 점검에서 나온 것:

- **`--lint` 안내에 조건이 빠졌다.** 재현: `package.json`에 `scripts.lint`가 없는 git 저장소에서 `harness init < /dev/null`을 실행하면 마지막 줄이 `harness init --lint`를 권한다. 그대로 실행하면 "lint 스크립트를 찾지 못했습니다"와 함께 1로 끝난다.
- **`updated`가 덮어썼다는 뜻을 드러내지 않는다.** 재현: 설치된 `.claude/skills/ai-sdlc/SKILL.md`를 고치고 다시 실행하면 `updated`만 나온다. 고친 내용이 사라졌다는 말은 없다.
- **"돕니다"가 "돕다"로 읽힌다.** 재현: `harness init --lint-command true`의 신뢰 안내("…신뢰해야 돕니다"), git hook 안내("…lint를 돕니다"), 이번 주기에 더한 orchestration hook 신뢰 안내("…수락해야 돕니다"). 뜻은 "돈다(실행된다)"다.

이전 주기 `/code-review`의 사소한 지적:

- **lint용 hook이 빠져도 안내가 없다.** `.claude/settings.json`이나 `.codex/hooks.json`이 이미 있으면 `skipped`가 된다. orchestration hook의 안내는 나오지만 `Stop` hook이 빠졌다는 안내는 없다. 재현: `permissions`만 있는 `.claude/settings.json`을 둔 폴더에서 `harness init --lint-command true`.
- **git hook 안내 줄에 파일 검사가 없다.** 안내하는 `sh scripts/lint.sh`를 전역 `core.hooksPath`의 hook에 그대로 더하면, `scripts/lint.sh`가 없는 다른 저장소에서 커밋이 막힌다. 재현: `core.hooksPath`가 설정된 저장소에서 `harness init --lint-command true`를 실행하면 끝의 안내 줄이 그렇다.
- **하위 폴더에서 효과 없는 `--lint`를 안내한다.** 재현: `git init repo && mkdir repo/pkg && cd repo/pkg && harness init < /dev/null`. 마지막 줄이 `--lint`를 권하지만, 그대로 실행하면 R26 때문에 hook이 생기지 않는다.
- **질문에 답할 때 줄 편집이 안 된다.** 터미널에서 lint 명령을 치다 화살표 키를 누르면 `^[[D` 같은 문자가 `scripts/lint.sh`에 들어간다. 재현: `y`를 답한 뒤 명령을 치고 ←를 누른 다음 Enter.
- **`--lint=yes`의 오류 문구가 엉뚱하다.** 재현: `harness init --lint=yes`를 실행하면 `--lint-command에 한 줄짜리 명령을 주세요.`가 나온다.
- **BOM이 붙은 `package.json`에서는 기본 명령을 찾지 못한다.** 재현: UTF-8 BOM으로 시작하고 `scripts.lint`가 있는 `package.json`에서 `harness init --lint`를 실행하면 "lint 스크립트를 찾지 못했습니다"가 나온다.

## 성공 기준
`docs/orchestration-fanout/intent.md`의 성공 기준과 지금까지의 결과다. 세션 번호는 `plan.md`의 "증거" 절을 가리킨다.

| 성공 기준 | 결과 |
|---|---|
| 독립인 파일 셋을 고치는 요청에 셋 이상을 같은 폴더에서 동시에 띄우고, lint hook을 켠 저장소에서도 막히지 않고 범위 밖을 고치지 않는다 | 확인함. 세션 1 |
| 검토 요청에 관점별 검토자 둘 이상과 발견마다 검증자를 띄우고, 통과한 것만 보고한다 | 확인함. 세션 2. 이 주기의 Deploy 검토도 같은 방식이었다 |
| 답이 여럿일 수 있는 일에 안 둘 이상과 심사로 하나를 고른다 | 확인함. 세션 3의 둘째 시도 |
| 한 줄 고치기는 띄우지 않고 부모가 직접 한다 | 확인함. 세션 4 |
| hc 터미널 밖의 Claude Code는 Agent 도구로 셋 이상을 동시에 맡긴다 | 확인함. 세션 5 |
| Claude Code용 ai-sdlc에만 orchestration을 가리키는 줄이 있다 | 확인함. 자동 테스트(cli R32), 코드 검토 |
| 연습용 저장소의 한 줄 고치기에서 두 환경 모두 `intent.md`나 `plan.md`를 만들지 않고 고친 뒤 알린다 | 확인함. 세션 4와 6, 자동 테스트 |
| hook을 둔 저장소에서 새 세션 다섯 번 모두 orchestration을 읽고, `HARNESS_SUBAGENT`가 있으면 줄이 들어가지 않는다 | 확인함. R37 5/5, 자동 테스트(R36) |
| 두 번 고친 뒤에도 기각되면 사용자에게 묻는 규칙이 8.1에 있다 | 확인함. 코드 검토. 이 주기의 Deploy 수정에서 실제로 따랐다 |
| 지금까지의 동작은 그대로이고, `.claude/settings.json`은 lint 없이도 만든다 | 확인함. `pnpm test`. 다만 Deploy에서 사용자가 정한 두 가지가 바뀌었다. 하드 링크인 파일은 건너뛰고, 읽지 못하는 `settings.json`은 `skipped`와 안내로 둔다 |

배포 뒤에는 위 기준을 다음 실제 주기(이 저장소나 다른 프로젝트의 ai-sdlc 주기)에서 다시 확인해 여기에 적는다. 이전 주기(`lint-hook-option`)에서 남은 것은 R24 Codex 하나다.

## 이번 주기
- `orchestration-fanout`(2026-11-29 17:02 Plan 커밋 ~ 18:53 머지, 약 2시간). Plan 전의 인터뷰 시간은 재지 않았다.
- 승인 뒤 spec을 고친 횟수: 5번.
  - Test에서 셋: description(R1), 문서 발견, orchestration hook과 기각 규칙을 더한 Design(R35~R37).
  - Test에서 하나 더: R35 안내 문구.
  - Deploy에서 하나: 검토 수정과 사용자 결정 넷.
- 승인 뒤 plan을 고친 횟수: 6단계를 더한 1번. 나머지는 증거와 리스크 추가다.
- 테스트가 처음에 통과했는지: 6단계에서는 도움말 상수, spec 표지, R19·R20 기대값, init 결과 줄 때문에 처음에 실패했다. Deploy 수정에서는 두 작성자가 같은 폴더에서 일하는 동안, 다른 범위의 두 orchestration 사본이 잠시 달라 R29가 두 번 실패했다.
- 다음 주기에 Design에서 더 볼 것: 대상 파일이 일반 파일이 아닐 때(심볼릭 링크, 하드 링크, 권한, ACL) 어떻게 할지를 요구사항으로 먼저 정한다. 이번에는 검증할 때마다 그런 경우가 하나씩 새로 나와 여섯 번 되돌아갔다.

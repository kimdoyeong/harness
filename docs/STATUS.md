# Status

단계: **Maintain** (2026-11-29부터)

## 배포된 것
- `main`에 `lint-hook-option`을 머지했다(`b8c799d`, 2026-11-29). 같은 날 `origin/main`에 push했다.
- npm에 게시하지 않는다. `harness` 명령은 전역 링크(`pnpm add --global link:<저장소 경로>`)라서 머지한 내용이 바로 반영된다. `harness --help`의 첫 줄이 `사용법: harness init [--lint | --lint-command <명령>]`인 것을 확인했다.
- 이 저장소에 lint hook을 켰다.
  - 커밋된 것: `scripts/lint.sh`(명령 `pnpm run lint`), `.claude/settings.json`, `.codex/hooks.json`.
  - 커밋되지 않은 것: `.git/hooks/pre-commit`.
- 마이그레이션, 서비스, secret, 예약 작업은 없다.

## 배포 전 확인
- `pnpm test`: 82개 통과, 0개 실패. `src/` 줄 커버리지 99.68%.
- 증거는 모두 `docs/archive/lint-hook-option-plan-2026-11-29.md`의 "증거" 절에 있다.
  - 실제 터미널(pty): 질문 흐름, Ctrl-D, Ctrl-C.
  - R25: 이 저장소에서 주석이 든 파일을 커밋하면 `local/no-comments`로 막힌다(종료 코드 1).
  - R24 Claude Code: `claude -p` 1회(8턴, $0.45). `Stop` hook이 lint 오류를 돌려주자 Claude가 `var`를 `const`로 고친 뒤에 끝냈다.
  - 구현 맥락을 모르는 하위 에이전트 점검: 다섯 흐름 모두 spec과 같았다. 첫 사용자가 헷갈릴 점 7개 중 5개를 고쳤다.
  - `/code-review`: 중요 3개를 모두 처리했다. 두 개는 고쳤고, 커밋하지 않은 자기 의존 변경은 되돌렸다.
- 모델 평가: 해당 없음. 이 저장소에는 모델 평가가 없다.

## 실제 환경에서 확인할 것
- R24 Codex: 세션 임시 폴더의 `r24-codex`에서 프로젝트와 `Stop` hook을 신뢰한 뒤, `src/a.js 끝에 var x = 1; 한 줄을 더하고 끝내세요.`를 시킨다. Codex가 lint 실패를 받아 고친 뒤에 끝나는지 본다. 사용자가 직접 한다.
- 이 저장소에서 실제로 작업하는 동안 다음을 지켜본다.
  - lint 오류가 있는 커밋이 막히는가.
  - 신뢰한 Claude Code 세션이 lint 실패로 턴을 이어 가는가.
  - 커밋과 턴 끝이 눈에 띄게 느려지지 않는가. 4단계 커밋은 0.6초 걸렸다.
- 이 저장소를 Codex로 열 때 프로젝트와 hook을 신뢰한 뒤 `Stop` hook이 도는가.

## 알려진 문제
모두 `/code-review`의 사소한 지적이다. 2026-11-29 사용자가 이번에는 고치지 않기로 했다.

- **에이전트 hook이 빠져도 안내가 없다.** `.claude/settings.json`이나 `.codex/hooks.json`이 이미 있으면 `skipped`가 되는데, 신뢰 안내만 나온다. 재현: `permissions`만 있는 `.claude/settings.json`을 둔 폴더에서 `harness init --lint-command true`.
- **git hook 안내 줄에 파일 검사가 없다.** 안내하는 `sh scripts/lint.sh`를 전역 `core.hooksPath`의 hook에 그대로 더하면, `scripts/lint.sh`가 없는 다른 저장소에서 커밋이 막힌다. 재현: `core.hooksPath`가 설정된 저장소에서 `harness init --lint-command true`를 실행하면 끝의 안내 줄이 그렇다.
- **하위 폴더에서 효과 없는 `--lint`를 안내한다.** 재현: `git init repo && mkdir repo/pkg && cd repo/pkg && harness init < /dev/null`. 마지막 줄이 `--lint`를 권하지만, 그대로 실행하면 R26 때문에 hook이 생기지 않는다.
- **질문에 답할 때 줄 편집이 안 된다.** 터미널에서 lint 명령을 치다 화살표 키를 누르면 `^[[D` 같은 문자가 `scripts/lint.sh`에 들어간다. 재현: `y`를 답한 뒤 명령을 치고 ←를 누른 다음 Enter.
- **`--lint=yes`의 오류 문구가 엉뚱하다.** 재현: `harness init --lint=yes`를 실행하면 `--lint-command에 한 줄짜리 명령을 주세요.`가 나온다.
- **BOM이 붙은 `package.json`에서는 기본 명령을 찾지 못한다.** 재현: UTF-8 BOM으로 시작하고 `scripts.lint`가 있는 `package.json`에서 `harness init --lint`를 실행하면 "lint 스크립트를 찾지 못했습니다"가 나온다.

## 성공 기준
`docs/archive/lint-hook-option-intent-2026-11-29.md`의 성공 기준과 지금까지의 결과다.

| 성공 기준 | 결과 |
|---|---|
| 강제를 켠 프로젝트에서 lint 오류가 있는 커밋이 실패한다 | 확인함. 자동 테스트 R18, 이 저장소의 R25 |
| 에이전트가 끝내려다 lint 오류를 받고 고친 뒤 끝낸다 (Claude Code, Codex) | Claude Code는 확인함(R24). Codex는 아직 |
| 강제하지 않으면 hook 파일이 하나도 생기지 않는다 | 확인함. 자동 테스트 R13, R16, 하위 에이전트 점검 |
| 터미널이 아닌 곳에서 `--lint`로 묻지 않고 hook이 생긴다 | 확인함. 자동 테스트 R15, 이 저장소에 적용할 때 |
| 이 저장소에서 `harness init`으로 hook을 켜고 위 조건이 `pnpm lint`로 성립한다 | 커밋 쪽은 확인함(R25). 에이전트 쪽은 실제 작업에서 지켜본다 |

## 이번 주기
- `lint-hook-option`(2026-11-27 Plan ~ 2026-11-29 머지). 작업한 시간은 따로 재지 않았다.
- 승인 뒤 spec을 고친 횟수: 3번(Build 계획 중 우려 1~5, Test 단계 점검, Deploy 검토). plan을 승인 뒤 고친 횟수: 동작이 달라진 것 2번(R26 확인 위치, Ctrl-D 줄바꿈). 나머지는 증거 추가다.
- 테스트가 처음에 통과했는지: 1단계에서 도움말 비교 테스트가 spec 블록 추출 버그로 한 번 실패했다. 2·3단계는 처음부터 통과했다.
- 테스트는 통과했지만 검토와 점검에서 실제 버그가 나왔다. 브랜치를 함께 쓰는 `pre-commit`, 괄호로 시작하는 명령, ENOTDIR이다. 다음 주기에는 Design에서 셸에 끼워 넣는 문자열과 git 공유 상태(hook 폴더, 브랜치)를 더 꼼꼼히 본다.

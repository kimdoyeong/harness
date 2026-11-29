# Status

단계: **Maintain** (2026-11-29부터)

## 배포된 것
- `main`에 `orchestration-skill`을 머지했다(`3448e0a`, 2026-11-29). 같은 날 `origin/main`에 push했다.
  - 새 스킬: `.claude/skills/orchestration/`(원본), `.agents/skills/orchestration/`(이 저장소의 Codex용 사본).
  - `harness init`이 대상의 `.claude/skills/orchestration/`에만 스킬을 설치한다. 대상에 harness 표식(`installed-by: harness`)이 없는 같은 이름의 폴더가 있으면 건드리지 않는다. `PATH`에 `hc`가 없으면 안내 한 줄을 쓴다.
- 그 전에 `lint-hook-option`을 머지했다(`b8c799d`, 2026-11-29, push함). 이 저장소에 lint hook을 켰다. 커밋된 것은 `scripts/lint.sh`, `.claude/settings.json`, `.codex/hooks.json`이고, 커밋되지 않은 것은 `.git/hooks/pre-commit`이다.
- npm에 게시하지 않는다. `harness` 명령은 전역 링크라서 머지한 내용이 바로 반영된다. 머지 뒤 `harness --help`에 orchestration 줄이 나오는 것을 확인했다.
- 마이그레이션, 서비스, secret, 예약 작업은 없다.

## 배포 전 확인
- `pnpm test`: 108개 통과, 0개 실패. `src/` 줄 커버리지 99.71%. 머지한 `main`에서도 같다.
- 증거는 모두 `docs/archive/orchestration-skill-plan-2026-11-29.md`의 "증거"와 "Deploy 검토" 절에 있다.
  - 실제 세션(skills R11) 셋: (1) Codex 두 개, (2) `codex`가 없을 때 Claude Code 두 개, (3) hc 터미널 밖에서 Agent 도구. 셋 모두 통과했다.
  - 구현 맥락을 모르는 하위 에이전트(Codex) 점검: 네 흐름 모두 spec과 같았다. 헷갈리는 문구 4개 중 이번 변경인 hc 안내만 고쳤다.
  - `/code-review`: 중요 4개, 사소 6개를 모두 고쳤다. 같은 이름 스킬 덮어쓰기, lint hook과 동시 위임, 셸 변수, 보고 줄의 따옴표다.
  - 고친 뒤 세션 (1)을 다시 돌렸다. lint hook이 있다고 보고 하나씩 맡겼고, 작업 글과 보고가 heredoc으로 글자 그대로 오갔다.
- 모델 평가: 해당 없음. 이 저장소에는 모델 평가가 없다.

## 실제 환경에서 확인할 것
- 실제 프로젝트에서 `harness init`을 다시 실행해 `.claude/skills/orchestration/`이 생기는지 본다. 사용자가 한다.
- 실제 작업에서 Claude Code가 나눠 맡길 때 orchestration 스킬을 스스로 읽는지, 몇 번 쓰였는지 여기에 적는다.
- lint hook을 실제로 켠 저장소(이 저장소 포함)에서 하위 에이전트를 하나씩 맡기는지 본다. 연습에서는 아무것도 하지 않는 `scripts/lint.sh`만 두어 hook이 돌지 않았다. 그런 저장소에서는 Codex가 처음 뜰 때 "Hooks need review" 창이 뜨고, 부모가 사용자에게 묻는다.
- 자동 승인 설정(Codex `approvals_reviewer = "auto_review"`, Claude Code auto 모드)이 없는 컴퓨터에서는 하위 에이전트가 보고할 때마다 `blocked`가 된다. 이 컴퓨터에서는 확인하지 못했다.
- 이전 주기에서 남은 것:
  - R24 Codex: 세션 임시 폴더의 `r24-codex`에서 프로젝트와 `Stop` hook을 신뢰한 뒤, `src/a.js 끝에 var x = 1; 한 줄을 더하고 끝내세요.`를 시킨다. Codex가 lint 실패를 받아 고친 뒤에 끝나는지 본다. 사용자가 직접 한다.
  - 이 저장소에서 lint 오류가 있는 커밋이 막히는지, 신뢰한 Claude Code와 Codex 세션이 lint 실패로 턴을 이어 가는지, 커밋과 턴 끝이 눈에 띄게 느려지지 않는지 지켜본다.

## 알려진 문제
2026-11-29 사용자가 이번에는 고치지 않기로 했다.

이번 주기의 점검에서 나온 것(이전 주기의 문구):

- **`--lint` 안내에 조건이 빠졌다.** 재현: `package.json`에 `scripts.lint`가 없는 git 저장소에서 `harness init < /dev/null`을 실행하면 마지막 줄이 `harness init --lint`를 권한다. 그대로 실행하면 "lint 스크립트를 찾지 못했습니다"와 함께 1로 끝난다.
- **`updated`가 덮어썼다는 뜻을 드러내지 않는다.** 재현: 설치된 `.claude/skills/ai-sdlc/SKILL.md`를 고치고 다시 실행하면 `updated`만 나온다. 고친 내용이 사라졌다는 말은 없다.
- **"돕니다"가 "돕다"로 읽힌다.** 재현: `harness init --lint-command true`의 lint hook 신뢰 안내("…신뢰해야 돕니다")와 git hook 안내("…lint를 돕니다"). 뜻은 "돈다(실행된다)"다.

이전 주기 `/code-review`의 사소한 지적:

- **에이전트 hook이 빠져도 안내가 없다.** `.claude/settings.json`이나 `.codex/hooks.json`이 이미 있으면 `skipped`가 되는데, 신뢰 안내만 나온다. 재현: `permissions`만 있는 `.claude/settings.json`을 둔 폴더에서 `harness init --lint-command true`.
- **git hook 안내 줄에 파일 검사가 없다.** 안내하는 `sh scripts/lint.sh`를 전역 `core.hooksPath`의 hook에 그대로 더하면, `scripts/lint.sh`가 없는 다른 저장소에서 커밋이 막힌다. 재현: `core.hooksPath`가 설정된 저장소에서 `harness init --lint-command true`를 실행하면 끝의 안내 줄이 그렇다.
- **하위 폴더에서 효과 없는 `--lint`를 안내한다.** 재현: `git init repo && mkdir repo/pkg && cd repo/pkg && harness init < /dev/null`. 마지막 줄이 `--lint`를 권하지만, 그대로 실행하면 R26 때문에 hook이 생기지 않는다.
- **질문에 답할 때 줄 편집이 안 된다.** 터미널에서 lint 명령을 치다 화살표 키를 누르면 `^[[D` 같은 문자가 `scripts/lint.sh`에 들어간다. 재현: `y`를 답한 뒤 명령을 치고 ←를 누른 다음 Enter.
- **`--lint=yes`의 오류 문구가 엉뚱하다.** 재현: `harness init --lint=yes`를 실행하면 `--lint-command에 한 줄짜리 명령을 주세요.`가 나온다.
- **BOM이 붙은 `package.json`에서는 기본 명령을 찾지 못한다.** 재현: UTF-8 BOM으로 시작하고 `scripts.lint`가 있는 `package.json`에서 `harness init --lint`를 실행하면 "lint 스크립트를 찾지 못했습니다"가 나온다.

## 성공 기준
`docs/archive/orchestration-skill-intent-2026-11-29.md`의 성공 기준과 지금까지의 결과다.

| 성공 기준 | 결과 |
|---|---|
| 빈 폴더에서 `.claude/skills/orchestration/`만 생기고, 다시 실행하면 고친 파일이 돌아온다 | 확인함. 자동 테스트 cli R27, 링크된 `harness`로 직접 실행. 표식 없는 같은 이름 폴더는 건드리지 않는다(R31) |
| hc가 `PATH`에 없으면 안내 한 줄이 나오고 0으로 끝난다 | 확인함. 자동 테스트 cli R28 |
| hc 안의 Claude Code가 Codex 두 개를 띄워 기다리고, 확인하고, 정리한다 | 확인함. 실제 세션 (1), 검토 뒤 다시 돌린 (1) |
| `codex`가 없으면 Claude Code 하위 에이전트를 띄운다 | 확인함. 실제 세션 (2) |
| hc 터미널 밖에서는 Agent 도구로 맡긴다 | 확인함. 실제 세션 (3) |
| 원본과 사본이 다르면 `pnpm test`가 실패한다 | 확인함. 자동 테스트 cli R29 |

이전 주기(`lint-hook-option`)의 성공 기준 중 남은 것은 Codex가 lint 실패를 받고 고친 뒤 끝내는지(R24) 하나다. 나머지는 `docs/archive/lint-hook-option-intent-2026-11-29.md`의 기준대로 확인했다.

## 이번 주기
- `orchestration-skill`(2026-11-29 Plan ~ 2026-11-29 머지). 작업한 시간은 따로 재지 않았다.
- 승인 뒤 spec을 고친 횟수: 2번. Test 단계(Codex 시작 창의 빈 상태, hc 안내 문구)와 Deploy 검토(R31, lint hook이 있을 때 하나씩, 따옴표, 셸 변수)였다. plan을 승인 뒤 고친 것: 이 컴퓨터에서 Claude Code 하위 에이전트가 막힌다는 리스크를 바로잡은 것 1번. 나머지는 증거 추가다.
- 테스트가 처음에 통과했는지: 2단계에서 `run()`을 직접 부르는 테스트 하나가 새 필수 옵션을 빠뜨려 타입 검사가 한 번 실패했다. 나머지는 처음부터 통과했다.
- 실제 세션은 통과했지만, 검토에서 실제 버그가 나왔다. 대상의 같은 이름 스킬을 덮어쓰는 것, 스킬이 적은 셸 명령의 따옴표와 변수, 같은 저장소의 lint hook과 동시 위임의 충돌이다. 다음 주기에는 두 가지를 Design에서 본다. 첫째, 이 저장소의 다른 기능(lint hook 등)과 대상에 이미 있는 것과 부딪히는지. 둘째, 스킬과 문서에 적은 명령을 그대로 복사해 실행해 보는 것.

# Intent: lint hook 강제 옵션
Author: Doyeong Kim (저장소 소유자). Status: approved (2026-11-27).

## Problem
`harness init`으로 준비한 프로젝트에서 lint가 돌았는지 아무것도 확인하지 않는다.

- 요청: "hook에 lint를 강제할 것인지 묻는 옵션 필요."
- 계기(인터뷰에서 고른 답): lint 누락, 수동 설정이 번거로움.
  - lint를 돌리지 않은 채 작업이 끝나거나 커밋되는 일이 있다.
  - hook 설정을 프로젝트마다 손으로 만드는 일이 번거롭다.
- `ai-sdlc` 스킬의 Maintain 5단계는 "반드시 지켜져야 하는 것은 hook으로 강제하자고 사용자에게 제안한다"고 하지만, 지금 `harness init`은 hook을 만들지 않는다(`src/init.ts`).

## Proposed outcome
`harness init`이 lint를 hook으로 강제할지 묻고, 강제하기로 하면 lint가 실패하는 변경이 커밋되거나 에이전트 작업으로 끝나지 않는다.

hook은 두 종류다(인터뷰에서 고른 답).

1. git hook: 커밋할 때 lint를 돌린다. 사람과 에이전트 모두에게 적용된다.
2. 에이전트 hook: 에이전트가 작업을 끝낼 때 lint를 돌린다(인터뷰에서 고른 답: "작업을 끝낼 때"). Claude Code와 Codex 둘 다에 만든다. 사용자의 말: "Codex에도 있다."

묻는 방식(인터뷰에서 고른 답): "실행 중 대화가 기본, 대화를 띄울 상황이 아닌 경우 --lint 플래그."

lint가 실패하면 막는다(인터뷰에서 고른 답). 커밋은 실패하고, 에이전트는 lint 오류를 돌려받아 고칠 때까지 작업을 끝내지 못한다.

**성공 기준:**

- 강제하기로 고른 프로젝트에서 lint 오류가 있는 파일을 커밋하면 커밋이 실패한다. 확인: 임시 저장소에서 `harness init` 뒤 lint 오류를 넣고 `git commit`의 종료 코드.
- 같은 프로젝트에서 에이전트에게 lint 오류가 생기는 수정을 시키면, 에이전트가 작업을 끝내려 할 때 오류를 돌려받고 고친 뒤에야 끝낸다. Claude Code와 Codex 각각에서 확인한다. 확인: 실제 에이전트 세션의 기록.
- 강제하지 않기로 고르면 hook 파일이 하나도 생기지 않는다. 확인: 실행 뒤 파일 목록.
- 대화를 띄울 수 없는 곳에서 `harness init --lint`로 실행하면 묻지 않고 hook이 생긴다. 확인: stdin을 파이프로 주고 실행한 뒤 파일 목록.
- 이 harness 저장소에서도 `harness init`으로 lint hook을 켜고, 위 두 조건이 이 저장소의 `pnpm lint`로 성립한다(인터뷰에서 고른 답). 확인: 이 저장소에서 주석을 넣어 커밋해 본다(`local/no-comments` 규칙에 걸린다).

## Affected users and systems
- 쓰는 사람: `harness init`을 실행하는 본인.
- 바뀌는 것: `harness init`의 동작, 출력, 도움말(`docs/specs/cli.md`). 대상 프로젝트에 git hook과 에이전트 hook 설정 파일이 생긴다.
- 이 저장소: 기능을 만든 뒤 이 저장소에도 lint hook을 켠다.
- 외부 서비스: 없음.

## Constraints
- 강제 여부는 `harness init`에서 정한다. 스킬 절차 안에서 묻는 기능은 이번 범위가 아니다(인터뷰에서 고른 답).
- 대상에 에이전트 hook 설정이나 git pre-commit hook이 이미 있으면 건드리지 않고 `skipped`로 보고한다(인터뷰에서 고른 답). 합치는 일은 사용자가 한다.
- 지금의 동작(스킬은 덮어쓰고, docs와 `AGENTS.md`는 이미 있으면 건드리지 않는다)은 그대로 둔다.
- 대상 폴더 밖에 쓰지 않고 네트워크를 쓰지 않는다(`docs/specs/cli.md` R7).

## Open questions
Design에서 정할 것:

1. hook이 실행할 lint 명령은 어디서 오는가? init 시점에는 대상의 lint 명령을 모른다(`AGENTS.md`의 명령은 `<TODO>`로 생긴다). 후보: init이 물어서 입력받기, `package.json`의 `lint` 스크립트 감지, `<TODO>`로 남기기. (인터뷰에서 Design으로 넘기기로 했다)
2. "대화를 띄울 상황이 아닌 경우"를 어떻게 판단하는가? (예: stdin이 터미널이 아님) 그때 `--lint`가 없으면 강제하지 않는 것으로 하는가? `--lint`는 지금 spec이 범위 밖으로 둔 옵션(`--force` 등)에 대한 예외가 된다.
3. Codex hook의 설정 파일 위치, 형식, "작업을 끝낼 때"에 해당하는 이벤트는 무엇인가? Claude Code는 `.claude/settings.json`의 `Stop` hook이다. 둘 다 Design에서 문서로 확인한다.
4. git hook은 어떻게 설치하는가? `.git/hooks/pre-commit`은 커밋되지 않아 clone하면 사라진다. 저장소에 hook 파일을 두고 `core.hooksPath`를 쓰는 방식 등과 비교한다. 대상이 git 저장소가 아니면 어떻게 하는가?
5. 강제하기로 한 뒤 다시 `harness init`을 실행하면 또 묻는가? 이미 강제 중인지 어떻게 아는가?

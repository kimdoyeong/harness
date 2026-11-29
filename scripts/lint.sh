#!/bin/sh
[ -n "${HARNESS_SUBAGENT:-}" ] && exit 0
cd "$(dirname "$0")/.." || exit 2
harness_lint() {
  pnpm run lint
}
output=$(harness_lint 2>&1)
code=$?
[ "$code" -eq 0 ] && exit 0
if [ "$code" -eq 126 ] || [ "$code" -eq 127 ]; then
  printf 'lint 명령을 실행하지 못해 검사하지 못했습니다(종료 코드 %s). PATH에 명령이 있고 실행할 수 있는지 확인하세요.\n%s\n' "$code" "$output" >&2
  exit 1
fi
printf 'lint가 실패했습니다. 아래 오류를 고치세요.\n%s\n' "$output" >&2
exit 2

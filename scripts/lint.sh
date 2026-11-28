#!/bin/sh
cd "$(dirname "$0")/.." || exit 2
harness_lint() {
  pnpm run lint
}
if output=$(harness_lint 2>&1); then
  exit 0
fi
printf 'lint가 실패했습니다. 아래 오류를 고치세요.\n%s\n' "$output" >&2
exit 2

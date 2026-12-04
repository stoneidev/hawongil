#!/usr/bin/env bash
# flow-gate (Claude Code Stop hook): prototype/ 또는 점검 스크립트가 바뀌었으면 점검 4종을 돌리고,
# 하나라도 실패하면 작업 종료를 막는다(exit 2 → stderr 내용이 Claude에게 전달됨).
# - 바뀐 게 없으면(마지막 통과 때와 내용 해시가 같으면) 즉시 통과
# - 같은 변경에서 3번 연속 실패하면 무한 반복을 막기 위해 더 막지 않고 경고만 남김
# 수동 실행: bash tools/flow_gate.sh < /dev/null
set -u
cd "$(dirname "$0")/.." || exit 0
STATE=tools/.flow-gate
mkdir -p "$STATE"
cat >/dev/null 2>&1 || true   # hook stdin(JSON)은 쓰지 않음

# 캐시 무효화용 버전 번호를 먼저 갱신(index.html이 바뀔 수 있으므로 해시 계산 전에)
python3 -I scripts/stamp_versions.py >/dev/null 2>&1

hash=$(find prototype tools/e2e_browser.mjs tools/ui_check.mjs tools/serve.mjs scripts/e2e_smoke.mjs -type f \
  \( -name '*.js' -o -name '*.cjs' -o -name '*.mjs' -o -name '*.css' -o -name '*.html' \) -print0 \
  | sort -z | xargs -0 sha256sum | sha256sum | cut -c1-16)

[ "$(cat "$STATE/pass" 2>/dev/null)" = "$hash" ] && exit 0

fails=$(cat "$STATE/fails-$hash" 2>/dev/null || echo 0)
if [ "$fails" -ge 3 ]; then
  echo '{"systemMessage":"flow-gate: 같은 변경에서 3번 연속 점검이 실패해 더 막지 않아요. tools/.flow-gate/last.log 를 확인하세요."}'
  exit 0
fi

LOG="$STATE/last.log"
: >"$LOG"
failed=""
run() { # $1 이름, $2 제한시간(초), $3.. 명령
  local name=$1 limit=$2; shift 2
  echo "===== $name" >>"$LOG"
  if ! timeout "$limit" "$@" >>"$LOG" 2>&1; then failed="$failed $name"; fi
}
run core.test   120 node --test prototype/core.test.cjs
run e2e_smoke   120 node scripts/e2e_smoke.mjs
run e2e_browser 300 node tools/e2e_browser.mjs
run ui_check    600 node tools/ui_check.mjs

if [ -z "$failed" ]; then
  echo "$hash" >"$STATE/pass"
  rm -f "$STATE"/fails-*
  echo '{"systemMessage":"flow-gate: 흐름·화면 점검 4종 통과"}'
  exit 0
fi

echo $((fails + 1)) >"$STATE/fails-$hash"
{
  echo "flow-gate: prototype이 바뀌었는데 점검이 실패했어요 →$failed"
  echo "고친 뒤 다시 끝내 주세요. 전체 로그: tools/.flow-gate/last.log (flow-feature skill 6단계 참고)"
  echo "----- 실패 줄 -----"
  grep -nE "✘|not ok|위반|Error|assert" "$LOG" | head -30
} >&2
exit 2

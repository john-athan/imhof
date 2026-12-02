#!/bin/sh
# Every check imhof has. Run it directly, through `oss check imhof`, or let CI call it.
#   tools/validate.sh [app] [android]
set -eu
cd "$(dirname "$0")/.."
for part in ${*:-app android}; do
  case "$part" in
    app) printf '\n== app: tests and build\n'; (cd app && bun install --frozen-lockfile && bun test && bun run build.ts) ;;
    android) printf '\n== android: lint and unit tests\n'; [ -f app/dist/index.html ] || (cd app && bun install --frozen-lockfile && bun run build.ts); android/tools/validate.sh ;;
    *) echo "unknown part: $part (app, android)"; exit 2 ;;
  esac
done
printf '\nvalidate: everything passes\n'

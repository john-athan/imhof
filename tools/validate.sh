#!/bin/sh
# Every check imhof has. Run it directly, through `oss check imhof`, or let CI call it.
#   tools/validate.sh [app] [android]
# The store metadata and secret checks are quick and run on every call.
set -eu
cd "$(dirname "$0")/.."

printf '\n== store metadata and secrets\n'
code=$(sed -n 's/^[[:space:]]*versionCode[[:space:]]*=[[:space:]]*\([0-9][0-9]*\).*/\1/p' android/app/build.gradle.kts | head -1)
[ -n "$code" ] || { echo "no versionCode in android/app/build.gradle.kts"; exit 1; }
for loc in en-US de-DE; do
  d=fastlane/metadata/android/$loc
  for f in title.txt short_description.txt full_description.txt "changelogs/$code.txt"; do
    [ -s "$d/$f" ] || { echo "missing or empty: $d/$f"; exit 1; }
  done
  [ "$(wc -m < "$d/short_description.txt")" -le 80 ] || { echo "$d/short_description.txt is over 80 characters"; exit 1; }
done
bad=$(git ls-files | grep -E '\.(jks|keystore)$|(^|/)keystore\.properties$|(^|/)local\.properties$' || true)
[ -z "$bad" ] || { echo "tracked secret or local file: $bad"; exit 1; }
echo "fastlane complete for versionCode $code; no keystore tracked"

for part in ${*:-app android}; do
  case "$part" in
    app) printf '\n== app: tests and build\n'; (cd app && bun install --frozen-lockfile && bun test && bun run build.ts) ;;
    android) printf '\n== android: lint and unit tests\n'; [ -f app/dist/index.html ] || (cd app && bun install --frozen-lockfile && bun run build.ts); android/tools/validate.sh ;;
    *) echo "unknown part: $part (app, android)"; exit 2 ;;
  esac
done
printf '\nvalidate: everything passes\n'

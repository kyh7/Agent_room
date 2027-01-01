#!/bin/bash
# Private, fresh room. Never stop the user's app or connect to its socket.
set -euo pipefail
cd "$(dirname "$0")/../.."
seconds=${1:-601}
mode=${2:-idle}
avatar=${3:-bule}
[[ "$avatar" =~ ^(bule|runner|kitten|usagi|hachi|bear)$ ]] || exit 2
[[ "$seconds" =~ ^[1-9][0-9]*$ && ("$mode" == idle || "$mode" == auto) ]] || exit 2
work=$(mktemp -d /private/tmp/bule.XXXXXX)
pid=
nodepid=
finish() {
  if [[ -n "$pid" && "$(ps -p "$pid" -o comm=)" == "$app/Contents/MacOS/BULE" ]]; then
    if [[ -n "$nodepid" && "$(ps -p "$nodepid" -o ppid= | tr -d ' ')" == "$pid" ]]; then
      kill "$nodepid" 2>/dev/null || true
    fi
    kill "$pid" 2>/dev/null || true
    wait "$pid" 2>/dev/null || true
  fi
  rm -rf -- "$work"
}
trap finish EXIT
clang -O2 tests/perf/sample.c -o "$work/sample"
app="$work/BULE.app"
cp -R BULE.app "$app"
plutil -replace ProjectRoot -string "$work" "$app/Contents/Info.plist"
plutil -replace CFBundleIdentifier -string local.foiberh.bule.perftest "$app/Contents/Info.plist"
codesign --force --sign - "$app"
mkdir -p "$work/.bule" test-results
node --input-type=module - "$work/.bule/life.json" "$mode" <<'NODE'
import { initial } from './service/engine.js'
import { writeFileSync } from 'node:fs'
const s = initial(null, Date.now())
const auto = process.argv[3] === 'auto'
Object.assign(s.room.settings, { auto, weather: 'clear', fixedMinute: 720 })
if (!auto) s.event.until = null
writeFileSync(process.argv[2], JSON.stringify(s))
NODE
"$app/Contents/MacOS/BULE" -menuAvatar "$avatar" > "$work/output" 2>&1 &
pid=$!
sleep 5
nodepid=$(cat "$work/.bule/owner")
[[ "$(ps -p "$nodepid" -o ppid= | tr -d ' ')" == "$pid" ]]
output="test-results/menu-$mode-$avatar-$(date +%Y%m%d-%H%M%S)-$$.csv"
echo "BULE $pid + Node $nodepid → $output"
"$work/sample" "$seconds" "$pid" "$nodepid" > "$output"
node tests/perf/summary.js "$output"

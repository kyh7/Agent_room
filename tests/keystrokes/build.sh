#!/bin/bash
set -euo pipefail
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
xcrun swiftc -swift-version 5 -module-cache-path "$work/modules" -target arm64-apple-macosx14 \
  macos/KeystrokeStats.swift tests/keystrokes/main.swift -o "$work/test-keystrokes"
"$work/test-keystrokes"

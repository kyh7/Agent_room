#!/bin/bash
set -euo pipefail
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
xcrun swiftc -swift-version 5 -module-cache-path "$work/modules" -target arm64-apple-macosx14 macos/Fireworks.swift tests/fireworks/main.swift -o "$work/test-fireworks"
"$work/test-fireworks"

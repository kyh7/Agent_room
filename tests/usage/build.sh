#!/bin/bash
set -euo pipefail
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
xcrun swiftc -module-cache-path "$work/modules" macos/ScreenUsage.swift tests/usage/main.swift -o "$work/test-usage"
"$work/test-usage"

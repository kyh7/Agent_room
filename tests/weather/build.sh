#!/bin/bash
set -euo pipefail
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
mkdir -p test-results/local
xcrun swiftc -swift-version 5 -module-cache-path "$work/modules" -target arm64-apple-macosx14 \
  macos/{Channel,LocalWeather,Panel,BannerWeather,Portrait,MenuAvatar,ScreenUsage,KeystrokeStats}.swift tests/weather/main.swift \
  -o "$work/test-weather"
"$work/test-weather" --schedule
BULE_WEATHER_TEST="$work/test-weather" node tests/weather/paired.js "$@"

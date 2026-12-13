#!/bin/bash
set -eu
mkdir -p macos/.build/modules test-results/local
xcrun swiftc -swift-version 5 -module-cache-path macos/.build/modules -target arm64-apple-macosx14 \
  macos/{Channel,LocalWeather,Panel,BannerWeather,Portrait,ScreenUsage}.swift tests/weather/main.swift \
  -o macos/.build/test-weather
macos/.build/test-weather --schedule

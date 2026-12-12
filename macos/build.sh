#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
cache=macos/.build
runtime="$cache/runtime"
mkdir -p "$runtime" "$cache/modules"
version=node-v24.14.0-darwin-arm64
archive="$runtime/$version.tar.gz"
if [[ ! -f "$archive" ]]; then
  curl --fail --location "https://nodejs.org/dist/v24.14.0/$version.tar.gz" -o "$archive.part"
  mv "$archive.part" "$archive"
fi
echo "a1a54f46a750d2523d628d924aab61758a51c9dad3e0238beb14141be9615dd3  $archive" | shasum -a 256 -c -
tar -xzf "$archive" --strip-components=1 -C "$runtime" "$version/bin/node" "$version/LICENSE"
npm run build
out="$cache/BULE.app/Contents"
mkdir -p "$out"/{MacOS,Resources,Helpers}
cp macos/Info.plist "$out/"
plutil -replace ProjectRoot -string "$PWD" "$out/Info.plist"
cp "$runtime/bin/node" "$out/Helpers/node"
cp "$runtime/LICENSE" "$out/Resources/Node-LICENSE"
node_modules/.bin/esbuild service/server.js --bundle --platform=node --format=esm --target=node24 --outfile="$out/Resources/service.mjs"
rsync -a --delete dist/ "$out/Resources/web/"
xcrun swiftc -swift-version 5 -O -module-cache-path "$cache/modules" -target arm64-apple-macosx14 macos/*.swift -o "$out/MacOS/BULE"
xcrun swiftc -module-cache-path "$cache/modules" macos/Channel.swift macos/Portrait.swift macos/artwork/main.swift -o "$cache/artwork"
"$cache/artwork"
iconutil -c icns "$cache/BULE.iconset" -o "$out/Resources/BULE.icns"
codesign --force --sign - "$cache/BULE.app"
codesign --verify --deep --strict "$cache/BULE.app"
rsync -a --delete "$cache/BULE.app/" BULE.app/
codesign --verify --deep --strict BULE.app
echo "Built $PWD/BULE.app"

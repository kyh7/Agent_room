#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p macos/.build
stage=$(mktemp -d "$PWD/macos/.build/build.XXXXXX")
app="$stage/BULE.app"
out="$app/Contents"
old="$stage/previous.app"
finish() {
  # Never discard the last working copy on an interrupted installation.
  if [[ -e "$old" ]]; then
    if [[ ! -e BULE.app ]]; then mv "$old" BULE.app; fi
    if [[ -e "$old" ]]; then echo "Previous bundle retained in $old" >&2; return; fi
  fi
  rm -rf -- "$stage"
}
trap finish EXIT
mkdir -p "$out"/{MacOS,Resources,Helpers} "$stage/modules"
version=node-v24.14.0-darwin-arm64
archive="$stage/$version.tar.gz"
verify() { echo "$1  $2" | shasum -a 256 -c -; }
runtime() {
  verify 20a18709f0154d668f1bd6f6ea8c2a7ae001447b4b2c339732f22e57a8767a55 "$1/Helpers/node" &&
    verify 4573185d56580da2b890ba34a85a409257640f1c5632eade4300137266194d18 "$1/Resources/Node-LICENSE"
}
if runtime BULE.app/Contents 2>/dev/null; then
  cp BULE.app/Contents/Helpers/node "$out/Helpers/node"
  cp BULE.app/Contents/Resources/Node-LICENSE "$out/Resources/"
else
  curl --fail --location "https://nodejs.org/dist/v24.14.0/$version.tar.gz" -o "$archive"
  verify a1a54f46a750d2523d628d924aab61758a51c9dad3e0238beb14141be9615dd3 "$archive"
  tar -xzf "$archive" -C "$stage" "$version/bin/node" "$version/LICENSE"
  mv "$stage/$version/bin/node" "$out/Helpers/node"
  mv "$stage/$version/LICENSE" "$out/Resources/Node-LICENSE"
fi
runtime "$out"
npm run build
cp macos/Info.plist "$out/"
plutil -replace ProjectRoot -string "$PWD" "$out/Info.plist"
node_modules/.bin/esbuild service/server.js --bundle --platform=node --format=esm --target=node24 --minify --outfile="$out/Resources/service.mjs"
cp -R dist "$out/Resources/web"
xcrun swiftc -swift-version 5 -O -whole-module-optimization -module-cache-path "$stage/modules" -target arm64-apple-macosx14 macos/*.swift -o "$out/MacOS/BULE"
xcrun swiftc -module-cache-path "$stage/modules" macos/Channel.swift macos/Portrait.swift macos/artwork/main.swift -o "$stage/artwork"
"$stage/artwork" "$stage/BULE.iconset"
iconutil -c icns "$stage/BULE.iconset" -o "$out/Resources/BULE.icns"
sign_id=${BULE_SIGN_IDENTITY:-}
if [[ -z "$sign_id" ]]; then
  if security find-identity -v -p codesigning 2>/dev/null | grep -Fq '"BULE Local"'; then
    sign_id="BULE Local"
  else
    sign_id="-"
  fi
fi
codesign --force --sign "$sign_id" "$app"
echo "Signed with $sign_id"
codesign --verify --deep --strict "$app"
"$out/Helpers/node" --check "$out/Resources/service.mjs"
test -s "$out/Resources/web/index.html"
if [[ -e BULE.app ]]; then
  [[ ! -L BULE.app && $(plutil -extract CFBundleIdentifier raw BULE.app/Contents/Info.plist) == local.foiberh.bule ]]
  codesign --verify --deep --strict BULE.app
  mv BULE.app "$old"
fi
mv "$app" BULE.app
if ! codesign --verify --deep --strict BULE.app; then
  mv BULE.app "$app"
  exit 1
fi
if [[ -e "$old" ]]; then rm -rf -- "$old"; fi
node scripts/clean.js --apply --stale
echo "Built $PWD/BULE.app"

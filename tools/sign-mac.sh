#!/bin/bash
# Run from apps/desktop in the protected mac-signing job.
set -euo pipefail
: "${CSC_LINK:?Missing CSC_LINK}" "${CSC_KEY_PASSWORD:?Missing certificate password}"
: "${APPLE_ID:?Missing Apple ID}" "${APPLE_APP_SPECIFIC_PASSWORD:?Missing app-specific password}"
: "${APPLE_TEAM_ID:?Missing Apple team ID}"
[[ "$APPLE_TEAM_ID" =~ ^[A-Z0-9]{10}$ ]] || { echo "Invalid Apple team ID" >&2; exit 1; }

# electron-builder notarizes and staples the app before it builds the disk image.
npx --no-install electron-builder --mac --arm64 --publish never \
  --config.forceCodeSigning=true --config.mac.type=distribution \
  --config.mac.identity="$APPLE_TEAM_ID" --config.mac.hardenedRuntime=true \
  --config.mac.entitlements=build/release-entitlements.plist \
  --config.mac.entitlementsInherit=build/release-entitlements.plist \
  --config.mac.notarize=true --config.dmg.sign=true

app=release/mac-arm64/Deskmood.app
dmg=release/Deskmood-mac-apple-silicon.dmg
codesign --verify --deep --strict "$app"
for target in "$app" "$dmg"; do
  details="$(codesign -dv --verbose=4 "$target" 2>&1)"
  grep -q '^Authority=Developer ID Application:' <<< "$details"
  grep -Fxq "TeamIdentifier=$APPLE_TEAM_ID" <<< "$details"
done
xcrun stapler validate "$app"
spctl --assess --type execute --verbose=2 "$app"

# Submit the final signed container too, including a ticket for offline installs.
xcrun notarytool submit "$dmg" --apple-id "$APPLE_ID" --team-id "$APPLE_TEAM_ID" \
  --password "$APPLE_APP_SPECIFIC_PASSWORD" --wait --output-format json |
  jq -e '.status == "Accepted"'
xcrun stapler staple "$dmg"
xcrun stapler validate "$dmg"
codesign --verify --strict "$dmg"
spctl --assess --type open --context context:primary-signature --verbose=2 "$dmg"

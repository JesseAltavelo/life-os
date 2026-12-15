#!/bin/bash
# Re-signs and installs the Life OS iPhone app with Xcode (free Apple ID, 7-day profiles).
# Runs daily from launchd (~/Library/LaunchAgents/com.jroque.lifeos.resign.plist).
# Does nothing while the installed profile has more than 24 hours left. Use --force to always run.
# Needs: Mac logged in, Apple ID in Xcode › Settings › Apple Accounts, iPhone on the same Wi-Fi or on the cable.
cd "$(dirname "$0")" || exit 1
export PATH=/usr/bin:/bin:/usr/sbin:/sbin
DEV=00008150-000138E00208401C
ID=com.jroque.lifeos.XF68874J25
APP=build/xc/Build/Products/Debug-iphoneos/LifeOS.app
LOG=build/resign.log
PROF="$HOME/Library/Developer/Xcode/UserData/Provisioning Profiles"
mkdir -p build
log(){ echo "$(date '+%Y-%m-%d %H:%M') $*" >> "$LOG"; }
fail(){ log "FAIL: $*"; osascript -e "display notification \"$*\" with title \"Life OS re-sign failed\" sound name \"Basso\"" ; exit 1; }

left=0
if [ -f "$APP/embedded.mobileprovision" ]; then
  exp=$(security cms -D -i "$APP/embedded.mobileprovision" 2>/dev/null | plutil -extract ExpirationDate raw -o - -)
  left=$(( ( $(date -j -u -f '%Y-%m-%dT%H:%M:%SZ' "$exp" +%s) - $(date +%s) ) / 3600 ))
fi
if [ "$1" != "--force" ] && [ "$left" -gt 24 ]; then log "ok, ${left} h left"; exit 0; fi

# Remove the cached profiles for Life OS so Xcode makes fresh 7-day ones.
for f in "$PROF"/*.mobileprovision; do
  [ -f "$f" ] || continue
  security cms -D -i "$f" 2>/dev/null | grep -q "XF68874J25.$ID\|XF68874J25.$ID.widgets" && rm -f "$f"
done

xcrun devicectl list devices 2>/dev/null | grep -Eq "$DEV.*(available|connected)" || fail "iPhone not reachable. Unlock it on the same Wi-Fi or plug it in, then run ios/resign.sh --force"
xcodebuild -project LifeOS.xcodeproj -scheme LifeOS -configuration Debug -destination "id=$DEV" -derivedDataPath build/xc \
  -allowProvisioningUpdates -allowProvisioningDeviceRegistration build > build/resign-build.log 2>&1 || fail "Build or signing failed (see ios/build/resign-build.log)"
xcrun devicectl device install app --device "$DEV" "$APP" > build/resign-install.log 2>&1 || fail "Install failed. Unlock the iPhone, then run ios/resign.sh --force"
exp=$(security cms -D -i "$APP/embedded.mobileprovision" 2>/dev/null | plutil -extract ExpirationDate raw -o - -)
log "re-signed and installed, valid until $exp"

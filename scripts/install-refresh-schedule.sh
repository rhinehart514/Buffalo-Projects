#!/usr/bin/env bash
# Install (or remove with --uninstall) the daily 7:17 AM data refresh on macOS.
# The installed wrapper runs main's scripts/refresh-data.sh, and stands down when
# REFRESH_RUNNER=sandbox (see docs/operations.md#refresh).
# launchd runs a missed job when the Mac wakes, so a sleeping laptop catches up.
set -euo pipefail

LABEL="com.buffaloprojects.refresh"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
SCRIPT="$HOME/.buffalo-projects/refresh-data-local.sh"
SOURCE="$(cd "$(dirname "$0")" && pwd)/refresh-data-local.sh"

if [[ "${1:-}" == "--uninstall" ]]; then
  launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
  rm -f "$PLIST"
  echo "Removed $LABEL."
  exit 0
fi

# Run a stable copy so switching branches in a checkout can't change the job.
mkdir -p "$(dirname "$SCRIPT")" "$HOME/Library/LaunchAgents" "$HOME/Library/Logs/buffalo-projects"
cp "$SOURCE" "$SCRIPT"
chmod 755 "$SCRIPT"

cat > "$PLIST" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>$LABEL</string>
  <key>ProgramArguments</key>
  <array><string>/bin/bash</string><string>$SCRIPT</string></array>
  <key>StartCalendarInterval</key>
  <dict><key>Hour</key><integer>7</integer><key>Minute</key><integer>17</integer></dict>
  <key>StandardOutPath</key><string>$HOME/Library/Logs/buffalo-projects/launchd.log</string>
  <key>StandardErrorPath</key><string>$HOME/Library/Logs/buffalo-projects/launchd.log</string>
</dict>
</plist>
PLIST

launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
launchctl bootstrap "gui/$(id -u)" "$PLIST"
echo "Installed $LABEL: daily at 7:17 AM. Run now with: launchctl kickstart gui/$(id -u)/$LABEL"

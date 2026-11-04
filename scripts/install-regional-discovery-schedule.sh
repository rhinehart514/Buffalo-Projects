#!/usr/bin/env bash
# Local read-only acquisition only. Separate from the production refresh runner.
set -euo pipefail
LABEL="com.buffaloprojects.regional-discovery"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
PROJECT_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
if [[ "${1:-}" == "--uninstall" ]]; then
  launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
  rm -f "$PLIST"
  echo "Removed $LABEL"
  exit 0
fi
NODE_BIN="$(command -v node)"
export PROJECT_ROOT NODE_BIN PLIST LABEL
python3 - <<'PY'
import os, plistlib
from pathlib import Path
root=Path(os.environ['PROJECT_ROOT']); state=root/'apps/web/.cache/regional-discovery'
if not (state/'engine.sqlite').exists(): raise SystemExit('Run and validate discovery before installing schedule')
logs=Path.home()/'Library/Logs/buffalo-projects'; logs.mkdir(parents=True,exist_ok=True)
plist=Path(os.environ['PLIST']);plist.parent.mkdir(parents=True,exist_ok=True)
config={'Label':os.environ['LABEL'],'ProgramArguments':[os.environ['NODE_BIN'],'--import',str(root/'apps/web/node_modules/tsx/dist/loader.mjs'),str(root/'apps/web/scripts/regional-discovery.ts'),'run','--max-sources=40'],'WorkingDirectory':str(root/'apps/web'),'StartInterval':900,'RunAtLoad':True,'ProcessType':'Background','StandardOutPath':str(logs/'regional-discovery.log'),'StandardErrorPath':str(logs/'regional-discovery-error.log'),'EnvironmentVariables':{'PATH':str(Path(os.environ['NODE_BIN']).parent)+':/usr/bin:/bin','NODE_ENV':'production'}}
with plist.open('wb') as f: plistlib.dump(config,f)
PY
plutil -lint "$PLIST"
launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
launchctl bootstrap "gui/$(id -u)" "$PLIST"
echo "Installed $LABEL: bounded 40-source cycles every 15 minutes while this Mac is available."

#!/usr/bin/env bash
set -euo pipefail
REPOJ="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
WIN="/mnt/c/Tools/SteelClock/steelclock-v1.7.6.2-windows-amd64"
WIN_PATH='C:\Tools\SteelClock\steelclock-v1.7.6.2-windows-amd64'

command -v go >/dev/null || { echo "Install Go: sudo apt update && sudo apt install -y golang-go"; exit 1; }
command -v node >/dev/null || { echo "Install Node.js: sudo apt update && sudo apt install -y nodejs"; exit 1; }

mkdir -p ~/.local/bin ~/.config/opencode/plugins ~/.claude "$WIN"
cp "$REPOJ/integration/bin/agent-dock.mjs" "$REPOJ/integration/bin/dock-preview" ~/.local/bin/
chmod +x ~/.local/bin/agent-dock.mjs ~/.local/bin/dock-preview
cp "$REPOJ/integration/opencode-plugin/steelseries-oled.js" ~/.config/opencode/plugins/
pkill -f "opencode serve --service" 2>/dev/null || true

powershell.exe -NoProfile -Command "Stop-Process -Name steelclock* -Force -ErrorAction SilentlyContinue" || true
sleep 0.5
(cd "$REPOJ" && GOOS=windows GOARCH=amd64 go build -ldflags="-H windowsgui -s -w" -o "$WIN/steelclock.exe" ./cmd/steelclock)
cp "$REPOJ/integration/config/steelclock.json" "$WIN/steelclock.json"
powershell.exe -NoProfile -Command "Start-Process '$WIN_PATH\steelclock.exe' -WorkingDirectory '$WIN_PATH'

echo "Done! Run dock-preview to test."

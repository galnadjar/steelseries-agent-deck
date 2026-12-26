#!/usr/bin/env bash
set -euo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
WIN_DIR="/mnt/c/Tools/SteelClock/steelclock-v1.7.6.2-windows-amd64"

echo "1/3 Installing WSL2 coordinator and preview CLI..."
mkdir -p ~/.local/bin ~/.config/opencode/plugins
cp "$REPO_DIR/integration/bin/agent-dock.mjs" ~/.local/bin/
cp "$REPO_DIR/integration/bin/dock-preview" ~/.local/bin/
chmod +x ~/.local/bin/agent-dock.mjs ~/.local/bin/dock-preview
cp "$REPO_DIR/integration/opencode-plugin/steelseries-oled.js" ~/.config/opencode/plugins/

echo "2/3 Building Windows steelclock.exe..."
mkdir -p "$WIN_DIR"
powershell.exe -NoProfile -Command 'Stop-Process -Name "steelclock*" -Force -ErrorAction SilentlyContinue' || true
sleep 0.4
(cd "$REPO_DIR" && GOOS=windows GOARCH=amd64 go build -ldflags="-H windowsgui -s -w" -o "$WIN_DIR/steelclock.exe" ./cmd/steelclock)
cp "$REPO_DIR/integration/config/steelclock.json" "$WIN_DIR/steelclock.json"

echo "3/3 Launching steelclock.exe on Windows..."
powershell.exe -NoProfile -Command 'Start-Process "C:\Tools\SteelClock\steelclock-v1.7.6.2-windows-amd64\steelclock.exe" -WorkingDirectory "C:\Tools\SteelClock\steelclock-v1.7.6.2-windows-amd64"'
echo "Done! Test with: dock-preview"

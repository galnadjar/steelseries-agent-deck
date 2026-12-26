# SteelSeries Arctis Nova Pro Omni — Multi-Agent OLED Deck

Persistent 128x64 multi-agent OLED display for **OpenCode** and **Claude Code** on WSL2 while keeping Windows Sonar audio untouched.

## Prerequisites
1. Enable `networkingMode=mirrored` under `[wsl2]` in `C:\Users\<You>\.wslconfig` and run `wsl --shutdown` once.
2. Install Go and Node.js in WSL2: `sudo apt update && sudo apt install -y golang-go nodejs`

## Install
```bash
git clone https://github.com/galnadjar/steelseries-agent-deck.git
cd steelseries-agent-deck
./integration/install.sh
```

## Troubleshooting
- **Volume screen collision:** Right-click **SteelSeries GG** in the Windows system tray and click **Exit**, or disable OLED apps in **SteelSeries GG -> Engine -> Apps**.
- **Test UI:** Run `~/.local/bin/dock-preview`.

## Credits
- Built on **[pozitronik/steelclock-go](https://github.com/pozitronik/steelclock-go)** under [`LICENSE`](./LICENSE).

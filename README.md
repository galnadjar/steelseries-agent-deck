# SteelSeries Arctis Nova Pro Omni — Multi-Agent OLED Deck

Custom 128×64 OLED status display for SteelSeries Arctis Nova Pro Omni (`VID 1038`, `PID 2290`, `mi_03`) showing up to 4 concurrent AI coding agents (**OpenCode** & **Claude Code**) as side-by-side Clawd sprites with overhead status labels and stall detection.

## Features
- **Multi-Clawd Side-by-Side UI:** Renders 1–4 independent Clawd sprites across the 128×64 OLED with centered overhead status (`Thinking`, `Running` + `Bash`/`Web`/`Edit`, `Waiting`, `Finished`, `STUCK`).
- **Windows Audio Untouched:** Runs `steelclock.exe` natively on Windows via direct USB HID while WSL2 agents communicate over local loopback (`127.0.0.1:8384`).
- **Stall Watchdog:** Automatically flags active runs that emit no events for >60s as `STUCK`.
- **Interactive Previewer:** Includes `dock-preview` CLI for testing layouts and states.

## Quick Install (WSL2 + Windows)
```bash
./integration/install.sh


## Credits & Upstream Attribution
- Built on **[pozitronik/steelclock-go](https://github.com)** — original SteelSeries OLED clock, direct USB HID driver, and Clawd sprite engine.
- Distributed under the terms of the original [`LICENSE`](./LICENSE) file included in this repository.

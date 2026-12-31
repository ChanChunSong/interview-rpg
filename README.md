# Whiteboard Hero — Live C++ Interview Arena & RPG (`interview-rpg`)

Zero-autocomplete C++ coding interview simulator with a **millisecond keystroke flight recorder**, **4-phase split timers**, **inline English thought-process coaching**, **1x–8x session playback**, and an **RPG Hero leveling system**.

## Features
- **Live Whiteboard Arena (`index.html`, `app.js`, `styles.css`):**
  - 4 structured interview phases (`1. Clarify & Edge Cases` -> `2. Approach & Big-O` -> `3. C++ Coding` -> `4. Dry Run & Review`) with `Alt+1..4` hotkeys.
  - Automatic detection of `>= 5s` thinking pauses (line-level hesitation hotspots), line rewrite diffs, and real-time `//` inline English comment extraction.
- **Flight Replay (`Flight Replay` tab):**
  - Interactive timeline scrubber (`1x`, `2x`, `4x`, `8x`) with phase split breakdown, hesitation markers, and `- / +` rewrite diffs.
- **Zero-Click Background Sync (`sync_daemon.py`):**
  - Optional lightweight local Python receiver (`python3 sync_daemon.py` on port `8765`) that silently syncs active sessions to `../sessions/latest_session.json` and hot-reloads RPG stat updates from `hero_data.js`.

## Quick Start
1. Serve or open `index.html` in a modern browser.
2. *(Optional)* Start zero-click background telemetry sync:
   ```bash
   python3 sync_daemon.py
   ```

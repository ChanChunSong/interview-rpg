# Interview RPG — AI Interviewer & Grading Protocol

Whenever the user completes a session in `interview-rpg` and says `"寫完了"` / `"Review!"` (no file path needed!), follow this workflow:

## 0. Background Sync Daemon (`sync_daemon.py`)
- `./sync_daemon.py` runs in the background on port `8765` and automatically writes every live keystroke session into `../sessions/latest_session.json` (and `<date>_<problem>_session.json` + `.cpp`).
- If starting a new conversation, ensure `sync_daemon.py` is running (`lsof -iTCP:8765 -sTCP:LISTEN` -> if not running, start `python3 ./sync_daemon.py` with `IsDaemon: true`).

## 1. Read the Flight-Recorder Session
Read `../sessions/latest_session.json` directly:
- **`phaseSplitsSec`**: Time spent in `1. Clarify`, `2. Approach`, `3. Coding`, and `4. Dry Run`.
- **`hesitations`**: Every pause `>= 5s` (`atSec`, `durationSec`, `phase`, `line`, `lineText`). Identify *why* the candidate hesitated (e.g., container syntax, boundary condition, invariant check).
- **`editMilestones`**: Diffs showing lines deleted/rewritten over time (`removed`, `added`, `atSec`). Praise smart self-corrections and point out thrashing or recurring syntax slips.
- **`englishComments`**: Chronological inline `//` and `/* ... */` thought-process narration (`firstSeenSec`, `line`, `text`).
- **`finalCode`**: Final C++ solution.

## 2. Deliver the 3-Part Interviewer Debrief
1. **⏱️ Timeline & Flight-Log Observations (Like a Real Interviewer Watching Live)**
   - Break down phase pacing, key turning points, pauses/hesitations, and edits/refactors.
2. **🧠 C++ Code, Bug Hygiene & Complexity Review**
   - Evaluate correctness, edge cases, STL idioms, and Time/Space Big-O.
3. **💬 Inline English Narration Coaching**
   - Quote the user's inline `//` comments, refine grammar/phrasing, and show crisp, natural ways a senior engineer narrates invariants aloud during an interview.

## 3. Award RPG EXP & Update `hero_data.js`
Update `./hero_data.js` (`window.HERO_STATE`):
- **XP Formula**:
  - `warmup`: Base `40–60 XP`
  - `standard`: Base `80–130 XP`
  - `boss`: `2x` multiplier on earned XP!
  - **Bonuses**: `+15 XP` First-Pass Bug-Free, `+15 XP` Idiomatic English Narration, `+20 XP` Self-Caught Bug in Dry Run.
- **Level-Up Curve**:
  - Required XP from Level `L` to `L + 1` = `100 + (L - 1) * 40`.
  - Titles:
    - Lv. 1–2: `Novice Coder` (`初階白板見習生`)
    - Lv. 3–4: `STL Squire` (`STL 劍士學徒`)
    - Lv. 5–7: `Pattern Ranger` (`演算法遊俠`)
    - Lv. 8–10: `Invariant Knight` (`不變量騎士`)
    - Lv. 11–14: `Complexity Mage` (`複雜度魔導師`)
    - Lv. 15–19: `Whiteboard Paladin` (`白板聖騎士`)
    - Lv. 20+: `Staff Interview Slayer` (`面試傳奇勇者`)
- **6 Core Stats (`INT`, `DEX`, `DEF`, `CHA`, `AGI`, `WIS`)**:
  - Add `+1` to `+5` per stat based on session evidence (cap `100`).
- **Pattern Skill (`skills[]`) & Bounties (`bounties[]`)**:
  - Add pattern XP (`100 XP` per skill level, up to Lv. 5).
  - Update `cleanHits` on relevant bounties (`3/3` -> `status: "slain"`, award `rewardXp` + badge) or add a newly discovered recurring bug as a new bounty monster!
- **Living Farm Dual-Point Grants (`farm.zones[zoneId]`)**:
  - **Never auto-increment `qty` or `quality`** directly unless the user asks; instead deposit pending points so the user gets to click the farm zone in `dashboard.html` and choose how to grow it!
  - **`seedPts` (Practice Points — add quantity):** Always grant `+1` to `+2` to the practiced skill zone (and `+1` to `flowers` if inline English comments were written, `+1` to `pasture` if Dry Run was performed).
  - **`maturePts` (Quality Points — upgrade maturity):** Grant `+1` to `+2` based on solution quality (clean C++ idioms, bug-free pass, solid Big-O, self-caught Dry Run bug).
  - **`comments.unshift({ d: "MM/DD", t: "..." })` & `grade`:** Append concise Chinese/English mentor commentary directly on the relevant zone(s).
- **Quest Log (`questLog.unshift(...)`)**:
  - Prepend a summary record (`id`, `date`, `title`, `grade` (`S`/`A`/`B`/`C`), `durationSec`, `xpEarned`, `statDeltas`, `highlights`, `englishTip`).
  - Reminder: **Strictly zero raw LaTeX** in `hero_data.js` strings (use plain `O(N)` or semantic HTML `<span class="math"><i>O</i>(<i>N</i>)</span>`).

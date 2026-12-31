#!/usr/bin/env python3
"""Zero-click background telemetry receiver for Whiteboard Hero (interview-rpg).

Silently receives live coding flight-recorder snapshots from the browser over
http://127.0.0.1:8765/sync (or LAN hostname:8765/sync), saves session logs into
../sessions/, and aggregates real hourly & daily effort buckets into
./activity_data.js for RPG effort tracking.
"""

from __future__ import annotations

import datetime as dt
import json
import os
import re
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

RPG_DIR = Path(__file__).resolve().parent
BASE_DIR = RPG_DIR.parent
SESSIONS_DIR = BASE_DIR / "sessions"
HERO_DATA_PATH = RPG_DIR / "hero_data.js"
ACTIVITY_LEDGER_PATH = SESSIONS_DIR / "activity_ledger.json"
ACTIVITY_JS_PATH = RPG_DIR / "activity_data.js"
HOST = "0.0.0.0"
PORT = 8765


def slugify(value: str) -> str:
    cleaned = re.sub(r"[^a-z0-9]+", "-", (value or "session").lower()).strip("-")
    return cleaned[:48] or "session"


def get_hero_mtime() -> float:
    try:
        return round(HERO_DATA_PATH.stat().st_mtime, 3)
    except OSError:
        return 0.0


def atomic_write_text(target: Path, content: str) -> None:
    target.parent.mkdir(parents=True, exist_ok=True)
    tmp = target.with_suffix(target.suffix + ".tmp")
    tmp.write_text(content, encoding="utf-8")
    os.replace(tmp, target)


def update_activity_ledger(payload: dict) -> None:
    SESSIONS_DIR.mkdir(parents=True, exist_ok=True)
    ledger: dict = {"sessions": {}}
    if ACTIVITY_LEDGER_PATH.exists():
        try:
            ledger = json.loads(ACTIVITY_LEDGER_PATH.read_text(encoding="utf-8"))
            if not isinstance(ledger.get("sessions"), dict):
                ledger["sessions"] = {}
        except Exception:
            ledger = {"sessions": {}}

    sess_id = str(payload.get("sessionId") or f"sess_{slugify(str(payload.get('title', 'session')))}")
    now_local = dt.datetime.now()
    today_key = now_local.strftime("%Y-%m-%d")
    hour_key = now_local.strftime("%Y-%m-%dT%H")

    raw_buckets = payload.get("hourlyBuckets")
    if not isinstance(raw_buckets, dict) or not raw_buckets:
        raw_buckets = {
            hour_key: {
                "focusMs": float(payload.get("totalDurationSec", 0)) * 1000.0,
                "keystrokes": int(payload.get("metrics", {}).get("keystrokes", 0)),
            }
        }

    english_lines = len(payload.get("englishComments") or [])
    ledger["sessions"][sess_id] = {
        "title": str(payload.get("title", "Session")),
        "date": today_key,
        "updatedAt": now_local.isoformat(timespec="seconds"),
        "totalDurationSec": float(payload.get("totalDurationSec", 0)),
        "phaseSplitsSec": payload.get("phaseSplitsSec") or {},
        "keystrokes": int(payload.get("metrics", {}).get("keystrokes", 0)),
        "hesitations": len(payload.get("hesitations") or []),
        "englishLines": english_lines,
        "hourlyBuckets": raw_buckets,
    }

    # Aggregate hourly ("YYYY-MM-DDTHH") and daily ("YYYY-MM-DD") totals
    hourly_totals: dict[str, dict] = {}
    daily_totals: dict[str, dict] = {}
    total_keystrokes = 0

    for rec in ledger["sessions"].values():
        d_key = rec.get("date") or today_key
        d_slot = daily_totals.setdefault(
            d_key,
            {
                "focusSec": 0.0,
                "keystrokes": 0,
                "englishLines": 0,
                "hesitations": 0,
                "sessionsCount": 0,
                "phaseSplitsSec": {"clarify": 0.0, "approach": 0.0, "coding": 0.0, "dryrun": 0.0},
            },
        )
        rec_keys = int(rec.get("keystrokes", 0))
        total_keystrokes += rec_keys
        d_slot["focusSec"] = round(d_slot["focusSec"] + float(rec.get("totalDurationSec", 0)), 1)
        d_slot["keystrokes"] += rec_keys
        d_slot["englishLines"] += int(rec.get("englishLines", 0))
        d_slot["hesitations"] += int(rec.get("hesitations", 0))
        d_slot["sessionsCount"] += 1
        splits = rec.get("phaseSplitsSec") or {}
        for p_key in ("clarify", "approach", "coding", "dryrun"):
            d_slot["phaseSplitsSec"][p_key] = round(
                d_slot["phaseSplitsSec"][p_key] + float(splits.get(p_key, 0.0)), 1
            )

        rec_buckets = rec.get("hourlyBuckets") or {}
        for h_key, b_val in rec_buckets.items():
            h_slot = hourly_totals.setdefault(
                h_key, {"focusSec": 0.0, "keystrokes": 0, "englishLines": 0, "hesitations": 0}
            )
            h_slot["focusSec"] = round(h_slot["focusSec"] + float(b_val.get("focusMs", 0.0)) / 1000.0, 1)
            h_slot["keystrokes"] += int(b_val.get("keystrokes", 0))
            h_slot["englishLines"] += int(b_val.get("englishLines", 0))
            h_slot["hesitations"] += int(b_val.get("hesitations", 0))

    summary = {
        "updatedAt": now_local.isoformat(timespec="seconds"),
        "totalKeystrokes": total_keystrokes,
        "hourly": hourly_totals,
        "daily": daily_totals,
    }
    atomic_write_text(ACTIVITY_LEDGER_PATH, json.dumps(ledger, indent=2, ensure_ascii=False))
    atomic_write_text(
        ACTIVITY_JS_PATH,
        "// Auto-generated live hourly & daily grind telemetry\nwindow.HERO_ACTIVITY = "
        + json.dumps(summary, indent=2, ensure_ascii=False)
        + ";\n",
    )


FARM_STATE_PATH = SESSIONS_DIR / "farm_state.json"


def load_activity_summary() -> dict:
    if ACTIVITY_JS_PATH.exists():
        try:
            raw = ACTIVITY_JS_PATH.read_text(encoding="utf-8")
            idx = raw.find("{")
            end = raw.rfind("}")
            if idx >= 0 and end > idx:
                return json.loads(raw[idx : end + 1])
        except Exception:
            pass
    return {"updatedAt": None, "totalKeystrokes": 0, "hourly": {}, "daily": {}}


class SyncHandler(BaseHTTPRequestHandler):
    def _send_cors_headers(self) -> None:
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Allow-Private-Network", "true")
        self.send_header("Cache-Control", "no-store")

    def _send_json(self, status: int, data: dict) -> None:
        raw = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self._send_cors_headers()
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def do_OPTIONS(self) -> None:
        self.send_response(204)
        self._send_cors_headers()
        self.end_headers()

    def do_GET(self) -> None:
        if self.path.startswith("/health"):
            latest_json = SESSIONS_DIR / "latest_session.json"
            self._send_json(
                200,
                {
                    "ok": True,
                    "heroMtime": get_hero_mtime(),
                    "hasLatest": latest_json.exists(),
                },
            )
            return
        if self.path.startswith("/activity"):
            self._send_json(200, {"ok": True, "activity": load_activity_summary()})
            return
        if self.path.startswith("/farm-state"):
            farm_data = {}
            if FARM_STATE_PATH.exists():
                try:
                    farm_data = json.loads(FARM_STATE_PATH.read_text(encoding="utf-8"))
                except Exception:
                    farm_data = {}
            self._send_json(200, {"ok": True, "farm": farm_data})
            return
        self._send_json(404, {"ok": False, "error": "not_found"})

    def do_POST(self) -> None:
        if self.path.startswith("/farm-state"):
            length = int(self.headers.get("Content-Length", "0") or "0")
            if length <= 0 or length > 1024 * 1024:
                self._send_json(400, {"ok": False, "error": "invalid_payload_size"})
                return
            body = self.rfile.read(length).decode("utf-8", errors="replace")
            try:
                farm_payload = json.loads(body)
            except json.JSONDecodeError:
                self._send_json(400, {"ok": False, "error": "invalid_json"})
                return
            atomic_write_text(FARM_STATE_PATH, json.dumps(farm_payload, indent=2, ensure_ascii=False))
            self._send_json(200, {"ok": True})
            return

        if not self.path.startswith("/sync"):
            self._send_json(404, {"ok": False, "error": "not_found"})
            return

        length = int(self.headers.get("Content-Length", "0") or "0")
        if length <= 0 or length > 15 * 1024 * 1024:
            self._send_json(400, {"ok": False, "error": "invalid_payload_size"})
            return

        body = self.rfile.read(length).decode("utf-8", errors="replace")
        try:
            payload = json.loads(body)
        except json.JSONDecodeError:
            self._send_json(400, {"ok": False, "error": "invalid_json"})
            return

        date_str = dt.datetime.now().strftime("%Y-%m-%d")
        title_slug = slugify(str(payload.get("title", "session")))
        base_name = f"{date_str}_{title_slug}"

        json_filename = f"{base_name}_session.json"
        cpp_filename = f"{base_name}.cpp"
        final_code = str(payload.get("finalCode", ""))

        payload["savedFile"] = f"sessions/{json_filename}"
        formatted_json = json.dumps(payload, indent=2, ensure_ascii=False)

        atomic_write_text(SESSIONS_DIR / json_filename, formatted_json)
        atomic_write_text(SESSIONS_DIR / cpp_filename, final_code)
        atomic_write_text(SESSIONS_DIR / "latest_session.json", formatted_json)
        atomic_write_text(SESSIONS_DIR / "latest_session.cpp", final_code)
        update_activity_ledger(payload)

        self._send_json(
            200,
            {
                "ok": True,
                "savedAs": json_filename,
                "heroMtime": get_hero_mtime(),
            },
        )

    def log_message(self, fmt: str, *args) -> None:
        return


class ReusableThreadingHTTPServer(ThreadingHTTPServer):
    allow_reuse_address = True


def main() -> None:
    SESSIONS_DIR.mkdir(parents=True, exist_ok=True)
    if not ACTIVITY_JS_PATH.exists():
        atomic_write_text(
            ACTIVITY_JS_PATH,
            'window.HERO_ACTIVITY = {"updatedAt": null, "hourly": {}, "daily": {}};\n',
        )
    server = ReusableThreadingHTTPServer((HOST, PORT), SyncHandler)
    print(f"[Whiteboard Hero Sync Daemon] Listening on http://{HOST}:{PORT} -> {SESSIONS_DIR}", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()

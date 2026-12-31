/* Whiteboard Hero — Flight Recorder, Replay Scrubber & RPG Guild Controller */
/* Invariant: Zero raw LaTeX in DOM generation; includes autoFormatLatexInDOM() safety net. */

(() => {
  "use strict";

  const DRAFT_STORAGE_KEY = "whiteboard_hero_active_draft_v1";
  const IDB_NAME = "whiteboard_hero_fs_db";
  const IDB_STORE = "handles";
  const HESITATION_THRESHOLD_MS = 5000;

  const PHASE_META = {
    clarify: {
      label: "1. Clarify & Edge Cases",
      short: "Clarify",
      guidance:
        "Phase 1 — Ask & write down input constraints, empty/single-element cases, character set, and integer bounds in English // comments."
    },
    approach: {
      label: "2. Approach & Big-O",
      short: "Approach",
      guidance:
        "Phase 2 — Explain pattern trigger, data structures, loop invariant, and upfront Time / Space Big-O in English // comments before coding."
    },
    coding: {
      label: "3. C++ Coding",
      short: "Coding",
      guidance:
        "Phase 3 — Write clean C++ from scratch (zero autocomplete). Narrate key decisions or tricky bounds inline with brief // comments."
    },
    dryrun: {
      label: "4. Dry Run & Review",
      short: "Dry Run",
      guidance:
        "Phase 4 — Trace a concrete test case + edge case step-by-step in // comments. Catch off-by-one, !empty(), or signed index bugs yourself!"
    }
  };

  // Safety net from GEMINI.md (source remains clean first)
  function autoFormatLatexInDOM(root = document.body) {
    if (!root) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const targets = [];
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const parentTag = node.parentElement ? node.parentElement.tagName : "";
      if (parentTag === "TEXTAREA" || parentTag === "PRE" || parentTag === "CODE" || parentTag === "SCRIPT") {
        continue;
      }
      if (/\$[^$]+\$/.test(node.nodeValue)) {
        targets.push(node);
      }
    }
    for (const textNode of targets) {
      textNode.nodeValue = textNode.nodeValue.replace(/\$([^$]+)\$/g, "$1");
    }
  }

  function buildStarterTemplate(preset) {
    const sig = (preset && preset.signature) || "class Solution {\npublic:\n    \n};";
    if (preset && preset.mode === "warmup") {
      return [
        "// Warm-Up Drill (No Peeking):",
        "// Target Time/Space Complexity:",
        "",
        sig,
        ""
      ].join("\n");
    }
    return [
      "// [1. Clarify & Edge Cases]",
      "// - Constraints / empty input / character or value range:",
      "// ",
      "",
      "// [2. Approach & Complexity]",
      "// - Core idea & invariant:",
      "// - Time Complexity: O(?)",
      "// - Space Complexity: O(?)",
      "",
      sig,
      "",
      "// [4. Dry Run & Edge-Case Check]",
      "// - Trace example:",
      ""
    ].join("\n");
  }

  function slugify(str) {
    return (
      String(str || "session")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 48) || "session"
    );
  }

  function formatMMSS(totalSec) {
    const sec = Math.max(0, Math.floor(totalSec));
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  function localDateStamp() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // --- IndexedDB Persistence for FileSystemDirectoryHandle ---
  function openHandleDB() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(IDB_STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function saveDirHandle(handle) {
    try {
      const db = await openHandleDB();
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).put(handle, "sessionsDir");
    } catch (_) {
      // Ignore IDB storage errors in private mode
    }
  }

  async function loadDirHandle() {
    try {
      const db = await openHandleDB();
      return await new Promise((resolve) => {
        const tx = db.transaction(IDB_STORE, "readonly");
        const req = tx.objectStore(IDB_STORE).get("sessionsDir");
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      });
    } catch (_) {
      return null;
    }
  }

  // --- State ---
  const isRemoteHttps = window.location.protocol === "https:";
  const SYNC_HOST = !window.location.hostname || isRemoteHttps ? "127.0.0.1" : window.location.hostname;
  const SYNC_BASE_URL = `http://${SYNC_HOST}:8765`;
  const presets = Array.isArray(window.QUEST_PRESETS) ? window.QUEST_PRESETS : [];
  let heroState = window.HERO_STATE || {};
  let lastHeroMtime = 0;
  let bgSyncTimer = null;
  let daemonConnected = false;

  let session = createFreshSession(presets[0]);
  let tickInterval = null;
  let lastTickWallMs = 0;
  let snapshotDebounceTimer = null;

  // Replay state
  let replayData = null;
  let replayIdx = 0;
  let replayPlaying = false;
  let replayTimer = null;

  function createFreshSession(preset) {
    const chosen = preset || {
      id: "custom",
      title: "Custom Interview Problem",
      mode: "standard",
      targetMinutes: 25,
      skillId: "sliding-window"
    };
    const initialCode = buildStarterTemplate(chosen);
    return {
      sessionId: `sess_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      presetId: chosen.id,
      title: chosen.title,
      mode: chosen.mode || "standard",
      targetMinutes: chosen.targetMinutes || 25,
      skillId: chosen.skillId || "sliding-window",
      startedAtIso: null,
      running: false,
      elapsedMs: 0,
      currentPhase: "clarify",
      phaseMs: { clarify: 0, approach: 0, coding: 0, dryrun: 0 },
      hourlyBuckets: {},
      stats: {
        keystrokes: 0,
        backspaces: 0,
        pastes: 0,
        hesitations: 0,
        rewrites: 0
      },
      lastActivityElapsedMs: 0,
      lastActivityWallMs: 0,
      lastCursorLine: 1,
      lastMilestoneCode: initialCode,
      lastMilestoneElapsedMs: 0,
      code: initialCode,
      snapshots: [{ tMs: 0, phase: "clarify", code: initialCode, line: 1 }],
      hesitations: [],
      editMilestones: [],
      events: [],
      commentFirstSeen: {}
    };
  }

  // --- DOM References ---
  const el = {
    tabs: Array.from(document.querySelectorAll('[role="tab"]')),
    panels: Array.from(document.querySelectorAll('[role="tabpanel"]')),
    folderDot: document.getElementById("folder-status-dot"),
    folderLabel: document.getElementById("folder-status-label"),
    presetSelect: document.getElementById("quest-preset"),
    titleInput: document.getElementById("quest-title"),
    clockBox: document.getElementById("clock-box"),
    modeBadge: document.getElementById("mode-badge"),
    totalClock: document.getElementById("total-clock"),
    btnStartPause: document.getElementById("btn-start-pause"),
    btnFinish: document.getElementById("btn-finish"),
    btnReset: document.getElementById("btn-reset"),
    phaseBtns: Array.from(document.querySelectorAll(".phase-pill")),
    phaseGuidance: document.getElementById("phase-guidance-text"),
    ptimeClarify: document.getElementById("ptime-clarify"),
    ptimeApproach: document.getElementById("ptime-approach"),
    ptimeCoding: document.getElementById("ptime-coding"),
    ptimeDryrun: document.getElementById("ptime-dryrun"),
    recIndicator: document.getElementById("rec-indicator"),
    toggleAutoclose: document.getElementById("toggle-autoclose"),
    gutter: document.getElementById("line-gutter"),
    editor: document.getElementById("code-editor"),
    cursorPos: document.getElementById("cursor-pos"),
    statKeys: document.getElementById("stat-keys"),
    statBackspaces: document.getElementById("stat-backspaces"),
    statPauses: document.getElementById("stat-pauses"),
    statRewrites: document.getElementById("stat-rewrites"),
    autosaveStatus: document.getElementById("autosave-status"),
    commentCount: document.getElementById("comment-count"),
    commentStream: document.getElementById("live-comment-stream"),
    eventCount: document.getElementById("event-count"),
    eventFeed: document.getElementById("live-event-feed"),
    arenaBountyWatch: document.getElementById("arena-bounty-watch"),
    // Replay
    replayTitle: document.getElementById("replay-quest-title"),
    replayMeta: document.getElementById("replay-meta-line"),
    inputLoadSession: document.getElementById("input-load-session"),
    btnUseLiveSession: document.getElementById("btn-use-live-session"),
    btnReplayPlay: document.getElementById("btn-replay-play"),
    replaySpeed: document.getElementById("replay-speed"),
    replayClock: document.getElementById("replay-clock"),
    replaySlider: document.getElementById("replay-slider"),
    replayMarkers: document.getElementById("replay-markers"),
    replayPhaseBadge: document.getElementById("replay-phase-badge"),
    replayFrameInfo: document.getElementById("replay-frame-info"),
    replayCodeView: document.getElementById("replay-code-view"),
    replaySplitBar: document.getElementById("replay-split-bar"),
    replaySplitLegend: document.getElementById("replay-split-legend"),
    replayHesCount: document.getElementById("replay-hesitation-count"),
    replayHesList: document.getElementById("replay-hesitations-list"),
    replayDiffCount: document.getElementById("replay-diff-count"),
    replayDiffList: document.getElementById("replay-diffs-list"),
    // Dialogs
    finishDialog: document.getElementById("finish-dialog"),
    finishSaveBanner: document.getElementById("finish-save-banner"),
    finishSummaryStats: document.getElementById("finish-summary-stats"),
    handoffPromptBox: document.getElementById("handoff-prompt-box"),
    btnCopyChatPrompt: document.getElementById("btn-copy-chat-prompt"),
    btnCopyFullBundle: document.getElementById("btn-copy-full-bundle"),
    btnDownloadJson: document.getElementById("btn-download-json"),
    copyFeedback: document.getElementById("copy-feedback"),
    resetDialog: document.getElementById("reset-dialog")
  };

  // --- Dialog light-dismiss fallback (Modern Web Guidance mandatory fallback for Safari) ---
  if (!("closedBy" in HTMLDialogElement.prototype)) {
    for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
      dialog.addEventListener("click", (event) => {
        if (event.target !== dialog) return;
        const rect = dialog.getBoundingClientRect();
        const inside =
          rect.top <= event.clientY &&
          event.clientY <= rect.top + rect.height &&
          rect.left <= event.clientX &&
          event.clientX <= rect.left + rect.width;
        if (!inside) dialog.close();
      });
    }
  }

  // --- Accessible Tabs Controller ---
  function selectTab(targetTab, moveFocus = false) {
    for (const tab of el.tabs) {
      const selected = tab === targetTab;
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
      tab.toggleAttribute("focusgroupstart", selected);
    }
    for (const panel of el.panels) {
      const isMatch = panel.getAttribute("aria-labelledby") === targetTab.id;
      if (isMatch) {
        panel.removeAttribute("hidden");
      } else {
        panel.setAttribute("hidden", "until-found");
      }
    }
    if (moveFocus) {
      targetTab.focus();
    }
    targetTab.scrollIntoView({ block: "nearest", inline: "nearest" });

    if (targetTab.id === "tab-replay") {
      loadReplayPayload(exportSessionPayload());
    }
  }

  for (const tab of el.tabs) {
    tab.addEventListener("click", () => selectTab(tab, false));
    tab.addEventListener("keydown", (e) => {
      if (Object.hasOwn(HTMLElement.prototype, "focusGroup")) return;
      const idx = el.tabs.indexOf(tab);
      let nextIdx = -1;
      if (e.key === "ArrowRight") nextIdx = (idx + 1) % el.tabs.length;
      if (e.key === "ArrowLeft") nextIdx = (idx - 1 + el.tabs.length) % el.tabs.length;
      if (e.key === "Home") nextIdx = 0;
      if (e.key === "End") nextIdx = el.tabs.length - 1;
      if (nextIdx >= 0) {
        e.preventDefault();
        selectTab(el.tabs[nextIdx], true);
      }
    });
  }

  for (const panel of el.panels) {
    panel.addEventListener("beforematch", () => {
      const tab = document.getElementById(panel.getAttribute("aria-labelledby"));
      if (tab) selectTab(tab, false);
    });
  }

  // --- Timer & Flight Recorder ---
  function startTimer() {
    if (session.running) return;
    if (!session.startedAtIso) {
      session.startedAtIso = new Date().toISOString();
      logFlightEvent("session_start", `Started "${session.title}" in ${PHASE_META[session.currentPhase].short}`);
    } else {
      logFlightEvent("session_resume", `Resumed timer at ${formatMMSS(session.elapsedMs / 1000)}`);
    }
    session.running = true;
    lastTickWallMs = performance.now();
    session.lastActivityWallMs = lastTickWallMs;
    session.lastActivityElapsedMs = session.elapsedMs;

    if (tickInterval) clearInterval(tickInterval);
    tickInterval = setInterval(onTimerTick, 250);
    syncTimerUI();
  }

  function pauseTimer(reason = "Paused timer") {
    if (!session.running) return;
    onTimerTick();
    session.running = false;
    if (tickInterval) {
      clearInterval(tickInterval);
      tickInterval = null;
    }
    logFlightEvent("session_pause", reason);
    saveDraftToLocal();
    syncTimerUI();
  }

  function currentLocalHourKey() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    const hr = String(d.getHours()).padStart(2, "0");
    return `${y}-${m}-${day}T${hr}`;
  }

  function ensureHourBucket() {
    if (!session.hourlyBuckets) session.hourlyBuckets = {};
    const k = currentLocalHourKey();
    if (!session.hourlyBuckets[k]) {
      session.hourlyBuckets[k] = { focusMs: 0, keystrokes: 0, hesitations: 0, englishLines: 0 };
    }
    return session.hourlyBuckets[k];
  }

  function onTimerTick() {
    if (!session.running) return;
    const now = performance.now();
    const delta = Math.max(0, now - lastTickWallMs);
    lastTickWallMs = now;
    session.elapsedMs += delta;
    session.phaseMs[session.currentPhase] = (session.phaseMs[session.currentPhase] || 0) + delta;
    ensureHourBucket().focusMs += delta;

    const idleMs = now - session.lastActivityWallMs;
    if (idleMs >= HESITATION_THRESHOLD_MS) {
      el.recIndicator.textContent = `⏸ Thinking pause (${(idleMs / 1000).toFixed(0)}s on Ln ${session.lastCursorLine})...`;
      el.recIndicator.className = "rec-indicator hesitating";
    } else {
      el.recIndicator.textContent = "● Recording keystrokes & diffs";
      el.recIndicator.className = "rec-indicator recording";
    }

    updateClocksUI();
  }

  function switchPhase(newPhase) {
    if (!PHASE_META[newPhase] || session.currentPhase === newPhase) return;
    flushMilestoneDiff(`Phase switch: ${PHASE_META[session.currentPhase].short} -> ${PHASE_META[newPhase].short}`);
    session.currentPhase = newPhase;
    recordSnapshot();
    logFlightEvent("phase_switch", `Switched to ${PHASE_META[newPhase].label}`);
    syncPhaseUI();
    saveDraftToLocal();
  }

  function getCursorLineAndCol() {
    const pos = el.editor.selectionStart || 0;
    const before = el.editor.value.slice(0, pos);
    const lines = before.split("\n");
    return {
      line: lines.length,
      col: lines[lines.length - 1].length + 1
    };
  }

  function getLineContent(code, lineNum) {
    const lines = code.split("\n");
    return (lines[lineNum - 1] || "").trim();
  }

  function checkAndRecordHesitation() {
    if (!session.running || !session.lastActivityWallMs) return;
    const now = performance.now();
    const pauseMs = now - session.lastActivityWallMs;
    if (pauseMs >= HESITATION_THRESHOLD_MS) {
      const lineNum = session.lastCursorLine || getCursorLineAndCol().line;
      const lineText = getLineContent(session.code, lineNum);
      const item = {
        atSec: Number((session.lastActivityElapsedMs / 1000).toFixed(1)),
        resumeSec: Number((session.elapsedMs / 1000).toFixed(1)),
        durationSec: Number((pauseMs / 1000).toFixed(1)),
        phase: session.currentPhase,
        line: lineNum,
        lineText: lineText.slice(0, 120)
      };
      session.hesitations.push(item);
      session.stats.hesitations = session.hesitations.length;
      const hb = ensureHourBucket();
      hb.hesitations = (hb.hesitations || 0) + 1;
      logFlightEvent(
        "hesitation",
        `Paused ${item.durationSec}s on Ln ${lineNum}${lineText ? `: ${lineText.slice(0, 52)}` : ""}`
      );
    }
    session.lastActivityWallMs = now;
    session.lastActivityElapsedMs = session.elapsedMs;
  }

  function recordSnapshot() {
    const code = el.editor.value;
    const last = session.snapshots[session.snapshots.length - 1];
    if (last && last.code === code && last.phase === session.currentPhase) return;
    const { line } = getCursorLineAndCol();
    session.snapshots.push({
      tMs: Math.round(session.elapsedMs),
      phase: session.currentPhase,
      line,
      code
    });
  }

  function computeLineDiff(oldText, newText) {
    const oldLines = oldText.split("\n").map((s) => s.trimEnd());
    const newLines = newText.split("\n").map((s) => s.trimEnd());

    const oldCounts = new Map();
    for (const l of oldLines) {
      const t = l.trim();
      if (!t) continue;
      oldCounts.set(t, (oldCounts.get(t) || 0) + 1);
    }

    const added = [];
    const remainingOld = new Map(oldCounts);
    for (const l of newLines) {
      const t = l.trim();
      if (!t) continue;
      const c = remainingOld.get(t) || 0;
      if (c > 0) {
        remainingOld.set(t, c - 1);
      } else {
        added.push(t);
      }
    }

    const rawRemoved = [];
    for (const [line, count] of remainingOld.entries()) {
      for (let i = 0; i < count; i++) rawRemoved.push(line);
    }
    // Filter out lines that were merely extended forward (normal typing in progress, not a rewrite)
    const removed = rawRemoved.filter(
      (oldLine) => !added.some((newLine) => newLine.length > oldLine.length && newLine.startsWith(oldLine))
    );
    return { removed, added };
  }

  function flushMilestoneDiff(triggerReason = "") {
    const current = el.editor.value;
    if (current === session.lastMilestoneCode) return;
    const { removed, added } = computeLineDiff(session.lastMilestoneCode, current);

    // Log a rewrite/milestone whenever existing non-empty lines were modified/deleted, or on explicit phase switches
    const isRewrite = removed.length > 0;
    const significantAdd = added.length >= 3 || Boolean(triggerReason);
    if (isRewrite || significantAdd) {
      const entry = {
        atSec: Number((session.elapsedMs / 1000).toFixed(1)),
        phase: session.currentPhase,
        reason: triggerReason || (isRewrite ? "Line edit / refactor" : "Code milestone"),
        removed: removed.slice(0, 6),
        added: added.slice(0, 6)
      };
      session.editMilestones.push(entry);
      if (isRewrite) {
        session.stats.rewrites += 1;
        logFlightEvent(
          "rewrite",
          `Edited ${removed.length} line(s) in ${PHASE_META[session.currentPhase].short}`
        );
      }
      session.lastMilestoneCode = current;
      session.lastMilestoneElapsedMs = session.elapsedMs;
    }
  }

  function extractEnglishComments(code) {
    const lines = code.split("\n");
    const extracted = [];
    let inBlock = false;

    for (let i = 0; i < lines.length; i++) {
      const raw = lines[i];
      const trimmed = raw.trim();
      let commentText = "";

      if (inBlock) {
        const endIdx = trimmed.indexOf("*/");
        if (endIdx !== -1) {
          commentText = trimmed.slice(0, endIdx).replace(/^\*\s?/, "").trim();
          inBlock = false;
        } else {
          commentText = trimmed.replace(/^\*\s?/, "").trim();
        }
      } else if (trimmed.startsWith("/*")) {
        const endIdx = trimmed.indexOf("*/", 2);
        if (endIdx !== -1) {
          commentText = trimmed.slice(2, endIdx).trim();
        } else {
          commentText = trimmed.slice(2).trim();
          inBlock = true;
        }
      } else {
        const slashIdx = raw.indexOf("//");
        if (slashIdx !== -1) {
          commentText = raw.slice(slashIdx + 2).trim();
        }
      }

      if (!commentText) continue;
      // Skip unmodified boilerplate section headers unless user filled something in
      if (
        commentText === "[1. Clarify & Edge Cases]" ||
        commentText === "[2. Approach & Complexity]" ||
        commentText === "[4. Dry Run & Edge-Case Check]" ||
        commentText === "- Constraints / empty input / character or value range:" ||
        commentText === "- Core idea & invariant:" ||
        commentText === "- Time Complexity: O(?)" ||
        commentText === "- Space Complexity: O(?)" ||
        commentText === "- Trace example:"
      ) {
        continue;
      }

      const normKey = commentText.toLowerCase();
      if (!(normKey in session.commentFirstSeen)) {
        session.commentFirstSeen[normKey] = {
          firstSec: Number((session.elapsedMs / 1000).toFixed(1)),
          phase: session.currentPhase
        };
      }
      const meta = session.commentFirstSeen[normKey];
      extracted.push({
        line: i + 1,
        text: commentText,
        firstSeenSec: meta.firstSec,
        phase: meta.phase
      });
    }
    return extracted;
  }

  function logFlightEvent(type, message) {
    session.events.unshift({
      atSec: Number((session.elapsedMs / 1000).toFixed(1)),
      phase: session.currentPhase,
      type,
      message
    });
    if (session.events.length > 80) session.events.length = 80;
    renderEventFeed();
  }

  // --- Editor Ergonomics (Tab, Shift+Tab, Enter auto-indent, Cmd+/ comment toggle, optional pair close) ---
  el.editor.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "/") {
      e.preventDefault();
      toggleLineComments();
      onEditorMutated();
      return;
    }

    if (e.key === "Tab") {
      e.preventDefault();
      handleTabIndent(e.shiftKey);
      onEditorMutated();
      return;
    }

    if (e.key === "Enter") {
      e.preventDefault();
      handleSmartEnter();
      onEditorMutated();
      return;
    }

    if (e.key === "Backspace" || e.key === "Delete") {
      session.stats.backspaces += 1;
      ensureHourBucket().keystrokes += 1;
    } else if (e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) {
      session.stats.keystrokes += 1;
      ensureHourBucket().keystrokes += 1;
      if (el.toggleAutoclose.checked) {
        const pairs = { "{": "}", "(": ")", "[": "]", '"': '"', "'": "'" };
        if (pairs[e.key] && el.editor.selectionStart === el.editor.selectionEnd) {
          e.preventDefault();
          const pos = el.editor.selectionStart;
          const v = el.editor.value;
          el.editor.value = v.slice(0, pos) + e.key + pairs[e.key] + v.slice(pos);
          el.editor.selectionStart = el.editor.selectionEnd = pos + 1;
          onEditorMutated();
          return;
        }
      }
    }
  });

  el.editor.addEventListener("paste", () => {
    session.stats.pastes += 1;
    logFlightEvent("paste", `Pasted content on Ln ${getCursorLineAndCol().line}`);
  });

  el.editor.addEventListener("input", () => {
    onEditorMutated();
  });

  el.editor.addEventListener("scroll", () => {
    el.gutter.scrollTop = el.editor.scrollTop;
  });

  el.editor.addEventListener("click", updateCursorFooter);
  el.editor.addEventListener("keyup", updateCursorFooter);

  function handleTabIndent(isOutdent) {
    const ta = el.editor;
    const val = ta.value;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;

    if (start === end && !isOutdent) {
      ta.value = val.slice(0, start) + "    " + val.slice(end);
      ta.selectionStart = ta.selectionEnd = start + 4;
      return;
    }

    const lineStart = val.lastIndexOf("\n", start - 1) + 1;
    const lineEndIdx = val.indexOf("\n", end);
    const blockEnd = lineEndIdx === -1 ? val.length : lineEndIdx;
    const block = val.slice(lineStart, blockEnd);
    const lines = block.split("\n");

    const updated = lines.map((ln) => {
      if (isOutdent) {
        return ln.replace(/^ {1,4}/, "");
      }
      return "    " + ln;
    });
    const joined = updated.join("\n");
    ta.value = val.slice(0, lineStart) + joined + val.slice(blockEnd);
    ta.selectionStart = lineStart;
    ta.selectionEnd = lineStart + joined.length;
  }

  function handleSmartEnter() {
    const ta = el.editor;
    const val = ta.value;
    const pos = ta.selectionStart;
    const end = ta.selectionEnd;
    const lineStart = val.lastIndexOf("\n", pos - 1) + 1;
    const currentLineBefore = val.slice(lineStart, pos);
    const indentMatch = currentLineBefore.match(/^[ \t]*/);
    const baseIndent = indentMatch ? indentMatch[0] : "";
    const trimmedBefore = currentLineBefore.trimEnd();
    const charAfter = val[end] || "";

    if (trimmedBefore.endsWith("{") && charAfter === "}") {
      const insert = `\n${baseIndent}    \n${baseIndent}`;
      ta.value = val.slice(0, pos) + insert + val.slice(end);
      const cursor = pos + 1 + baseIndent.length + 4;
      ta.selectionStart = ta.selectionEnd = cursor;
      return;
    }

    const extra = trimmedBefore.endsWith("{") || trimmedBefore.endsWith(":") ? "    " : "";
    const insert = `\n${baseIndent}${extra}`;
    ta.value = val.slice(0, pos) + insert + val.slice(end);
    ta.selectionStart = ta.selectionEnd = pos + insert.length;
  }

  function toggleLineComments() {
    const ta = el.editor;
    const val = ta.value;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const lineStart = val.lastIndexOf("\n", start - 1) + 1;
    const lineEndIdx = val.indexOf("\n", end);
    const blockEnd = lineEndIdx === -1 ? val.length : lineEndIdx;
    const lines = val.slice(lineStart, blockEnd).split("\n");
    const nonEmpty = lines.filter((l) => l.trim().length > 0);
    const allCommented = nonEmpty.length > 0 && nonEmpty.every((l) => l.trimStart().startsWith("//"));

    const toggled = lines.map((l) => {
      if (allCommented) {
        return l.replace(/^(\s*)\/\/\s?/, "$1");
      }
      const m = l.match(/^(\s*)(.*)$/);
      return `${m[1]}// ${m[2]}`;
    });
    const joined = toggled.join("\n");
    ta.value = val.slice(0, lineStart) + joined + val.slice(blockEnd);
    ta.selectionStart = lineStart;
    ta.selectionEnd = lineStart + joined.length;
  }

  function onEditorMutated() {
    if (!session.running) {
      startTimer();
    } else {
      checkAndRecordHesitation();
    }

    session.code = el.editor.value;
    updateGutterAndFooter();
    renderCommentStream();

    if (snapshotDebounceTimer) clearTimeout(snapshotDebounceTimer);
    snapshotDebounceTimer = setTimeout(() => {
      recordSnapshot();
      if (session.elapsedMs - session.lastMilestoneElapsedMs >= 12000) {
        flushMilestoneDiff();
      }
      updateEditorStatsUI();
      saveDraftToLocal();
    }, 400);
  }

  // Global 2-key Phase Shortcuts (macOS-friendly, avoids Chrome Cmd+1..4 / Alt+1..4 tab switching)
  // Direct jump: Ctrl+1..4 | Cycle prev/next: Ctrl+[ / Ctrl+]
  const PHASE_ORDER = ["clarify", "approach", "coding", "dryrun"];

  function cyclePhase(delta) {
    const idx = PHASE_ORDER.indexOf(session.currentPhase);
    const nextIdx = (idx + delta + PHASE_ORDER.length) % PHASE_ORDER.length;
    switchPhase(PHASE_ORDER[nextIdx]);
  }

  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey) {
      if (e.code === "Digit1") { e.preventDefault(); switchPhase("clarify"); }
      else if (e.code === "Digit2") { e.preventDefault(); switchPhase("approach"); }
      else if (e.code === "Digit3") { e.preventDefault(); switchPhase("coding"); }
      else if (e.code === "Digit4") { e.preventDefault(); switchPhase("dryrun"); }
      else if (e.code === "BracketRight") { e.preventDefault(); cyclePhase(1); }
      else if (e.code === "BracketLeft") { e.preventDefault(); cyclePhase(-1); }
    }
  });

  // --- UI Renderers ---
  function updateGutterAndFooter() {
    const lineCount = el.editor.value.split("\n").length;
    const nums = [];
    for (let i = 1; i <= lineCount; i++) nums.push(i);
    el.gutter.textContent = nums.join("\n");
    updateCursorFooter();
    updateEditorStatsUI();
  }

  function updateCursorFooter() {
    const { line, col } = getCursorLineAndCol();
    session.lastCursorLine = line;
    el.cursorPos.textContent = `Ln ${line}, Col ${col}`;
  }

  function updateEditorStatsUI() {
    el.statKeys.textContent = String(session.stats.keystrokes);
    el.statBackspaces.textContent = String(session.stats.backspaces);
    el.statPauses.textContent = String(session.stats.hesitations);
    el.statRewrites.textContent = String(session.stats.rewrites);
  }

  function updateClocksUI() {
    const totalSec = session.elapsedMs / 1000;
    el.totalClock.textContent = formatMMSS(totalSec);
    el.ptimeClarify.textContent = formatMMSS((session.phaseMs.clarify || 0) / 1000);
    el.ptimeApproach.textContent = formatMMSS((session.phaseMs.approach || 0) / 1000);
    el.ptimeCoding.textContent = formatMMSS((session.phaseMs.coding || 0) / 1000);
    el.ptimeDryrun.textContent = formatMMSS((session.phaseMs.dryrun || 0) / 1000);

    const targetSec = (session.targetMinutes || 25) * 60;
    el.clockBox.classList.toggle("warn", totalSec >= targetSec * 0.8 && totalSec < targetSec);
    el.clockBox.classList.toggle("overtime", totalSec >= targetSec);
  }

  function syncTimerUI() {
    const modeLabel =
      session.mode === "boss"
        ? `BOSS RAID · ${session.targetMinutes}m (2x EXP)`
        : session.mode === "warmup"
          ? `WARM-UP · ${session.targetMinutes}m`
          : `STANDARD · ${session.targetMinutes}m`;
    el.modeBadge.textContent = modeLabel;
    el.btnStartPause.textContent = session.running ? "⏸ Pause" : session.elapsedMs > 0 ? "▶ Resume" : "▶ Start";
    if (!session.running) {
      el.recIndicator.textContent =
        session.elapsedMs > 0 ? "⏸ Paused" : "● Standby (auto-starts on type)";
      el.recIndicator.className = "rec-indicator";
    }
    updateClocksUI();
  }

  function syncPhaseUI() {
    for (const btn of el.phaseBtns) {
      btn.classList.toggle("active", btn.dataset.phase === session.currentPhase);
    }
    el.phaseGuidance.textContent = PHASE_META[session.currentPhase].guidance;
  }

  function renderCommentStream() {
    const comments = extractEnglishComments(session.code);
    el.commentCount.textContent = `${comments.length} line${comments.length === 1 ? "" : "s"}`;
    if (comments.length === 0) {
      el.commentStream.innerHTML =
        '<div class="empty-hint">Your English <code>//</code> narration will appear here with timestamps as you type.</div>';
      return;
    }
    el.commentStream.innerHTML = comments
      .map(
        (c) => `
        <div class="stream-item">
          <div class="stream-item-head">
            <span>Ln ${c.line} · ${escapeHtml(PHASE_META[c.phase]?.short || c.phase)}</span>
            <span>@${formatMMSS(c.firstSeenSec)}</span>
          </div>
          <div class="stream-item-text">${escapeHtml(c.text)}</div>
        </div>`
      )
      .join("");
  }

  function renderEventFeed() {
    el.eventCount.textContent = `${session.events.length} events`;
    if (session.events.length === 0) {
      el.eventFeed.innerHTML =
        '<div class="empty-hint">Phase switches, &ge;5s hesitations, and line rewrites are logged automatically.</div>';
      return;
    }
    el.eventFeed.innerHTML = session.events
      .slice(0, 25)
      .map(
        (ev) => `
        <div class="stream-item">
          <div class="stream-item-head">
            <span>${escapeHtml(ev.type.toUpperCase())}</span>
            <span>${formatMMSS(ev.atSec)}</span>
          </div>
          <div>${escapeHtml(ev.message)}</div>
        </div>`
      )
      .join("");
  }

  // --- Draft Persistence & Zero-Click Background Auto-Sync ---
  function hasMeaningfulProgress() {
    return (
      session.stats.keystrokes > 0 ||
      session.stats.pastes > 0 ||
      session.stats.backspaces > 0 ||
      session.elapsedMs >= 1500
    );
  }

  function scheduleBackgroundSync(immediate = false) {
    if (!hasMeaningfulProgress()) return;
    if (bgSyncTimer) {
      clearTimeout(bgSyncTimer);
      bgSyncTimer = null;
    }
    if (immediate) {
      pushBackgroundSync(false);
    } else {
      bgSyncTimer = setTimeout(() => pushBackgroundSync(false), 700);
    }
  }

  async function pushBackgroundSync(useBeacon = false) {
    if (!hasMeaningfulProgress()) return false;
    const payload = exportSessionPayload();
    const body = JSON.stringify(payload);

    if (useBeacon && navigator.sendBeacon) {
      try {
        const blob = new Blob([body], { type: "text/plain;charset=UTF-8" });
        const queued = navigator.sendBeacon(`${SYNC_BASE_URL}/sync`, blob);
        if (queued) return true;
      } catch (_) {
        // Fall through to fetch
      }
    }

    try {
      const res = await fetch(`${SYNC_BASE_URL}/sync`, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=UTF-8" },
        body,
        keepalive: true
      });
      if (!res.ok) throw new Error("sync_failed");
      const data = await res.json();
      daemonConnected = true;
      const timeStr = new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
      });
      updateSyncBadgeUI(true, `Auto-Synced ${timeStr}`);
      if (data && data.heroMtime) {
        maybeHotReloadHeroData(data.heroMtime);
      }
      return data.savedAs || "latest_session.json";
    } catch (_) {
      daemonConnected = false;
      updateSyncBadgeUI(false, "Local Draft Saved");
      return null;
    }
  }

  async function checkDaemonHealth() {
    try {
      const res = await fetch(`${SYNC_BASE_URL}/health`, { cache: "no-store" });
      if (!res.ok) throw new Error("offline");
      const data = await res.json();
      if (!daemonConnected) {
        daemonConnected = true;
        updateSyncBadgeUI(true, "Auto-Sync Active");
        if (hasMeaningfulProgress()) {
          pushBackgroundSync(false);
        }
      }
      if (data && data.heroMtime) {
        maybeHotReloadHeroData(data.heroMtime);
      }
    } catch (_) {
      daemonConnected = false;
      updateSyncBadgeUI(false, "Local Draft Mode");
    }
  }

  function maybeHotReloadHeroData(serverMtime) {
    if (!lastHeroMtime) {
      lastHeroMtime = serverMtime;
      return;
    }
    if (serverMtime <= lastHeroMtime) return;
    lastHeroMtime = serverMtime;
    const s = document.createElement("script");
    s.src = `./hero_data.js?t=${Date.now()}`;
    s.onload = () => {
      heroState = window.HERO_STATE || heroState;
      renderHeroGuild();
      autoFormatLatexInDOM(document.body);
      s.remove();
    };
    document.head.appendChild(s);
  }

  function updateSyncBadgeUI(isOnline, label) {
    el.folderDot.classList.toggle("linked", isOnline);
    el.folderLabel.textContent = label;
  }

  const LOCAL_ACTIVITY_KEY = "whiteboard_hero_activity_ledger_v1";

  function syncLocalActivityLedger() {
    if (!hasMeaningfulProgress()) return;
    try {
      const raw = localStorage.getItem(LOCAL_ACTIVITY_KEY);
      const ledger = raw ? JSON.parse(raw) : { sessions: {} };
      if (!ledger || typeof ledger.sessions !== "object") ledger.sessions = {};
      const commentsCount = extractEnglishComments(session.code).length;
      const hb = ensureHourBucket();
      hb.englishLines = Math.max(hb.englishLines || 0, commentsCount);
      const sid = session.sessionId || `sess_${slugify(session.title)}`;
      ledger.sessions[sid] = {
        title: session.title,
        date: localDateStamp(),
        updatedAt: new Date().toISOString(),
        totalDurationSec: Number((session.elapsedMs / 1000).toFixed(1)),
        phaseSplitsSec: {
          clarify: Number(((session.phaseMs.clarify || 0) / 1000).toFixed(1)),
          approach: Number(((session.phaseMs.approach || 0) / 1000).toFixed(1)),
          coding: Number(((session.phaseMs.coding || 0) / 1000).toFixed(1)),
          dryrun: Number(((session.phaseMs.dryrun || 0) / 1000).toFixed(1))
        },
        keystrokes: Number(session.stats.keystrokes || 0),
        hesitations: Number(session.stats.hesitations || 0),
        englishLines: commentsCount,
        hourlyBuckets: session.hourlyBuckets || {}
      };
      localStorage.setItem(LOCAL_ACTIVITY_KEY, JSON.stringify(ledger));
    } catch (_) {
      // Ignore storage quota errors
    }
  }

  function saveDraftToLocal() {
    try {
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(session));
      syncLocalActivityLedger();
      el.autosaveStatus.textContent = `Saved ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`;
    } catch (_) {
      el.autosaveStatus.textContent = "Local storage full";
    }
    scheduleBackgroundSync(false);
  }

  function restoreDraftFromLocal() {
    try {
      const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed.code !== "string") return false;
      parsed.running = false;
      session = parsed;
      return true;
    } catch (_) {
      return false;
    }
  }

  // --- Export & File System Sync ---
  function exportSessionPayload(flushFinalMilestone = false) {
    recordSnapshot();
    if (flushFinalMilestone) {
      flushMilestoneDiff("Session completed");
    }
    const comments = extractEnglishComments(session.code);
    const totalSec = Number((session.elapsedMs / 1000).toFixed(1));
    return {
      schemaVersion: 1,
      sessionId: session.sessionId || `sess_legacy_${slugify(session.title)}`,
      exportedAt: new Date().toISOString(),
      title: session.title,
      presetId: session.presetId,
      mode: session.mode,
      skillId: session.skillId,
      targetMinutes: session.targetMinutes,
      totalDurationSec: totalSec,
      totalDurationFormatted: formatMMSS(totalSec),
      phaseSplitsSec: {
        clarify: Number(((session.phaseMs.clarify || 0) / 1000).toFixed(1)),
        approach: Number(((session.phaseMs.approach || 0) / 1000).toFixed(1)),
        coding: Number(((session.phaseMs.coding || 0) / 1000).toFixed(1)),
        dryrun: Number(((session.phaseMs.dryrun || 0) / 1000).toFixed(1))
      },
      hourlyBuckets: session.hourlyBuckets || {},
      metrics: { ...session.stats },
      englishComments: comments,
      hesitations: session.hesitations,
      editMilestones: session.editMilestones,
      finalCode: session.code,
      snapshots: session.snapshots
    };
  }

  // --- Finish Quest Flow ---
  let latestExportPayload = null;
  let latestFilenameBase = "";

  async function handleFinishQuest() {
    pauseTimer("Finished quest");
    const payload = exportSessionPayload(true);
    latestExportPayload = payload;
    latestFilenameBase = `${localDateStamp()}_${slugify(payload.title)}`;

    const syncedFile = await pushBackgroundSync(false);

    if (syncedFile) {
      el.finishSaveBanner.textContent = `✅ Auto-synced in background (${syncedFile})! Nothing to download or copy — just switch to Antigravity chat and tell me you're done!`;
      el.handoffPromptBox.value = `我寫完了！幫我看一下剛剛的 ${payload.title}`;
    } else {
      el.finishSaveBanner.textContent =
        "Session saved locally! Open 'Optional Manual Backup' below if you want to copy or download the JSON.";
      el.handoffPromptBox.value = `Review my live coding session for "${payload.title}" and update my RPG Hero stats!`;
    }

    el.finishSummaryStats.innerHTML = `
      <div class="summary-stat-box">
        <strong>${escapeHtml(payload.totalDurationFormatted)}</strong>
        <span>Total Time</span>
      </div>
      <div class="summary-stat-box">
        <strong>${payload.englishComments.length}</strong>
        <span>English Lines</span>
      </div>
      <div class="summary-stat-box">
        <strong>${payload.hesitations.length}</strong>
        <span>Pauses (&ge;5s)</span>
      </div>
      <div class="summary-stat-box">
        <strong>${payload.editMilestones.length}</strong>
        <span>Edit Milestones</span>
      </div>
    `;

    el.copyFeedback.textContent = "";
    el.finishDialog.showModal();
  }

  function buildCompactPasteBundle(payload) {
    const compact = {
      title: payload.title,
      mode: payload.mode,
      skillId: payload.skillId,
      totalDurationFormatted: payload.totalDurationFormatted,
      phaseSplitsSec: payload.phaseSplitsSec,
      metrics: payload.metrics,
      englishComments: payload.englishComments,
      hesitations: payload.hesitations,
      editMilestones: payload.editMilestones,
      finalCode: payload.finalCode
    };
    return [
      `Please review my live coding interview session for **${payload.title}** and update my RPG Hero profile!`,
      "```json",
      JSON.stringify(compact, null, 2),
      "```"
    ].join("\n");
  }

  // --- Replay Tab Controller ---
  function loadReplayPayload(payload) {
    stopReplayPlayback();
    replayData = payload;
    replayIdx = Math.max(0, (payload.snapshots?.length || 1) - 1);

    el.replayTitle.textContent = `Flight Replay — ${payload.title || "Untitled Session"}`;
    el.replayMeta.textContent = `Total Duration: ${payload.totalDurationFormatted || formatMMSS(payload.totalDurationSec || 0)} · ${payload.snapshots?.length || 0} keyframes · ${payload.hesitations?.length || 0} hesitations · ${payload.editMilestones?.length || 0} edit diffs`;

    const maxIdx = Math.max(0, (payload.snapshots?.length || 1) - 1);
    el.replaySlider.max = String(maxIdx);
    el.replaySlider.value = String(replayIdx);

    renderReplayMarkers(payload);
    renderReplayFrame(replayIdx);
    renderReplayAnalytics(payload);
  }

  function renderReplayMarkers(payload) {
    const totalMs = Math.max(1, (payload.totalDurationSec || 0) * 1000);
    const dots = [];
    for (const h of payload.hesitations || []) {
      const pct = Math.min(100, Math.max(0, ((h.atSec * 1000) / totalMs) * 100));
      dots.push(
        `<span class="marker-dot hesitation" style="left:${pct.toFixed(1)}%" title="Pause ${h.durationSec}s on Ln ${h.line}"></span>`
      );
    }
    el.replayMarkers.innerHTML = dots.join("");
  }

  function renderReplayFrame(index) {
    if (!replayData || !Array.isArray(replayData.snapshots) || replayData.snapshots.length === 0) {
      el.replayCodeView.textContent = "// No snapshots recorded yet.";
      return;
    }
    const clamped = Math.min(replayData.snapshots.length - 1, Math.max(0, index));
    replayIdx = clamped;
    el.replaySlider.value = String(clamped);

    const frame = replayData.snapshots[clamped];
    const totalSec = replayData.totalDurationSec || 0;
    el.replayCodeView.textContent = frame.code;
    el.replayClock.textContent = `${formatMMSS((frame.tMs || 0) / 1000)} / ${formatMMSS(totalSec)}`;
    el.replayPhaseBadge.textContent = PHASE_META[frame.phase]?.short || frame.phase;
    el.replayFrameInfo.textContent = `Keyframe ${clamped + 1} / ${replayData.snapshots.length}`;
  }

  function toggleReplayPlayback() {
    if (!replayData || !replayData.snapshots || replayData.snapshots.length <= 1) return;
    if (replayPlaying) {
      stopReplayPlayback();
      return;
    }
    if (replayIdx >= replayData.snapshots.length - 1) {
      replayIdx = 0;
      renderReplayFrame(0);
    }
    replayPlaying = true;
    el.btnReplayPlay.textContent = "⏸ Pause";
    scheduleNextReplayStep();
  }

  function scheduleNextReplayStep() {
    if (!replayPlaying || !replayData) return;
    const snaps = replayData.snapshots;
    if (replayIdx >= snaps.length - 1) {
      stopReplayPlayback();
      return;
    }
    const speed = Number(el.replaySpeed.value) || 4;
    const currT = snaps[replayIdx].tMs || 0;
    const nextT = snaps[replayIdx + 1].tMs || currT + 400;
    const rawGap = Math.max(120, Math.min(2500, nextT - currT));
    const waitMs = Math.max(45, Math.round(rawGap / speed));

    replayTimer = setTimeout(() => {
      renderReplayFrame(replayIdx + 1);
      scheduleNextReplayStep();
    }, waitMs);
  }

  function stopReplayPlayback() {
    replayPlaying = false;
    if (replayTimer) {
      clearTimeout(replayTimer);
      replayTimer = null;
    }
    el.btnReplayPlay.textContent = "▶ Play";
  }

  function renderReplayAnalytics(payload) {
    const splits = payload.phaseSplitsSec || { clarify: 0, approach: 0, coding: 0, dryrun: 0 };
    const sum = Math.max(1, splits.clarify + splits.approach + splits.coding + splits.dryrun);
    const items = [
      { key: "clarify", label: "1. Clarify", cls: "split-seg-clarify", color: "#38bdf8" },
      { key: "approach", label: "2. Approach", cls: "split-seg-approach", color: "#a78bfa" },
      { key: "coding", label: "3. Coding", cls: "split-seg-coding", color: "#34d399" },
      { key: "dryrun", label: "4. Dry Run", cls: "split-seg-dryrun", color: "#fbbf24" }
    ];

    el.replaySplitBar.innerHTML = items
      .map((it) => {
        const pct = ((splits[it.key] || 0) / sum) * 100;
        return `<div class="${it.cls}" style="width:${pct.toFixed(1)}%" title="${it.label}: ${formatMMSS(splits[it.key] || 0)}"></div>`;
      })
      .join("");

    el.replaySplitLegend.innerHTML = items
      .map(
        (it) => `
        <div class="legend-item">
          <span><span class="legend-swatch" style="background:${it.color}"></span>${it.label}</span>
          <strong>${formatMMSS(splits[it.key] || 0)}</strong>
        </div>`
      )
      .join("");

    const hes = payload.hesitations || [];
    el.replayHesCount.textContent = String(hes.length);
    el.replayHesList.innerHTML =
      hes.length === 0
        ? '<div class="empty-hint">Zero pauses &ge;5s recorded in this session!</div>'
        : hes
            .map(
              (h) => `
              <div class="stream-item">
                <div class="stream-item-head">
                  <span>@${formatMMSS(h.atSec)} · ${escapeHtml(PHASE_META[h.phase]?.short || h.phase)} · Ln ${h.line}</span>
                  <strong>${h.durationSec}s pause</strong>
                </div>
                <div class="stream-item-text">${escapeHtml(h.lineText || "(blank line)")}</div>
              </div>`
            )
            .join("");

    const diffs = payload.editMilestones || [];
    el.replayDiffCount.textContent = String(diffs.length);
    el.replayDiffList.innerHTML =
      diffs.length === 0
        ? '<div class="empty-hint">No line rewrites or diff milestones recorded yet.</div>'
        : diffs
            .map(
              (d) => `
              <div class="diff-card">
                <div class="stream-item-head">
                  <span>${escapeHtml(d.reason)} (${escapeHtml(PHASE_META[d.phase]?.short || d.phase)})</span>
                  <span>@${formatMMSS(d.atSec)}</span>
                </div>
                ${(d.removed || []).map((r) => `<div class="diff-line-del">- ${escapeHtml(r)}</div>`).join("")}
                ${(d.added || []).map((a) => `<div class="diff-line-add">+ ${escapeHtml(a)}</div>`).join("")}
              </div>`
            )
            .join("");
  }

  // --- Hero Guild RPG Renderer ---
  function renderHeroGuild() {
    const h = heroState.hero || {
      name: "Kristin",
      className: "C++ Whiteboard Adventurer",
      title: "Novice Coder",
      titleZh: "初階白板見習生",
      level: 1,
      xp: 0,
      nextLevelXp: 100,
      totalXp: 0,
      questsCleared: 0,
      bossesSlain: 0,
      streakDays: 0
    };

    const pct = Math.min(100, Math.max(0, (h.xp / Math.max(1, h.nextLevelXp)) * 100));
    const fullTitle = `${h.title} · ${h.titleZh}`;

    // Top HUD
    document.getElementById("hud-crest").textContent = `Lv.${h.level}`;
    document.getElementById("hud-title").textContent = fullTitle;
    document.getElementById("hud-xp-fill").style.width = `${pct.toFixed(1)}%`;
    document.getElementById("hud-xp-bar").setAttribute("aria-valuenow", String(Math.round(pct)));
    document.getElementById("hud-xp-text").textContent = `${h.xp} / ${h.nextLevelXp} EXP`;

    const dashLink = document.getElementById("link-dashboard");
    if (dashLink) {
      let pendingPts = 0;
      const farmZones = (heroState.farm && heroState.farm.zones) || {};
      try {
        const savedRaw = localStorage.getItem("whiteboard_hero_farm_state_v1");
        const saved = savedRaw ? JSON.parse(savedRaw) : null;
        const sameStamp = saved && saved.heroUpdatedAt === (heroState.updatedAt || "");
        for (const [zid, hz] of Object.entries(farmZones)) {
          const sz = sameStamp && saved.zones && saved.zones[zid];
          const sp = sz ? Number(sz.seedPts || 0) : Number(hz.seedPts || 0);
          const mp = sz ? Number(sz.maturePts || 0) : Number(hz.maturePts || 0);
          pendingPts += Math.max(0, sp) + Math.max(0, mp);
        }
      } catch (_) {
        for (const hz of Object.values(farmZones)) {
          pendingPts += Number(hz.seedPts || 0) + Number(hz.maturePts || 0);
        }
      }
      dashLink.textContent = pendingPts > 0 ? `🌾 Farm Dashboard (+${pendingPts})` : "🌾 Farm Dashboard";
    }

    // Guild Banner
    const emblemIcons = ["🗡️", "⚔️", "🛡️", "🏹", "🔮", "👑"];
    const emblem = emblemIcons[Math.min(emblemIcons.length - 1, Math.floor((h.level - 1) / 3))];
    document.getElementById("guild-emblem").textContent = emblem;
    document.getElementById("guild-level-chip").textContent = `LV. ${h.level}`;
    document.getElementById("guild-hero-name").textContent = h.name;
    document.getElementById("guild-hero-class").textContent = h.className;
    document.getElementById("guild-hero-title").textContent = fullTitle;
    document.getElementById("guild-xp-fill").style.width = `${pct.toFixed(1)}%`;
    document.getElementById("guild-xp-detail").textContent = `${h.xp} / ${h.nextLevelXp} EXP to Level ${h.level + 1}`;
    document.getElementById("guild-total-xp").textContent = `Total Earned: ${h.totalXp} EXP`;
    document.getElementById("kpi-quests").textContent = String(h.questsCleared);
    document.getElementById("kpi-bosses").textContent = String(h.bossesSlain);
    document.getElementById("kpi-streak").textContent = String(h.streakDays);

    // 6 Stats
    const statOrder = ["INT", "DEX", "DEF", "CHA", "AGI", "WIS"];
    const statsObj = heroState.stats || {};
    const statEntries = statOrder.map((k) => statsObj[k] || { code: k, name: k, nameZh: "", value: 10, desc: "" });

    document.getElementById("guild-stat-bars").innerHTML = statEntries
      .map(
        (st) => `
        <div class="stat-row">
          <div class="stat-row-top">
            <span><code>${escapeHtml(st.code)}</code> · ${escapeHtml(st.name)} (${escapeHtml(st.nameZh)})</span>
            <span>${st.value} / 100</span>
          </div>
          <div class="stat-bar-track">
            <div class="stat-bar-fill" style="width:${Math.min(100, st.value)}%"></div>
          </div>
          <div class="stat-row-desc">${escapeHtml(st.desc)}</div>
        </div>`
      )
      .join("");

    renderRadarSVG(statEntries);

    // Skill Tree
    const skills = heroState.skills || [];
    document.getElementById("guild-skill-tree").innerHTML = skills
      .map((sk) => {
        const spct = Math.min(100, (sk.xp / Math.max(1, sk.nextXp || 100)) * 100);
        return `
          <div class="skill-node">
            <div class="skill-node-top">
              <span>${escapeHtml(sk.name)}</span>
              <span>Lv. ${sk.level} / ${sk.maxLevel}</span>
            </div>
            <div class="skill-sub">${escapeHtml(sk.nameZh)} · ${sk.xp}/${sk.nextXp || 100} XP</div>
            <div class="stat-bar-track">
              <div class="stat-bar-fill" style="width:${spct.toFixed(1)}%"></div>
            </div>
          </div>`;
      })
      .join("");

    // Bounties (Guild + Arena mini list)
    const bounties = heroState.bounties || [];
    document.getElementById("guild-bounties").innerHTML = bounties
      .map((b) => {
        const pips =
          "●".repeat(Math.min(b.requiredHits, b.cleanHits)) +
          "○".repeat(Math.max(0, b.requiredHits - b.cleanHits));
        const slain = b.status === "slain" || b.cleanHits >= b.requiredHits;
        return `
          <div class="bounty-card ${slain ? "slain" : ""}">
            <div class="bounty-head">
              <span>${slain ? "✅ SLAIN: " : "👾 "}${escapeHtml(b.monster)} (${escapeHtml(b.monsterZh)})</span>
              <span class="hit-pips" title="${b.cleanHits}/${b.requiredHits} clean streak">${pips} +${b.rewardXp} XP</span>
            </div>
            <div class="stat-row-desc">${escapeHtml(b.rule)}</div>
          </div>`;
      })
      .join("");

    el.arenaBountyWatch.innerHTML = bounties
      .filter((b) => b.status !== "slain")
      .map((b) => {
        const pips =
          "●".repeat(Math.min(b.requiredHits, b.cleanHits)) +
          "○".repeat(Math.max(0, b.requiredHits - b.cleanHits));
        return `
          <li class="mini-bounty-item">
            <div class="mini-bounty-top">
              <span>${escapeHtml(b.monster)}</span>
              <span class="hit-pips">${pips}</span>
            </div>
            <div class="stat-row-desc">${escapeHtml(b.rule)}</div>
          </li>`;
      })
      .join("");

    // Quest Log
    const qlog = heroState.questLog || [];
    document.getElementById("guild-quest-count").textContent = `${qlog.length} Quest${qlog.length === 1 ? "" : "s"}`;
    document.getElementById("guild-quest-log").innerHTML =
      qlog.length === 0
        ? `<div class="empty-hint">
            <strong>Your Adventure Begins at Lv. 1!</strong> Head to the <strong>Live Arena</strong>, complete your first coding quest with inline English comments, and tell Antigravity <code>"Review!"</code> to earn your first EXP, stat upgrades, and rank seal.
          </div>`
        : qlog
            .map(
              (q) => `
              <article class="quest-log-card">
                <div class="grade-seal">${escapeHtml(q.grade || "A")}</div>
                <div>
                  <strong>${escapeHtml(q.title)}</strong>
                  <div class="stat-row-desc">${escapeHtml(q.date || "")} · Duration: ${formatMMSS(q.durationSec || 0)} · ${escapeHtml(q.statSummary || "")}</div>
                  <div class="stat-row-desc">${escapeHtml(q.highlights || "")}</div>
                </div>
                <div class="hero-rank-pill">+${q.xpEarned || 0} EXP</div>
              </article>`
            )
            .join("");
  }

  function renderRadarSVG(statEntries) {
    const size = 280;
    const cx = size / 2;
    const cy = size / 2;
    const radius = 96;
    const rings = [20, 40, 60, 80, 100];

    const pointAt = (idx, valRatio) => {
      const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / 6;
      return {
        x: cx + radius * valRatio * Math.cos(angle),
        y: cy + radius * valRatio * Math.sin(angle)
      };
    };

    const ringPolys = rings
      .map((r) => {
        const pts = statEntries
          .map((_, idx) => {
            const p = pointAt(idx, r / 100);
            return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
          })
          .join(" ");
        return `<polygon points="${pts}" fill="none" stroke="currentColor" stroke-opacity="0.16" stroke-width="1"/>`;
      })
      .join("");

    const axes = statEntries
      .map((st, idx) => {
        const outer = pointAt(idx, 1);
        const lbl = pointAt(idx, 1.24);
        return `
          <line x1="${cx}" y1="${cy}" x2="${outer.x.toFixed(1)}" y2="${outer.y.toFixed(1)}" stroke="currentColor" stroke-opacity="0.18" stroke-width="1"/>
          <text x="${lbl.x.toFixed(1)}" y="${lbl.y.toFixed(1)}" text-anchor="middle" dominant-baseline="middle" font-size="11" font-weight="700" fill="currentColor">${escapeHtml(st.code)} (${st.value})</text>
        `;
      })
      .join("");

    const heroPts = statEntries
      .map((st, idx) => {
        const ratio = Math.max(0.08, Math.min(1, (st.value || 10) / 100));
        const p = pointAt(idx, ratio);
        return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
      })
      .join(" ");

    const heroDots = statEntries
      .map((st, idx) => {
        const ratio = Math.max(0.08, Math.min(1, (st.value || 10) / 100));
        const p = pointAt(idx, ratio);
        return `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4" fill="#818cf8" stroke="#ffffff" stroke-width="1.5"/>`;
      })
      .join("");

    document.getElementById("radar-svg-container").innerHTML = `
      <svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="Six-stat interview radar chart">
        ${ringPolys}
        ${axes}
        <polygon points="${heroPts}" fill="rgba(99, 102, 241, 0.30)" stroke="#818cf8" stroke-width="2.2"/>
        ${heroDots}
      </svg>
    `;
  }

  // --- Wire Up UI Events ---
  function populatePresets() {
    el.presetSelect.innerHTML = presets
      .map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.title)}</option>`)
      .join("");
  }

  function loadPresetIntoSession(presetId) {
    const found = presets.find((p) => p.id === presetId) || presets[0];
    pauseTimer("Switched quest");
    session = createFreshSession(found);
    applySessionToArenaUI();
    saveDraftToLocal();
  }

  function renderProblemPanel() {
    const titleEl = document.getElementById("problem-panel-title");
    const bodyEl = document.getElementById("problem-panel-body");
    const diffEl = document.getElementById("problem-diff-badge");
    const targetEl = document.getElementById("problem-target-badge");
    if (!titleEl || !bodyEl) return;

    const preset = presets.find((p) => p.id === session.presetId) || null;
    titleEl.textContent = session.title || (preset && preset.title) || "Interview Problem";

    const diff = (preset && preset.difficulty) || (session.mode === "boss" ? "Boss" : "Standard");
    if (diffEl) {
      diffEl.textContent = diff;
      diffEl.className = "problem-diff-badge";
      if (diff.toLowerCase() === "easy") diffEl.classList.add("easy");
      if (diff.toLowerCase() === "boss") diffEl.classList.add("boss");
    }
    if (targetEl) {
      targetEl.textContent = `${session.targetMinutes || 25}m`;
    }

    if (typeof session.customStatement === "string" && session.customStatement.trim()) {
      bodyEl.innerHTML = `<p class="problem-statement-text">${escapeHtml(session.customStatement)}</p>`;
      return;
    }

    const stmt = (preset && preset.statement) || "Click '✏️ 編輯題目' to paste your problem description here.";
    const examples = (preset && Array.isArray(preset.examples)) ? preset.examples : [];
    const constraints = (preset && Array.isArray(preset.constraints)) ? preset.constraints : [];

    let html = `<p class="problem-statement-text">${escapeHtml(stmt)}</p>`;

    if (examples.length > 0) {
      html += `<div><h3 class="problem-section-label">Examples</h3><div style="display:flex;flex-direction:column;gap:0.5rem;">`;
      examples.forEach((ex, idx) => {
        html += `
          <div class="problem-example-card">
            <div><strong>Example ${idx + 1}:</strong></div>
            <div><strong>Input:</strong> <code>${escapeHtml(ex.input)}</code></div>
            <div><strong>Output:</strong> <code>${escapeHtml(ex.output)}</code></div>
            ${ex.note ? `<div style="color:var(--muted);"><strong>Explanation:</strong> ${escapeHtml(ex.note)}</div>` : ""}
          </div>`;
      });
      html += `</div></div>`;
    }

    if (constraints.length > 0) {
      html += `<div><h3 class="problem-section-label">Constraints</h3><ul class="problem-constraints-list">`;
      constraints.forEach((c) => {
        html += `<li><code>${escapeHtml(c)}</code></li>`;
      });
      html += `</ul></div>`;
    }

    bodyEl.innerHTML = html;
  }

  function applySessionToArenaUI() {
    el.presetSelect.value = session.presetId || "custom";
    el.titleInput.value = session.title || "";
    el.editor.value = session.code || "";
    syncTimerUI();
    syncPhaseUI();
    updateGutterAndFooter();
    renderProblemPanel();
    renderCommentStream();
    renderEventFeed();
  }

  el.presetSelect.addEventListener("change", () => {
    const nextId = el.presetSelect.value;
    if (session.stats.keystrokes > 5 || session.elapsedMs > 10000) {
      el.resetDialog.dataset.pendingPreset = nextId;
      el.resetDialog.showModal();
    } else {
      loadPresetIntoSession(nextId);
    }
  });

  el.titleInput.addEventListener("input", () => {
    session.title = el.titleInput.value.trim() || "Custom Interview Problem";
    renderProblemPanel();
    saveDraftToLocal();
  });

  el.btnStartPause.addEventListener("click", () => {
    if (session.running) pauseTimer("Paused by user");
    else startTimer();
  });

  el.btnFinish.addEventListener("click", handleFinishQuest);

  el.btnReset.addEventListener("click", () => {
    delete el.resetDialog.dataset.pendingPreset;
    el.resetDialog.showModal();
  });

  el.resetDialog.addEventListener("close", () => {
    const action = el.resetDialog.returnValue;
    el.resetDialog.returnValue = "";
    if (action === "confirm-reset") {
      const targetPreset = el.resetDialog.dataset.pendingPreset || el.presetSelect.value;
      delete el.resetDialog.dataset.pendingPreset;
      loadPresetIntoSession(targetPreset);
    } else if (el.resetDialog.dataset.pendingPreset) {
      delete el.resetDialog.dataset.pendingPreset;
      el.presetSelect.value = session.presetId;
    }
  });

  el.finishDialog.addEventListener("close", () => {
    const action = el.finishDialog.returnValue;
    el.finishDialog.returnValue = "";
    if (action === "replay") {
      const replayTab = document.getElementById("tab-replay");
      if (replayTab) selectTab(replayTab, true);
    }
  });

  for (const btn of el.phaseBtns) {
    btn.addEventListener("click", () => switchPhase(btn.dataset.phase));
  }

  // Flush final telemetry immediately when user switches from browser to Antigravity chat!
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      pushBackgroundSync(true);
    } else {
      checkDaemonHealth();
    }
  });

  window.addEventListener("pagehide", () => {
    pushBackgroundSync(true);
  });

  async function copyTextSafe(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (_) {
        // Fallback below
      }
    }
    const tmp = document.createElement("textarea");
    tmp.value = text;
    tmp.style.position = "fixed";
    tmp.style.opacity = "0";
    document.body.appendChild(tmp);
    tmp.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch (_) {
      ok = false;
    }
    tmp.remove();
    return ok;
  }

  el.btnCopyChatPrompt.addEventListener("click", async () => {
    await copyTextSafe(el.handoffPromptBox.value);
    el.copyFeedback.textContent = "✅ Copied short review prompt! Paste it into Antigravity chat.";
  });

  el.btnCopyFullBundle.addEventListener("click", async () => {
    if (!latestExportPayload) latestExportPayload = exportSessionPayload();
    const bundle = buildCompactPasteBundle(latestExportPayload);
    await copyTextSafe(bundle);
    el.copyFeedback.textContent = "✅ Copied full telemetry + code bundle! Paste directly into Antigravity chat.";
  });

  el.btnDownloadJson.addEventListener("click", () => {
    if (!latestExportPayload) latestExportPayload = exportSessionPayload();
    const name = `${latestFilenameBase || `${localDateStamp()}_session`}_session.json`;
    const blob = new Blob([JSON.stringify(latestExportPayload, null, 2)], {
      type: "application/json"
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
    el.copyFeedback.textContent = `💾 Downloaded ${name}`;
  });

  // Replay controls
  el.btnReplayPlay.addEventListener("click", toggleReplayPlayback);
  el.replaySlider.addEventListener("input", () => {
    stopReplayPlayback();
    renderReplayFrame(Number(el.replaySlider.value));
  });
  el.btnUseLiveSession.addEventListener("click", () => {
    loadReplayPayload(exportSessionPayload());
  });
  el.inputLoadSession.addEventListener("change", async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      loadReplayPayload(parsed);
    } catch (_) {
      alert("Could not parse session JSON file.");
    }
    e.target.value = "";
  });

  // --- Arena Workspace Layout Controls (Problem Panel Toggle, Sidebar Collapse, Compact Top, Font Size) ---
  function initWorkspaceControls() {
    const LAYOUT_PREFS_KEY = "whiteboard_hero_layout_prefs_v1";
    const arenaLayout = document.querySelector(".arena-layout");
    const arenaGrid = document.querySelector(".arena-grid");
    const codeShell = document.getElementById("code-shell");
    const btnFontDec = document.getElementById("btn-font-dec");
    const btnFontInc = document.getElementById("btn-font-inc");
    const btnProblem = document.getElementById("btn-toggle-problem");
    const btnCloseProblem = document.getElementById("btn-close-problem");
    const btnCompact = document.getElementById("btn-toggle-compact");
    const btnSidebar = document.getElementById("btn-toggle-sidebar");

    const btnEditProblem = document.getElementById("btn-edit-problem");
    const problemBody = document.getElementById("problem-panel-body");
    const problemEditWrap = document.getElementById("problem-edit-wrap");
    const problemTextarea = document.getElementById("problem-custom-textarea");
    const btnSaveProblem = document.getElementById("btn-save-problem-text");
    const btnResetProblem = document.getElementById("btn-reset-problem-text");

    if (!arenaLayout || !arenaGrid || !codeShell) return;

    let prefs = { fontPx: 15, compactTop: false, hideSidebar: false, hideProblem: false };
    try {
      const saved = JSON.parse(localStorage.getItem(LAYOUT_PREFS_KEY) || "null");
      if (saved && typeof saved === "object") {
        prefs = {
          fontPx: Math.min(22, Math.max(13, Number(saved.fontPx) || 15)),
          compactTop: Boolean(saved.compactTop),
          hideSidebar: Boolean(saved.hideSidebar),
          hideProblem: Boolean(saved.hideProblem)
        };
      }
    } catch (_) {
      // Ignore storage read errors
    }

    function applyPrefs() {
      codeShell.style.setProperty("--editor-font-size", `${prefs.fontPx}px`);
      arenaLayout.classList.toggle("top-compact", prefs.compactTop);
      arenaGrid.classList.toggle("sidebar-collapsed", prefs.hideSidebar);
      arenaGrid.classList.toggle("problem-collapsed", prefs.hideProblem);
      if (btnProblem) {
        btnProblem.textContent = prefs.hideProblem ? "📖 顯示題目" : "📖 隱藏題目";
      }
      if (btnCompact) {
        btnCompact.textContent = prefs.compactTop ? "⬇ 展開上方" : "⬆ 收合上方";
      }
      if (btnSidebar) {
        btnSidebar.textContent = prefs.hideSidebar ? "◫ 展開右側" : "◫ 收合右側";
      }
      try {
        localStorage.setItem(LAYOUT_PREFS_KEY, JSON.stringify(prefs));
      } catch (_) {
        // Ignore storage write errors
      }
    }

    function setEditMode(editing) {
      if (!problemBody || !problemEditWrap || !problemTextarea) return;
      problemBody.hidden = editing;
      problemEditWrap.hidden = !editing;
      if (editing) {
        const preset = presets.find((p) => p.id === session.presetId);
        problemTextarea.value = session.customStatement || (preset && preset.statement) || "";
        problemTextarea.focus();
      }
    }

    if (btnFontDec) {
      btnFontDec.addEventListener("click", () => {
        prefs.fontPx = Math.max(13, prefs.fontPx - 1);
        applyPrefs();
      });
    }
    if (btnFontInc) {
      btnFontInc.addEventListener("click", () => {
        prefs.fontPx = Math.min(22, prefs.fontPx + 1);
        applyPrefs();
      });
    }
    if (btnProblem) {
      btnProblem.addEventListener("click", () => {
        prefs.hideProblem = !prefs.hideProblem;
        applyPrefs();
      });
    }
    if (btnCloseProblem) {
      btnCloseProblem.addEventListener("click", () => {
        prefs.hideProblem = true;
        applyPrefs();
      });
    }
    if (btnCompact) {
      btnCompact.addEventListener("click", () => {
        prefs.compactTop = !prefs.compactTop;
        applyPrefs();
      });
    }
    if (btnSidebar) {
      btnSidebar.addEventListener("click", () => {
        prefs.hideSidebar = !prefs.hideSidebar;
        applyPrefs();
      });
    }
    if (btnEditProblem) {
      btnEditProblem.addEventListener("click", () => {
        setEditMode(problemEditWrap && problemEditWrap.hidden);
      });
    }
    if (btnSaveProblem) {
      btnSaveProblem.addEventListener("click", () => {
        session.customStatement = problemTextarea.value.trim();
        setEditMode(false);
        renderProblemPanel();
        saveDraftToLocal();
      });
    }
    if (btnResetProblem) {
      btnResetProblem.addEventListener("click", () => {
        delete session.customStatement;
        setEditMode(false);
        renderProblemPanel();
        saveDraftToLocal();
      });
    }

    applyPrefs();
  }

  // --- Boot ---
  async function init() {
    populatePresets();
    const restored = restoreDraftFromLocal();
    if (!restored && presets[0]) {
      session = createFreshSession(presets[0]);
    }
    applySessionToArenaUI();
    initWorkspaceControls();
    renderHeroGuild();
    autoFormatLatexInDOM(document.body);

    await checkDaemonHealth();
    setInterval(checkDaemonHealth, 8000);
  }

  init();
})();

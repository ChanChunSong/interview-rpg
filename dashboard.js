/* Whiteboard Hero — Living Farm RPG Dashboard Controller
 * Connects real telemetry from index.html (localStorage + sync_daemon.py + activity_data.js)
 * and AI-graded hero/farm state (hero_data.js) with zero-overlap in-scene growth popovers.
 */
(() => {
  "use strict";

  const W = 640;
  const H = 360;
  const DRAFT_KEY = "whiteboard_hero_active_draft_v1";
  const LOCAL_ACTIVITY_KEY = "whiteboard_hero_activity_ledger_v1";
  const FARM_STORAGE_KEY = "whiteboard_hero_farm_state_v1";

  const isRemoteHttps = window.location.protocol === "https:";
  const SYNC_HOST = !window.location.hostname || isRemoteHttps ? "127.0.0.1" : window.location.hostname;
  const SYNC_BASE_URL = `http://${SYNC_HOST}:8765`;

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // =================================================================
  // 1. RANK & LEVEL CURVE (Matches PROTOCOL.md: 100 + (L - 1) * 40)
  // =================================================================
  const RANKS = [
    { min: 1,  en: "Novice Coder",          zh: "初階白板見習生" },
    { min: 3,  en: "STL Squire",            zh: "STL 劍士學徒" },
    { min: 5,  en: "Pattern Ranger",        zh: "演算法遊俠" },
    { min: 8,  en: "Invariant Knight",      zh: "不變量騎士" },
    { min: 11, en: "Complexity Mage",       zh: "複雜度魔導師" },
    { min: 15, en: "Whiteboard Paladin",    zh: "白板聖騎士" },
    { min: 20, en: "Staff Interview Slayer", zh: "面試傳奇勇者" }
  ];

  function computeLevelFromTotalXp(totalXp) {
    let lv = 1;
    let rem = Math.max(0, Math.floor(totalXp));
    while (true) {
      const req = 100 + (lv - 1) * 40;
      if (rem < req) {
        let rank = RANKS[0];
        for (const r of RANKS) if (lv >= r.min) rank = r;
        return { level: lv, xp: rem, nextXp: req, totalXp: Math.max(0, Math.floor(totalXp)), rank };
      }
      rem -= req;
      lv += 1;
    }
  }

  // =================================================================
  // 2. HANDCRAFTED PIXEL-ART BITMAP SPRITE LIBRARY
  // =================================================================
  const PAL = {
    ".": null, "K": "#3a2012", "D": "#244d1d", "G": "#3e8732", "L": "#72c44e",
    "H": "#aef27c", "W": "#fff9ed", "S": "#d9ccb8", "B": "#593520", "P": "#f2a699",
    "Y": "#f7c831", "U": "#fff29c", "O": "#eb6f1c", "Q": "#b84710", "R": "#db2e23",
    "M": "#9e1c15", "T": "#ff8f7a", "E": "#4263eb", "F": "#859eff", "C": "#f25578",
    "V": "#9e6df0", "A": "#f5cf53", "N": "#c28f21"
  };

  const SPRITES = {
    sprout: [
      "........", "..KK.KK.", ".KLK.KLK", ".KGGKGGK", "..KKGKK.", "...KGK..", "...KDK.."
    ],
    leafy: [
      "...KK...", ".KKHLKK.", "KHLGGLHK", "KGGDDGGK", ".KGGGGK.", "..KDDK..", "...KK..."
    ],
    carrot: [
      "..K.KK.K..", ".KLKLLKLK.", "..KGGGGK..", "...KDDK...", "..KOTOK...", "..KOQOK...", "...KOK....", "....K....."
    ],
    sunflower: [
      "..KKKKKK..", ".KYYUUYYK.", "KYUUBBUUYK", "KYUBBBBUYK", "KYUUBBUUYK", ".KYYUUYYK.", "..KKGKK...", ".KLKGLK...", "..KKDKK..."
    ],
    cabbage: [
      "..KKKKKK..", ".KLLHHLLK.", "KLGHLLHGLK", "KGLGLLGLGK", "KGDGGGGDGK", ".KGDDDDGK.", "..KKKKKK.."
    ],
    corn: [
      "...KKKK...", "..KUUYYK..", ".KLYUYYLK.", ".KGYUYYGK.", "KLGYYYYGLK", "KGGKYYKGGK", ".KK.KK.KK."
    ],
    strawberry: [
      "..KK..KK..", ".KLGKKGLK.", "KGGKRRKGGK", "KDKRTYRKDK", ".KKRMRRKK.", "...KMRK...", "....KK...."
    ],
    pumpkin: [
      "....KK....", "...KGGK...", ".KKKDDKKK.", "KOOQOOQOOK", "KOTQOTQOTK", "KOOQOOQOOK", ".KQOQQOQK.", "..KKKKKK.."
    ],
    tomato: [
      "...KKKK...", "..KLGGLK..", ".KGRRTRGK.", "KGRRMRRRGK", "KDKRMMRKDK", ".KK.KK.KK."
    ],
    wheat: [
      "..KK..KK..", ".KAAKKAAK.", ".KNAKKNAK.", "KAAKAAKAAK", "KNAKNAKNAK", ".KNAKNAKK.", "..KK..KK.."
    ],
    blueberry: [
      "..KKKKKK..", ".KGLGGLGK.", "KGEFGGEFGK", "KGEKGGEKGK", "KDDGEFGDDK", ".KKGDDGKK.", "...KKKK..."
    ],
    cow: [
      ".......KKKKKKKKK..", "..KKKKKWWBBBWWWWK.", ".KWWWWKWWBBBWWWWWK", "KWWKWWKWWWWWWBWWWK",
      "KPPWWWKWWWWWWBBWWK", "KPPPPWKWSSWWWBBSSK", ".KKKKKKWSSSSSSSSSK", "......KSSKKKKKKSSK",
      "......KSK......KSK", "......KKK......KKK"
    ],
    sheep: [
      ".....KKKKKKKK..", "....KWWWWWWWWK.", "..KKKWWWWWWWWWK", ".KBBKWWWWWWWWWK",
      "KBWBKWWWWWWWWWK", "KBBBKWWSSSSSSSK", ".KKKKWSSSSSSSSK", ".....KKKSSSSKKK",
      ".....KBK....KBK", ".....KKK....KKK"
    ],
    hen: [
      "....KK...", "...KRRK..", "..KWWWK..", "KKWWWWOK.", "KWWWWWWK.", "KWWSSSSK.", ".KKKKKK..", "..K..K..."
    ],
    chick: [
      "..KKK..", ".KUUYK.", "KYYKYOK", "KYYYYK.", ".KKKK..", "..K.K.."
    ],
    duck: [
      ".......KKK..", "......KGGGK.", ".....KGGKGOO", ".KKKKKWWGGK.", "KWWWWWWWWK..", "KWWSSSSSSK..", ".KKKKKKKK..."
    ],
    flowerA: [
      "..KK....", ".KCCK.KK", "KCUCKKYY", ".KCCKYYK", "KGLGKGLK", ".KDDKDK."
    ],
    flowerB: [
      "...KK...", "KKKVVK..", "KWKVVWK.", ".KKWWKK.", "KGLGGLGK", ".KDDDDK."
    ]
  };

  const spriteCache = {};
  function getSprite(name, tintOverrides = null) {
    const key = tintOverrides ? `${name}_${JSON.stringify(tintOverrides)}` : name;
    if (spriteCache[key]) return spriteCache[key];
    const rows = SPRITES[name];
    const sh = rows.length;
    const sw = rows[0].length;
    const c = document.createElement("canvas");
    c.width = sw;
    c.height = sh;
    const g = c.getContext("2d");
    for (let y = 0; y < sh; y++) {
      for (let x = 0; x < sw; x++) {
        const ch = rows[y][x];
        const col = (tintOverrides && tintOverrides[ch]) || PAL[ch];
        if (col) {
          g.fillStyle = col;
          g.fillRect(x, y, 1, 1);
        }
      }
    }
    spriteCache[key] = c;
    return c;
  }

  // =================================================================
  // 3. STATIC ZONE BLUEPRINTS (Coordinates calibrated to farm_base_map)
  // =================================================================
  const ZONE_BLUEPRINTS = [
    {
      id: "vector", kind: "crop", cropType: "carrot", icon: "🥕",
      category: "農田 #1 · C++ 核心容器",
      name: "std::vector 與陣列雙指標（紅蘿蔔田）", short: "std::vector",
      maxQty: 12, qtyUnit: "株", maxQuality: 5,
      topics: ["push_back / reserve", "size_t 轉 int", "原地雙指標", "迭代器失效"],
      plot: { x: 91, y: 227, w: 48, h: 21 },
      treePos: { x: 96, y: 152 }
    },
    {
      id: "sliding-window", kind: "crop", cropType: "sunflower", icon: "🌻",
      category: "農田 #2 · 核心演算法",
      name: "Sliding Window 滑動視窗（向日葵田）", short: "Sliding Window",
      maxQty: 12, qtyUnit: "株", maxQuality: 5,
      topics: ["int freq[26]", "right - left + 1", "伸縮不變量"],
      plot: { x: 157, y: 227, w: 47, h: 21 },
      treePos: { x: 256, y: 152 }
    },
    {
      id: "hashmap", kind: "crop", cropType: "cabbage", icon: "🥬",
      category: "農田 #3 · 雜湊與查找",
      name: "unordered_map / set 雜湊（高麗菜田）", short: "unordered_map",
      maxQty: 12, qtyUnit: "株", maxQuality: 5,
      topics: ["find() vs []", "自訂 Hash", "均攤 O(1)"],
      plot: { x: 222, y: 227, w: 47, h: 21 },
      treePos: { x: 420, y: 152 }
    },
    {
      id: "binary-search", kind: "crop", cropType: "corn", icon: "🌽",
      category: "農田 #4 · 單調性搜尋",
      name: "Binary Search 二分搜尋（黃金玉米田）", short: "Binary Search",
      maxQty: 12, qtyUnit: "株", maxQuality: 5,
      topics: ["防溢位 mid", "Rotated Array", "答案二分"],
      plot: { x: 91, y: 263, w: 48, h: 21 },
      treePos: { x: 582, y: 152 }
    },
    {
      id: "linked-list", kind: "crop", cropType: "strawberry", icon: "🍓",
      category: "農田 #5 · 指標與快取",
      name: "Linked List & LRU Cache（草莓田）", short: "Linked List/LRU",
      maxQty: 12, qtyUnit: "株", maxQuality: 5,
      topics: ["Dummy Node", "std::list::splice", "指標斷鏈順序"],
      plot: { x: 157, y: 263, w: 47, h: 21 },
      treePos: { x: 96, y: 256 }
    },
    {
      id: "tree-dfs", kind: "crop", cropType: "pumpkin", icon: "🎃",
      category: "農田 #6 · 樹與遞迴",
      name: "Tree DFS & 遞迴思維（南瓜田）", short: "Tree DFS",
      maxQty: 12, qtyUnit: "株", maxQuality: 5,
      topics: ["BST LLONG 邊界", "LCA 後序回傳", "Base Case"],
      plot: { x: 222, y: 263, w: 47, h: 21 },
      treePos: { x: 256, y: 256 }
    },
    {
      id: "graph-bfs", kind: "crop", cropType: "tomato", icon: "🍅",
      category: "農田 #7 · 圖論與拓撲",
      name: "Graph BFS & 拓撲排序（番茄田）", short: "Graph BFS",
      maxQty: 12, qtyUnit: "株", maxQuality: 5,
      topics: ["多源 BFS", "Kahn 拓撲", "層級 sz = q.size()"],
      plot: { x: 91, y: 298, w: 48, h: 21 },
      treePos: { x: 420, y: 256 }
    },
    {
      id: "dp", kind: "crop", cropType: "wheat", icon: "🌾",
      category: "農田 #8 · 動態規劃",
      name: "Dynamic Programming（黃金麥田）", short: "Dynamic Prog.",
      maxQty: 12, qtyUnit: "株", maxQuality: 5,
      topics: ["狀態定義", "轉移方程", "1D 空間壓縮"],
      plot: { x: 157, y: 298, w: 47, h: 21 },
      treePos: { x: 582, y: 256 }
    },
    {
      id: "cpp-sys", kind: "crop", cropType: "blueberry", icon: "🫐",
      category: "農田 #9 · 系統與併發",
      name: "RAII、記憶體模型與併發（藍莓秘田）", short: "RAII / 併發",
      maxQty: 12, qtyUnit: "株", maxQuality: 5,
      topics: ["unique_ptr", "Move Semantics", "Mutex / CV"],
      plot: { x: 222, y: 298, w: 47, h: 21 },
      treePos: { x: 150, y: 356 }
    },
    {
      id: "cpp-syntax", kind: "orchard", fruit: "apple", icon: "🍎",
      category: "左側果樹林 · C++ 基礎內功",
      name: "C++20 語法與引用（蘋果果樹林）", short: "C++20 語法",
      maxQty: 18, qtyUnit: "顆蘋果", maxQuality: 5,
      topics: ["const & 引用", "Lambda", "結構化綁定"],
      hitBox: { x: 2, y: 154, w: 58, h: 156 },
      fruitSpots: [
        [30,168],[44,170],[36,178],[26,182],[46,184],[38,190],
        [8,220],[20,224],[12,232],[22,238],[10,244],[18,248],
        [30,264],[44,266],[36,274],[28,280],[46,282],[38,288]
      ],
      starPos: [44, 156],
      treePos: { x: 138, y: 50 }
    },
    {
      id: "stl-defense", kind: "orchard", fruit: "orange", icon: "🍊",
      category: "中右果樹 · STL 與邊界防禦",
      name: "STL 模板與無 Bug 防禦（柑橘樹）", short: "STL & 防禦",
      maxQty: 10, qtyUnit: "顆柑橘", maxQuality: 5,
      topics: ["priority_queue", "!empty() 檢查", "防溢位"],
      hitBox: { x: 352, y: 158, w: 46, h: 56 },
      fruitSpots: [
        [366,172],[380,174],[372,182],[362,186],[384,188],
        [374,194],[366,198],[382,200],[374,166],[360,178]
      ],
      starPos: [384, 160],
      treePos: { x: 340, y: 50 }
    },
    {
      id: "bigo", kind: "orchard", fruit: "cherry", icon: "🍒",
      category: "中左果樹 · 複雜度分析",
      name: "Time / Space Big-O 分析（櫻桃樹）", short: "Big-O 分析",
      maxQty: 10, qtyUnit: "串櫻桃", maxQuality: 5,
      topics: ["均攤分析", "空間換時間", "Call Stack"],
      hitBox: { x: 302, y: 198, w: 46, h: 58 },
      fruitSpots: [
        [316,212],[330,214],[322,222],[312,226],[334,228],
        [324,234],[316,238],[332,240],[324,206],[310,218]
      ],
      starPos: [336, 200],
      treePos: { x: 545, y: 50 }
    },
    {
      id: "pasture", kind: "animal", icon: "🐄",
      category: "牧場圍欄 · 乾跑與除錯",
      name: "Dry Run 自省與怪獸牧場（牛・羊・雞）", short: "乾跑與除錯",
      maxQty: 12, qtyUnit: "隻動物", maxQuality: 5,
      topics: ["手跑邊界測資", "Off-by-one 防護", "25m 達標節奏"],
      hitBox: { x: 422, y: 104, w: 162, h: 66 },
      starPos: [502, 108],
      treePos: { x: 340, y: 356 }
    },
    {
      id: "flowers", kind: "flower", icon: "🌸",
      category: "河畔草地 · 英文口述",
      name: "英文 // 思考註解與口述（花叢與彩蝶）", short: "英文口述",
      maxQty: 28, qtyUnit: "叢花草", maxQuality: 5,
      topics: ["Clarify 提問", "口述 Invariant", "Trade-off 說理"],
      hitBox: { x: 412, y: 174, w: 196, h: 162 },
      starPos: [478, 184],
      treePos: { x: 530, y: 356 }
    }
  ];

  const TREE_EDGES = [
    ["cpp-syntax", "vector"], ["cpp-syntax", "sliding-window"],
    ["stl-defense", "vector"], ["stl-defense", "hashmap"], ["stl-defense", "linked-list"],
    ["bigo", "sliding-window"], ["bigo", "binary-search"],
    ["vector", "linked-list"], ["sliding-window", "tree-dfs"],
    ["hashmap", "graph-bfs"], ["binary-search", "dp"],
    ["linked-list", "cpp-sys"], ["tree-dfs", "pasture"],
    ["graph-bfs", "pasture"], ["dp", "flowers"], ["tree-dfs", "flowers"]
  ];

  // Rich Demo Preset (only used when user toggles "範例預覽模式", never pollutes real data!)
  const DEMO_ZONE_OVERRIDES = {
    "vector":         { qty: 6,  quality: 2, seedPts: 2, maturePts: 1, grade: "A",  comments: [{ d: "範例", t: "懂得預先 reserve() 避免搬移記憶體！已發放點數可自由增加紅蘿蔔或升成熟度。" }] },
    "sliding-window": { qty: 9,  quality: 4, seedPts: 1, maturePts: 1, grade: "S",  comments: [{ d: "範例", t: "LC 424 用 int freq[26] 取代 map 展現絕佳 C++ 效能直覺！" }] },
    "hashmap":        { qty: 8,  quality: 3, seedPts: 0, maturePts: 1, grade: "A-", comments: [{ d: "範例", t: "查詢時正確使用 find() 避免誤插預設值。" }] },
    "binary-search":  { qty: 7,  quality: 3, seedPts: 0, maturePts: 0, grade: "A",  comments: [{ d: "範例", t: "Dry Run 自己發現 <= 漏等號並即時修正。" }] },
    "linked-list":    { qty: 6,  quality: 3, seedPts: 0, maturePts: 0, grade: "B+", comments: [{ d: "範例", t: "Dummy head 用得自然，LRU 滿容量驅逐可再熟練。" }] },
    "tree-dfs":       { qty: 7,  quality: 3, seedPts: 1, maturePts: 0, grade: "A-", comments: [{ d: "範例", t: "主動用 long long 處理 INT_MIN/INT_MAX 邊界。" }] },
    "graph-bfs":      { qty: 5,  quality: 2, seedPts: 0, maturePts: 0, grade: "B",  comments: [{ d: "範例", t: "建圖正確，建議固定背熟 BFS 層級迴圈模板。" }] },
    "dp":             { qty: 4,  quality: 1, seedPts: 1, maturePts: 1, grade: "B-", comments: [{ d: "範例", t: "先用英文註解定義 dp[i] 意義再推方程，已累積點數可先成長！" }] },
    "cpp-sys":        { qty: 2,  quality: 1, seedPts: 0, maturePts: 0, grade: "B",  comments: [{ d: "範例", t: "剛開墾的資深 C++ 系統領域！" }] },
    "cpp-syntax":     { qty: 10, quality: 4, seedPts: 1, maturePts: 0, grade: "S",  comments: [{ d: "範例", t: "語法俐落，可用練習點在左側大樹多結紅蘋果！" }] },
    "stl-defense":    { qty: 6,  quality: 3, seedPts: 0, maturePts: 1, grade: "A",  comments: [{ d: "範例", t: "空集合防護做到位，獲得 1 點精進點！" }] },
    "bigo":           { qty: 6,  quality: 3, seedPts: 0, maturePts: 0, grade: "A",  comments: [{ d: "範例", t: "寫扣前就能先說清複雜度。" }] },
    "pasture":        { qty: 8,  quality: 3, seedPts: 1, maturePts: 1, grade: "A",  comments: [{ d: "範例", t: "乾跑階段自己抓出 2 個邊界蟲，可增加動物或升級冠軍金鈴！" }] },
    "flowers":        { qty: 16, quality: 3, seedPts: 1, maturePts: 0, grade: "A",  comments: [{ d: "範例", t: "英文註解越寫越自然，河畔草地開始有彩蝶飛舞！" }] }
  };

  // =================================================================
  // 4. STATE LOADING & REAL TELEMETRY AGGREGATION
  // =================================================================
  let demoMode = false;
  let activeMetric = "keystrokes";
  let selectedId = "vector";
  let popoverOpen = false;
  let hoveredId = null;
  let fxTargetId = null;
  let fxFrames = 0;

  let realZones = [];
  let demoZones = [];
  let daemonActivity = null;
  let daemonFarm = null;

  function activeZones() {
    return demoMode ? demoZones : realZones;
  }

  function loadLocalFarmState() {
    try {
      const raw = localStorage.getItem(FARM_STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function saveLocalFarmState() {
    if (demoMode) return;
    const heroUpdatedAt = (window.HERO_STATE && window.HERO_STATE.updatedAt) || "";
    const payload = {
      heroUpdatedAt,
      savedAt: new Date().toISOString(),
      zones: {}
    };
    for (const z of realZones) {
      payload.zones[z.id] = {
        qty: z.qty,
        quality: z.quality,
        seedPts: z.seedPts,
        maturePts: z.maturePts
      };
    }
    try {
      localStorage.setItem(FARM_STORAGE_KEY, JSON.stringify(payload));
    } catch (_) {
      // Ignore storage errors
    }
    // Optional mirror to local sync_daemon.py if running
    fetch(`${SYNC_BASE_URL}/farm-state`, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=UTF-8" },
      body: JSON.stringify(payload),
      keepalive: true
    }).catch(() => {});
  }

  function buildRealZones() {
    const heroState = window.HERO_STATE || {};
    const heroUpdatedAt = heroState.updatedAt || "";
    const heroFarmZones = (heroState.farm && heroState.farm.zones) || {};
    const saved = daemonFarm && daemonFarm.zones ? daemonFarm : loadLocalFarmState();
    const sameHeroStamp = saved && saved.heroUpdatedAt === heroUpdatedAt;

    return ZONE_BLUEPRINTS.map((bp) => {
      const hz = heroFarmZones[bp.id] || {};
      const sz = (saved && saved.zones && saved.zones[bp.id]) || null;

      let qty = Number(hz.qty || 0);
      let quality = Number(hz.quality || 0);
      let seedPts = Number(hz.seedPts || 0);
      let maturePts = Number(hz.maturePts || 0);

      if (sz) {
        if (sameHeroStamp) {
          qty = Math.min(bp.maxQty, Math.max(qty, Number(sz.qty || 0)));
          quality = Math.min(bp.maxQuality, Math.max(quality, Number(sz.quality || 0)));
          seedPts = Math.max(0, Number(sz.seedPts || 0));
          maturePts = Math.max(0, Number(sz.maturePts || 0));
        } else {
          // AI updated hero_data.js! Preserve user-grown qty/quality and surface newly granted points.
          qty = Math.min(bp.maxQty, Math.max(qty, Number(sz.qty || 0)));
          quality = Math.min(bp.maxQuality, Math.max(quality, Number(sz.quality || 0)));
        }
      }

      return {
        ...bp,
        qty,
        quality,
        seedPts,
        maturePts,
        grade: hz.grade || "—",
        comments: Array.isArray(hz.comments) ? hz.comments.slice() : []
      };
    });
  }

  function buildDemoZones() {
    return ZONE_BLUEPRINTS.map((bp) => {
      const ov = DEMO_ZONE_OVERRIDES[bp.id] || {};
      return {
        ...bp,
        qty: ov.qty ?? 0,
        quality: ov.quality ?? 0,
        seedPts: ov.seedPts ?? 0,
        maturePts: ov.maturePts ?? 0,
        grade: ov.grade || "—",
        comments: (ov.comments || []).map((c) => ({ ...c }))
      };
    });
  }

  function formatHourKey(dateObj) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, "0");
    const d = String(dateObj.getDate()).padStart(2, "0");
    const hr = String(dateObj.getHours()).padStart(2, "0");
    return `${y}-${m}-${d}T${hr}`;
  }

  function collectMergedActivity() {
    if (demoMode) {
      const demoHours = [0,0,0,0,180,520,310,0,0,260,640,190,0,0,0,490,760,920,110,0,0,0,0,0];
      const now = new Date();
      const series = [];
      for (let i = 23; i >= 0; i--) {
        const dt = new Date(now.getTime() - i * 3600 * 1000);
        const h = String(dt.getHours()).padStart(2, "0");
        const idx = (23 - i) % 24;
        const k = demoHours[idx];
        series.push({
          h,
          keystrokes: k,
          focusMin: k ? Math.max(4, Math.round(k / 22)) : 0,
          englishLines: k ? Math.max(1, Math.round(k / 58)) : 0,
          hesitations: k ? Math.max(1, Math.round(k / 240)) : 0
        });
      }
      return {
        series,
        totalKeystrokes: 18420,
        phaseSplitsSec: { clarify: 110, approach: 180, coding: 590, dryrun: 120 },
        streakDays: 6,
        heroBonusXp: 1520
      };
    }

    // Merge 1: window.HERO_ACTIVITY / daemonActivity
    const actSrc = daemonActivity || window.HERO_ACTIVITY || { hourly: {}, daily: {}, totalKeystrokes: 0 };
    const hourlyMap = {};
    let totalKeystrokes = 0;
    const phaseSplits = { clarify: 0, approach: 0, coding: 0, dryrun: 0 };
    const activeDates = new Set();

    // From daemon/activity_data.js
    for (const [hk, val] of Object.entries(actSrc.hourly || {})) {
      hourlyMap[hk] = {
        focusSec: Number(val.focusSec || 0),
        keystrokes: Number(val.keystrokes || 0),
        englishLines: Number(val.englishLines || 0),
        hesitations: Number(val.hesitations || 0)
      };
    }
    for (const [dk, dval] of Object.entries(actSrc.daily || {})) {
      if ((dval.keystrokes || 0) > 0 || (dval.focusSec || 0) > 0) activeDates.add(dk);
      totalKeystrokes += Number(dval.keystrokes || 0);
      const sp = dval.phaseSplitsSec || {};
      for (const p of ["clarify", "approach", "coding", "dryrun"]) {
        phaseSplits[p] += Number(sp[p] || 0);
      }
    }

    // Merge 2: Browser localStorage ledger from index.html (works offline / on GitHub Pages!)
    try {
      const rawLedger = localStorage.getItem(LOCAL_ACTIVITY_KEY);
      if (rawLedger) {
        const ledger = JSON.parse(rawLedger);
        const sessions = (ledger && ledger.sessions) || {};
        let localKeysSum = 0;
        const localHourly = {};
        const localPhases = { clarify: 0, approach: 0, coding: 0, dryrun: 0 };
        for (const rec of Object.values(sessions)) {
          if (rec.date && ((rec.keystrokes || 0) > 0 || (rec.totalDurationSec || 0) > 0)) {
            activeDates.add(rec.date);
          }
          localKeysSum += Number(rec.keystrokes || 0);
          const sp = rec.phaseSplitsSec || {};
          for (const p of ["clarify", "approach", "coding", "dryrun"]) {
            localPhases[p] += Number(sp[p] || 0);
          }
          for (const [hk, b] of Object.entries(rec.hourlyBuckets || {})) {
            if (!localHourly[hk]) {
              localHourly[hk] = { focusSec: 0, keystrokes: 0, englishLines: 0, hesitations: 0 };
            }
            localHourly[hk].focusSec += Number(b.focusMs || 0) / 1000;
            localHourly[hk].keystrokes += Number(b.keystrokes || 0);
            localHourly[hk].englishLines += Number(b.englishLines || 0);
            localHourly[hk].hesitations += Number(b.hesitations || 0);
          }
        }
        // Take max per bucket & totals to avoid double counting when both daemon & localStorage exist
        totalKeystrokes = Math.max(totalKeystrokes, localKeysSum);
        for (const p of ["clarify", "approach", "coding", "dryrun"]) {
          phaseSplits[p] = Math.max(phaseSplits[p], localPhases[p]);
        }
        for (const [hk, lv] of Object.entries(localHourly)) {
          const cur = hourlyMap[hk] || { focusSec: 0, keystrokes: 0, englishLines: 0, hesitations: 0 };
          hourlyMap[hk] = {
            focusSec: Math.max(cur.focusSec, lv.focusSec),
            keystrokes: Math.max(cur.keystrokes, lv.keystrokes),
            englishLines: Math.max(cur.englishLines, lv.englishLines),
            hesitations: Math.max(cur.hesitations, lv.hesitations)
          };
        }
      } else {
        // Fallback: read active draft directly if ledger hasn't been written yet
        const rawDraft = localStorage.getItem(DRAFT_KEY);
        if (rawDraft) {
          const d = JSON.parse(rawDraft);
          if (d && d.stats && d.stats.keystrokes > 0) {
            totalKeystrokes = Math.max(totalKeystrokes, Number(d.stats.keystrokes || 0));
            for (const [hk, b] of Object.entries(d.hourlyBuckets || {})) {
              const cur = hourlyMap[hk] || { focusSec: 0, keystrokes: 0, englishLines: 0, hesitations: 0 };
              hourlyMap[hk] = {
                focusSec: Math.max(cur.focusSec, Number(b.focusMs || 0) / 1000),
                keystrokes: Math.max(cur.keystrokes, Number(b.keystrokes || 0)),
                englishLines: Math.max(cur.englishLines, Number(b.englishLines || 0)),
                hesitations: Math.max(cur.hesitations, Number(b.hesitations || 0))
              };
            }
            for (const p of ["clarify", "approach", "coding", "dryrun"]) {
              phaseSplits[p] = Math.max(phaseSplits[p], Number((d.phaseMs && d.phaseMs[p]) || 0) / 1000);
            }
          }
        }
      }
    } catch (_) {
      // Ignore storage errors
    }

    // Build rolling 24 hours ending at current local hour
    const now = new Date();
    const series = [];
    for (let i = 23; i >= 0; i--) {
      const dt = new Date(now.getTime() - i * 3600 * 1000);
      const key = formatHourKey(dt);
      const slot = hourlyMap[key] || { focusSec: 0, keystrokes: 0, englishLines: 0, hesitations: 0 };
      series.push({
        h: String(dt.getHours()).padStart(2, "0"),
        keystrokes: Math.round(slot.keystrokes),
        focusMin: Number((slot.focusSec / 60).toFixed(1)),
        englishLines: Math.round(slot.englishLines),
        hesitations: Math.round(slot.hesitations)
      });
    }

    const heroCfg = (window.HERO_STATE && window.HERO_STATE.hero) || {};
    return {
      series,
      totalKeystrokes,
      phaseSplitsSec: phaseSplits,
      streakDays: Math.max(Number(heroCfg.streakDays || 0), activeDates.size > 0 ? 1 : 0),
      heroBonusXp: Number(heroCfg.totalXp || 0)
    };
  }

  // =================================================================
  // 5. BITMAP SPRITE OVERLAY RENDERER
  // =================================================================
  const canvas = document.getElementById("farm-overlay");
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;

  function rpx(x, y, w, h, c) {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  function drawReadyStar(cx, cy, t) {
    const b = Math.round(Math.sin(t * 0.12) * 2.5);
    rpx(cx - 2, cy + b, 7, 3, "#3b1f0d");
    rpx(cx, cy - 2 + b, 3, 7, "#3b1f0d");
    rpx(cx - 1, cy + b, 5, 3, "#ffd43b");
    rpx(cx, cy - 1 + b, 3, 5, "#ffd43b");
    rpx(cx, cy + b, 2, 2, "#fffde3");
  }

  function drawSoilCrops(zone, t) {
    const { x, y, w, h } = zone.plot;
    const isSel = popoverOpen && zone.id === selectedId;
    const isHov = zone.id === hoveredId;

    if (isSel || isHov) {
      ctx.strokeStyle = isSel ? "#ffe052" : "rgba(255, 240, 160, 0.85)";
      ctx.lineWidth = 2;
      ctx.strokeRect(x - 1, y - 1, w + 2, h + 2);
    }

    const q = zone.quality;
    const qty = Math.min(12, zone.qty);
    if (qty > 0) {
      const spriteName = q <= 1 ? "sprout" : q === 2 ? "leafy" : zone.cropType;
      const tint = q >= 5 ? { "O": "#ffa829", "Y": "#ffeb59", "R": "#ff4236", "L": "#9ef272" } : null;
      const sp = getSprite(spriteName, tint);

      for (let i = 0; i < qty; i++) {
        const r = Math.floor(i / 4);
        const c = i % 4;
        const sway = (q >= 3 && Math.sin(t * 0.045 + c * 1.4 + r) > 0.58) ? 1 : 0;
        const drawX = Math.round(x + 3 + c * 11 + sway);
        const baseY = Math.round(y + 7 + r * 6);
        const drawY = baseY - sp.height;

        rpx(drawX + 1, baseY - 2, sp.width - 2, 2, "rgba(38, 18, 8, 0.42)");
        ctx.drawImage(sp, drawX, drawY);

        if (q >= 5 && ((t + i * 11) % 34) < 8) {
          rpx(drawX + Math.floor(sp.width / 2), drawY - 2, 2, 2, "#fff8a6");
        }
      }
    }

    if (zone.seedPts > 0 || zone.maturePts > 0) drawReadyStar(x + w - 5, y - 4, t);

    if (fxFrames > 0 && fxTargetId === zone.id) {
      for (let s = 0; s < 8; s++) {
        const sx = x + 3 + ((t * 6 + s * 11) % (w - 6));
        const sy = y - 2 + ((t * 3 + s * 7) % (h + 2));
        rpx(sx, sy, 2, 2, "#fff6a1");
      }
    }
  }

  function drawOrchardFruits(zone, t) {
    const isSel = popoverOpen && zone.id === selectedId;
    const isHov = zone.id === hoveredId;
    if (isSel || isHov) {
      const b = zone.hitBox;
      ctx.strokeStyle = isSel ? "#ffe052" : "rgba(255, 240, 160, 0.85)";
      ctx.lineWidth = 2;
      ctx.strokeRect(b.x, b.y, b.w, b.h);
    }

    const q = zone.quality;
    const isGolden = q >= 5;
    const spots = zone.fruitSpots || [];
    const count = Math.min(spots.length, zone.qty);
    const pal = zone.fruit === "apple"
      ? ["#c92920", "#8a1610", "#ff9e8a"]
      : zone.fruit === "orange"
      ? ["#f08016", "#b85509", "#ffd682"]
      : ["#d12154", "#8a1033", "#ffa0bc"];

    for (let i = 0; i < count; i++) {
      const [fx, fy] = spots[i];
      if (q <= 1) {
        rpx(fx, fy, 3, 3, "#2a5722");
        rpx(fx + 1, fy + 1, 2, 2, "#9be066");
      } else if (q === 2) {
        rpx(fx, fy, 4, 4, "#593016");
        rpx(fx + 1, fy + 1, 3, 3, zone.fruit === "cherry" ? "#ffc2d4" : "#fff5d6");
      } else {
        const gld = isGolden && i % 3 === 0;
        const main = gld ? "#f7c831" : pal[0];
        const shd = gld ? "#c28410" : pal[1];
        const hi = gld ? "#fff9c2" : pal[2];
        rpx(fx + 2, fy - 1, 2, 1, "#4ca638");
        rpx(fx + 1, fy, 4, 1, "#3b1b0e");
        rpx(fx, fy + 1, 6, 3, "#3b1b0e");
        rpx(fx + 1, fy + 4, 4, 1, "#3b1b0e");
        rpx(fx + 1, fy + 1, 4, 3, main);
        rpx(fx + 3, fy + 3, 2, 1, shd);
        rpx(fx + 1, fy + 1, 2, 1, hi);
        if (isGolden && ((t + i * 9) % 38) < 8) rpx(fx + 2, fy - 3, 2, 2, "#fff8ad");
      }
    }
    if (zone.seedPts > 0 || zone.maturePts > 0) drawReadyStar(zone.starPos[0], zone.starPos[1], t);
  }

  function drawPastureAnimals(zone, t) {
    const isSel = popoverOpen && zone.id === selectedId;
    const isHov = zone.id === hoveredId;
    if (isSel || isHov) {
      const b = zone.hitBox;
      ctx.strokeStyle = isSel ? "#ffe052" : "rgba(255, 240, 160, 0.85)";
      ctx.lineWidth = 2;
      ctx.strokeRect(b.x, b.y, b.w, b.h);
    }

    const qty = zone.qty;
    const qual = zone.quality;
    if (qty > 0) {
      const isChamp = qual >= 4;
      const isBaby = qual <= 1;

      const cowSlots = [[446, 127], [516, 134], [482, 144], [552, 122]];
      const sheepSlots = [[538, 113], [434, 115], [554, 142], [496, 117]];
      const chickSlots = [[476, 128], [504, 139], [462, 145], [534, 147]];

      const cows = Math.min(cowSlots.length, Math.floor(qty / 3));
      const sheep = Math.min(sheepSlots.length, Math.floor((qty + 1) / 3));
      const chicks = Math.min(chickSlots.length, Math.max(0, qty - cows - sheep));

      const cowSp = getSprite("cow");
      const sheepSp = getSprite("sheep", qual >= 5 ? { "W": "#fff3bd", "S": "#e6ce7e" } : null);
      const henSp = getSprite("hen", qual >= 5 ? { "W": "#ffe78f", "S": "#d9b54a" } : null);
      const chickSp = getSprite("chick");

      for (let i = 0; i < cows; i++) {
        const [cx, cy] = cowSlots[i];
        const bob = Math.sin(t * 0.05 + i * 2) > 0.58 ? 1 : 0;
        const dw = isBaby ? 14 : cowSp.width;
        const dh = isBaby ? 8 : cowSp.height;
        rpx(cx + 2, cy + dh - 1, dw - 4, 2, "rgba(38,66,22,0.34)");
        ctx.drawImage(cowSp, cx, cy + bob, dw, dh);
        if (isChamp) rpx(cx + 5, cy + dh - 3 + bob, 3, 2, "#f7c831");
      }

      for (let i = 0; i < sheep; i++) {
        const [sx, sy] = sheepSlots[i];
        const d = Math.round(Math.sin(t * 0.03 + i * 3) * 2);
        rpx(sx + 2 + d, sy + sheepSp.height - 1, sheepSp.width - 4, 2, "rgba(38,66,22,0.32)");
        ctx.drawImage(sheepSp, sx + d, sy);
        if (isChamp) rpx(sx + 7 + d, sy - 2, 3, 2, "#f7c831");
      }

      for (let i = 0; i < chicks; i++) {
        const [hx, hy] = chickSlots[i];
        const hop = Math.round(Math.sin(t * 0.07 + i * 1.9) * 1.5);
        const sp = (isBaby || i % 2 === 1) ? chickSp : henSp;
        rpx(hx + 1 + hop, hy + sp.height - 1, sp.width - 2, 2, "rgba(38,66,22,0.28)");
        ctx.drawImage(sp, hx + hop, hy);
      }
    }

    if (zone.seedPts > 0 || zone.maturePts > 0) drawReadyStar(zone.starPos[0], zone.starPos[1], t);
  }

  function drawFlowersAndAmbient(flowerZ, t) {
    const isSel = popoverOpen && flowerZ.id === selectedId;
    const isHov = flowerZ.id === hoveredId;
    if (isSel || isHov) {
      const b = flowerZ.hitBox;
      ctx.strokeStyle = isSel ? "#ffe052" : "rgba(255, 240, 160, 0.85)";
      ctx.lineWidth = 2;
      ctx.strokeRect(b.x, b.y, b.w, b.h);
    }

    // Chimney smoke
    for (let i = 0; i < 4; i++) {
      const p = ((t * 0.016 + i * 0.25) % 1);
      const sx = 205 + Math.sin(p * 5) * 4 + p * 16;
      const sy = 32 - p * 28;
      const r = 4 + Math.round(p * 4);
      ctx.fillStyle = `rgba(255,250,240,${(1 - p) * 0.45})`;
      ctx.fillRect(Math.round(sx), Math.round(sy), r + 2, r);
    }

    // Orbiting bees near beehives
    for (let b = 0; b < 4; b++) {
      const bx = 66 + b * 9 + Math.cos(t * 0.1 + b * 2) * 5;
      const by = 122 + Math.sin(t * 0.14 + b * 2) * 4;
      rpx(bx, by, 2, 2, "#ffd43b");
    }

    // River shimmer
    [[372,332],[392,318],[414,304],[432,294],[508,248],[536,236],[566,226],[596,216]].forEach(([wx, wy], i) => {
      const shift = Math.round(Math.sin(t * 0.05 + i * 1.4) * 4);
      rpx(wx + shift, wy, 7, 1, "rgba(220,245,255,0.78)");
    });

    // Lily Pads & Lotuses
    [[384,328],[422,300],[520,248],[576,224]].forEach(([lx, ly], i) => {
      rpx(lx + 1, ly, 7, 5, "#24541e");
      rpx(lx, ly + 1, 9, 3, "#24541e");
      rpx(lx + 1, ly + 1, 7, 3, "#4da63c");
      rpx(lx + 2, ly + 1, 3, 2, "#7bd45b");
      if (i % 2 === 0) {
        rpx(lx + 3, ly, 3, 2, "#ff99be");
        rpx(lx + 4, ly, 1, 1, "#fff5d6");
      }
    });

    // Swimming Mallard Ducks
    const duckSp = getSprite("duck");
    [[402, 304], [544, 228]].forEach(([dx0, dy], i) => {
      const dx = Math.round(dx0 + Math.sin(t * 0.025 + i * 2.2) * 7);
      rpx(dx - 5, dy + 6, 5, 1, "rgba(215,244,255,0.72)");
      ctx.drawImage(duckSp, dx, dy);
    });

    // Wildflower Clusters strictly inside riverbank meadow
    const spots = [
      [420,180],[440,186],[460,178],[480,188],[500,180],[520,186],[540,178],[562,184],[584,180],
      [432,198],[454,202],[478,198],[506,194],[532,192],[560,192],[594,188],
      [448,324],[470,312],[492,320],[516,304],[540,314],[562,296],[584,306],[548,282],
      [430,314],[524,284],[570,276],[592,288]
    ];
    const q = flowerZ.quality;
    const flA = getSprite("flowerA");
    const flB = getSprite("flowerB");
    const flDaisy = getSprite("flowerA", { "C": "#fff9ed", "Y": "#fff9ed" });
    const flSprout = getSprite("sprout");

    for (let i = 0; i < Math.min(spots.length, flowerZ.qty); i++) {
      const [fx, fy] = spots[i];
      const sp = q <= 1 ? flSprout : q === 2 ? flDaisy : (i % 2 === 0 ? flA : flB);
      ctx.drawImage(sp, fx, fy);
    }

    // Butterflies
    const bCount = q >= 3 ? Math.min(6, Math.floor(flowerZ.qty / 4)) : 0;
    for (let b = 0; b < bCount; b++) {
      const bx = 434 + (b % 3) * 56 + Math.sin(t * 0.035 + b * 2) * 14;
      const by = 192 + Math.floor(b / 3) * 102 + Math.cos(t * 0.07 + b) * 6;
      const flap = (t + b * 4) % 10 < 5 ? -2 : 0;
      rpx(bx, by, 3, 3, b % 2 === 0 ? "#ff7aa2" : "#70ccff");
      rpx(bx + 3, by + flap, 3, 3, "#ffe066");
    }

    if (flowerZ.seedPts > 0 || flowerZ.maturePts > 0) drawReadyStar(flowerZ.starPos[0], flowerZ.starPos[1], t);

    if (fxFrames > 0 && fxTargetId === flowerZ.id) {
      for (let s = 0; s < 10; s++) {
        const sx = 425 + ((t * 7 + s * 19) % 165);
        const sy = 182 + ((t * 5 + s * 17) % 140);
        rpx(sx, sy, 2, 2, "#fff6a1");
      }
    }

    // Sunlit pollen motes
    for (let m = 0; m < 10; m++) {
      const mx = (m * 73 + t * 0.32) % W;
      const my = (m * 47 + Math.sin(t * 0.02 + m) * 18 + H) % H;
      ctx.fillStyle = "rgba(255, 248, 196, 0.48)";
      ctx.fillRect(Math.round(mx), Math.round(my), 2, 2);
    }
  }

  let tick = 0;
  function renderOverlay() {
    tick++;
    if (fxFrames > 0) fxFrames--;
    const t = tick;
    const zones = activeZones();

    ctx.clearRect(0, 0, W, H);
    zones.filter((z) => z.kind === "crop").forEach((z) => drawSoilCrops(z, t));
    zones.filter((z) => z.kind === "orchard").forEach((z) => drawOrchardFruits(z, t));
    const pasture = zones.find((z) => z.id === "pasture");
    if (pasture) drawPastureAnimals(pasture, t);
    const flowers = zones.find((z) => z.id === "flowers");
    if (flowers) drawFlowersAndAmbient(flowers, t);

    requestAnimationFrame(renderOverlay);
  }

  // =================================================================
  // 6. ZERO-OVERLAP 4-DIRECTION BOUNDING-BOX POPOVER SOLVER
  // =================================================================
  const popover = document.getElementById("growth-popover");
  const connectorSvg = document.getElementById("popover-connector");
  const hoverTip = document.getElementById("farm-hover-tip");

  function hitZone(x, y) {
    for (const z of activeZones()) {
      const b = z.plot || z.hitBox;
      if (b && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return z;
    }
    return null;
  }

  function rectOverlapArea(ax1, ay1, ax2, ay2, bx1, by1, bx2, by2) {
    const ox = Math.max(0, Math.min(ax2, bx2) - Math.max(ax1, bx1));
    const oy = Math.max(0, Math.min(ay2, by2) - Math.max(ay1, by1));
    return ox * oy;
  }

  function positionPopoverZeroOverlap(z) {
    const stage = document.getElementById("farm-stage");
    const b = z.plot || z.hitBox;
    const stageW = stage.clientWidth;
    const stageH = stage.clientHeight;

    const boxL = (b.x / W) * stageW;
    const boxT = (b.y / H) * stageH;
    const boxR = ((b.x + b.w) / W) * stageW;
    const boxB = ((b.y + b.h) / H) * stageH;
    const boxCX = (boxL + boxR) / 2;
    const boxCY = (boxT + boxB) / 2;

    const popW = popover.offsetWidth || 300;
    const popH = popover.offsetHeight || 280;
    const pad = 10;
    const gap = 14;

    const clampX = (x) => Math.max(pad, Math.min(stageW - popW - pad, x));
    const clampY = (y) => Math.max(pad, Math.min(stageH - popH - pad, y));

    const candidates = [
      { side: "right", x: boxR + gap, y: clampY(boxCY - popH / 2) },
      { side: "left", x: boxL - popW - gap, y: clampY(boxCY - popH / 2) },
      { side: "above", x: clampX(boxCX - popW / 2), y: boxT - popH - gap },
      { side: "below", x: clampX(boxCX - popW / 2), y: boxB + gap }
    ];

    let best = null;
    for (const cand of candidates) {
      const outL = Math.max(0, pad - cand.x);
      const outR = Math.max(0, (cand.x + popW) - (stageW - pad));
      const outT = Math.max(0, pad - cand.y);
      const outB = Math.max(0, (cand.y + popH) - (stageH - pad));
      const outPenalty = outL + outR + outT + outB;

      const overlap = rectOverlapArea(
        cand.x - 4, cand.y - 4, cand.x + popW + 4, cand.y + popH + 4,
        boxL, boxT, boxR, boxB
      );
      const dist = Math.hypot((cand.x + popW / 2) - boxCX, (cand.y + popH / 2) - boxCY);
      const score = overlap * 1000 + outPenalty * 50 + dist * 0.01;
      if (!best || score < best.score) best = { ...cand, overlap, outPenalty, score };
    }

    let finalX = best.x;
    let finalY = best.y;
    let finalSide = best.side;
    if (best.overlap > 0 || best.outPenalty > 16) {
      finalX = clampX(boxCX - popW / 2);
      finalY = stageH + 10;
      finalSide = "below-stage";
    }

    popover.style.left = `${Math.round(finalX)}px`;
    popover.style.top = `${Math.round(finalY)}px`;

    if (finalSide === "below-stage") {
      connectorSvg.classList.add("hidden");
    } else {
      let px1, py1, zx2, zy2;
      if (finalSide === "right") {
        px1 = finalX; py1 = Math.max(finalY + 18, Math.min(finalY + popH - 18, boxCY));
        zx2 = boxR; zy2 = boxCY;
      } else if (finalSide === "left") {
        px1 = finalX + popW; py1 = Math.max(finalY + 18, Math.min(finalY + popH - 18, boxCY));
        zx2 = boxL; zy2 = boxCY;
      } else if (finalSide === "above") {
        px1 = Math.max(finalX + 24, Math.min(finalX + popW - 24, boxCX)); py1 = finalY + popH;
        zx2 = boxCX; zy2 = boxT;
      } else {
        px1 = Math.max(finalX + 24, Math.min(finalX + popW - 24, boxCX)); py1 = finalY;
        zx2 = boxCX; zy2 = boxB;
      }
      connectorSvg.innerHTML = `
        <line x1="${px1}" y1="${py1}" x2="${zx2}" y2="${zy2}" stroke="#4b2710" stroke-width="5" stroke-linecap="round" />
        <line x1="${px1}" y1="${py1}" x2="${zx2}" y2="${zy2}" stroke="#ffe052" stroke-width="2.5" stroke-dasharray="5 4" stroke-linecap="round" />
        <circle cx="${zx2}" cy="${zy2}" r="4.5" fill="#ffe052" stroke="#4b2710" stroke-width="2" />
      `;
      connectorSvg.classList.remove("hidden");
    }
  }

  function openZonePopover(id) {
    selectedId = id;
    popoverOpen = true;
    hoverTip.classList.add("hidden");
    const z = activeZones().find((x) => x.id === id);
    if (!z) return;
    syncPopoverContent(z);
    popover.classList.remove("hidden");
    positionPopoverZeroOverlap(z);
    syncDashboard();
  }

  function closePopover() {
    popoverOpen = false;
    popover.classList.add("hidden");
    connectorSvg.classList.add("hidden");
  }

  function syncPopoverContent(z) {
    document.getElementById("pop-cat").textContent = z.category;
    document.getElementById("pop-title").textContent = `${z.icon} ${z.name}`;
    document.getElementById("pop-qty-pts").textContent = `${z.seedPts} 點`;
    document.getElementById("pop-qual-pts").textContent = `${z.maturePts} 點`;
    document.getElementById("pop-qty-stat").textContent = `${z.qty} / ${z.maxQty} ${z.qtyUnit}`;
    document.getElementById("pop-qual-stat").textContent = `Stage ${z.quality} / ${z.maxQuality}`;

    document.getElementById("pop-choice-qty").disabled = z.seedPts <= 0 || z.qty >= z.maxQty;
    document.getElementById("pop-choice-qual").disabled = z.maturePts <= 0 || z.quality >= z.maxQuality;

    const latestNote = z.comments && z.comments[0]
      ? `🧙‍♂️ AI 評語：${z.comments[0].t}`
      : "🌱 尚未有 AI 評語：回首頁白板完成此領域練習並請 AI 批改，就會收到成長點數與評語！";
    document.getElementById("pop-ai-note").textContent = latestNote;

    // Show simulator button only in Demo Mode; in Real Mode show Arena link!
    document.getElementById("pop-sim-ai").classList.toggle("hidden", !demoMode);
    document.getElementById("pop-go-arena").classList.toggle("hidden", demoMode);
  }

  function popCanvasToast(zone, text, bg) {
    const b = zone.plot || zone.hitBox;
    const pctX = b ? ((b.x + b.w / 2) / W) * 100 : 50;
    const pctY = b ? (b.y / H) * 100 : 50;
    const layer = document.getElementById("farm-pop-layer");
    const el = document.createElement("div");
    el.className = "canvas-pop font-mono";
    el.style.left = `${Math.min(82, Math.max(18, pctX))}%`;
    el.style.top = `${Math.max(10, pctY)}%`;
    el.style.background = bg;
    el.textContent = text;
    layer.appendChild(el);
    setTimeout(() => el.remove(), 1550);
  }

  // =================================================================
  // 7. DASHBOARD, 24-HOUR CURVE, 4-PHASE PACING & SKILL TREE SYNC
  // =================================================================
  const METRIC_CFG = {
    keystrokes:   { unit: "keys",  color: "#cc4a1f", fill: "rgba(204,74,31,0.28)" },
    focusMin:     { unit: "min",   color: "#d49118", fill: "rgba(212,145,24,0.32)" },
    englishLines: { unit: "lines", color: "#3f8a34", fill: "rgba(63,138,52,0.28)" },
    hesitations:  { unit: "次",    color: "#a83226", fill: "rgba(168,50,38,0.24)" }
  };

  function smoothPath(pts, maxY) {
    let d = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[Math.min(pts.length - 1, i + 2)];
      const c1x = p1.x + (p2.x - p0.x) / 6;
      const c1y = Math.min(maxY, Math.max(16, p1.y + (p2.y - p0.y) / 6));
      const c2x = p2.x - (p3.x - p1.x) / 6;
      const c2y = Math.min(maxY, Math.max(16, p2.y - (p3.y - p1.y) / 6));
      d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
    }
    return d;
  }

  function render24hChart(series, key) {
    const cfg = METRIC_CFG[key];
    const svg = document.getElementById("chart-24h");
    const tip = document.getElementById("chart-tip");
    const cW = 680, cH = 186, pL = 42, pR = 14, pT = 16, pB = 30;
    const plotW = cW - pL - pR;
    const plotH = cH - pT - pB;

    const vals = series.map((d) => Number(d[key] || 0));
    const maxRaw = Math.max(...vals);
    const maxV = Math.max(4, maxRaw);
    const sum = vals.reduce((a, b) => a + b, 0);
    const peakI = vals.indexOf(maxRaw);

    document.getElementById("m-total").textContent = `${Number(sum.toFixed(1)).toLocaleString()} ${cfg.unit}`;
    document.getElementById("m-peak").textContent = maxRaw > 0 ? `${series[peakI].h}:00 (${vals[peakI]})` : "尚無紀錄";
    document.getElementById("m-note").textContent = maxRaw > 0
      ? `黃金高峰在 ${series[peakI].h}:00`
      : "回首頁輸入程式即即時記錄";

    const pts = series.map((d, i) => ({
      x: pL + (i / (series.length - 1)) * plotW,
      y: pT + plotH - (Number(d[key] || 0) / maxV) * plotH,
      raw: d,
      val: Number(d[key] || 0)
    }));
    const path = smoothPath(pts, pT + plotH);
    const area = `${path} L ${pts[pts.length - 1].x} ${pT + plotH} L ${pts[0].x} ${pT + plotH} Z`;

    let grid = "";
    for (let s = 0; s <= 3; s++) {
      const y = pT + plotH - (s / 3) * plotH;
      grid += `<line x1="${pL}" y1="${y}" x2="${cW - pR}" y2="${y}" stroke="#dec79d" stroke-dasharray="${s ? "3 3" : ""}" />
               <text x="${pL - 6}" y="${y + 4}" text-anchor="end" font-size="12" fill="#8f6846" font-family="ui-monospace, monospace">${Math.round((maxV * s) / 3)}</text>`;
    }
    let xLab = "";
    pts.forEach((p, i) => {
      if (i % 3 === 0 || i === pts.length - 1) {
        xLab += `<text x="${p.x}" y="${cH - 8}" text-anchor="middle" font-size="12" fill="#6a4427" font-family="ui-monospace, monospace">${p.raw.h}:00</text>`;
      }
    });
    let dots = "";
    pts.forEach((p, i) => {
      if (p.val > 0) {
        dots += `<circle cx="${p.x}" cy="${p.y}" r="${i === peakI ? 5 : 3.5}" fill="#fdf3d9" stroke="${cfg.color}" stroke-width="${i === peakI ? 3 : 2}" />`;
      }
      dots += `<rect class="c-hit" data-i="${i}" x="${p.x - 13}" y="${pT}" width="26" height="${plotH}" fill="transparent" style="cursor:pointer;" />`;
    });

    svg.innerHTML = `${grid}<path d="${area}" fill="${cfg.fill}" /><path d="${path}" fill="none" stroke="${cfg.color}" stroke-width="3" stroke-linecap="round" />${xLab}<line id="c-guide" x1="0" y1="${pT}" x2="0" y2="${pT + plotH}" stroke="${cfg.color}" stroke-dasharray="3 3" stroke-width="1.5" opacity="0" />${dots}`;

    const guide = svg.querySelector("#c-guide");
    svg.querySelectorAll(".c-hit").forEach((el) => {
      el.addEventListener("mouseenter", () => {
        const p = pts[Number(el.dataset.i)];
        guide.setAttribute("x1", p.x);
        guide.setAttribute("x2", p.x);
        guide.setAttribute("opacity", "0.8");
        const r = p.raw;
        tip.innerHTML = `<div class="font-mono" style="font-weight:700; color:#f5c542; margin-bottom:2px;">${r.h}:00 – ${r.h}:59</div>
          <div>⌨️ ${r.keystrokes} keys · ⏱️ ${r.focusMin} min</div>
          <div>🗣️ ${r.englishLines} lines · 🤔 ${r.hesitations} 次停頓</div>`;
        tip.style.left = `${Math.min(68, Math.max(4, (p.x / cW) * 100 - 8))}%`;
        tip.style.top = "8px";
        tip.classList.remove("hidden");
      });
    });
    svg.addEventListener("mouseleave", () => {
      guide.setAttribute("opacity", "0");
      tip.classList.add("hidden");
    });
  }

  function renderPhasePacing(splits) {
    const c = Number(splits.clarify || 0);
    const a = Number(splits.approach || 0);
    const k = Number(splits.coding || 0);
    const d = Number(splits.dryrun || 0);
    const tot = c + a + k + d;

    const pC = tot > 0 ? Math.round((c / tot) * 100) : 0;
    const pA = tot > 0 ? Math.round((a / tot) * 100) : 0;
    const pK = tot > 0 ? Math.round((k / tot) * 100) : 0;
    const pD = tot > 0 ? Math.max(0, 100 - pC - pA - pK) : 0;

    document.getElementById("pbar-clarify").style.width = tot > 0 ? `${pC}%` : "25%";
    document.getElementById("pbar-approach").style.width = tot > 0 ? `${pA}%` : "25%";
    document.getElementById("pbar-coding").style.width = tot > 0 ? `${pK}%` : "25%";
    document.getElementById("pbar-dryrun").style.width = tot > 0 ? `${pD}%` : "25%";

    document.getElementById("pcell-clarify").textContent = `Clar ${pC}%`;
    document.getElementById("pcell-approach").textContent = `Appr ${pA}%`;
    document.getElementById("pcell-coding").textContent = `Code ${pK}%`;
    const dryCell = document.getElementById("pcell-dryrun");
    dryCell.textContent = `Dry ${pD}%`;
    dryCell.classList.toggle("warn", tot > 0 && pD < 15);
  }

  function renderSkillTree() {
    const zones = activeZones();
    const map = Object.fromEntries(zones.map((z) => [z.id, z]));
    document.getElementById("tree-edges").innerHTML = TREE_EDGES.map(([aId, bId]) => {
      const a = map[aId];
      const b = map[bId];
      const midY = (a.treePos.y + b.treePos.y) / 2;
      const open = b.qty > 0 || b.quality > 0;
      return `<path d="M ${a.treePos.x} ${a.treePos.y + 24} C ${a.treePos.x} ${midY}, ${b.treePos.x} ${midY}, ${b.treePos.x} ${b.treePos.y - 24}"
        fill="none" stroke="${open ? "#b37b3b" : "#bfa88a"}" stroke-width="${open ? 2.3 : 1.7}" stroke-dasharray="${open ? "" : "4 4"}" opacity="0.85" />`;
    }).join("");

    const box = document.getElementById("tree-nodes");
    box.innerHTML = zones.map((z) => {
      const pend = z.seedPts + z.maturePts;
      const bg = z.quality >= 5 ? "#fff4cc" : z.quality >= 4 ? "#e2f2d8" : z.quality >= 2 ? "#fcf0cd" : z.qty > 0 ? "#fae2d4" : "#ece0c9";
      const border = z.quality >= 5 ? "#cf8b12" : z.quality >= 4 ? "#3f8a34" : z.quality >= 2 ? "#d49118" : z.qty > 0 ? "#cc4a1f" : "#a38a6d";
      return `
        <button type="button" data-id="${z.id}"
          class="skill-node ${z.id === selectedId ? "selected" : ""}"
          style="left:${(z.treePos.x / 680) * 100}%; top:${(z.treePos.y / 410) * 100}%; background:${bg}; border-color:${border};">
          <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:2px;">
            <span style="font-size:14px; line-height:1;">${z.icon}</span>
            <span class="font-mono" style="padding:1px 6px; border-radius:4px; font-weight:700; font-size:12px; background:${border}; color:#fff9ea;">S${z.quality}</span>
          </div>
          <div style="font-size:12px; font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; color:#321b0c;">${escapeHtml(z.short)}</div>
          <div class="font-mono" style="display:flex; align-items:center; justify-content:space-between; margin-top:4px; font-size:12px; color:#6a4427;">
            <span>${z.qty}/${z.maxQty}</span>
            ${pend > 0 ? `<span style="color:#cc4a1f; font-weight:800;">+${pend}點</span>` : `<span>${escapeHtml(z.grade)}</span>`}
          </div>
        </button>
      `;
    }).join("");

    box.querySelectorAll(".skill-node").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectedId = btn.dataset.id;
        syncDashboard();
      });
    });
  }

  function syncDashboard() {
    const zones = activeZones();
    const act = collectMergedActivity();

    // Effort EXP (always earned from typing regardless of correctness: 1 EXP per 25 keystrokes) + AI Review EXP
    const effortXp = Math.floor(act.totalKeystrokes / 25);
    const totalXp = act.heroBonusXp + effortXp;
    const lvInfo = computeLevelFromTotalXp(totalXp);
    const xpPct = Math.min(100, Math.round((lvInfo.xp / lvInfo.nextXp) * 100));

    const heroName = (window.HERO_STATE && window.HERO_STATE.hero && window.HERO_STATE.hero.name) || "Kristin";
    document.getElementById("dash-hero-name").textContent = heroName;
    document.getElementById("dash-lv").textContent = `LV.${lvInfo.level}`;
    document.getElementById("dash-rank").textContent = `${lvInfo.rank.en} · ${lvInfo.rank.zh}`;
    document.getElementById("dash-streak").textContent = `🔥 連續 ${act.streakDays} 天`;
    document.getElementById("dash-xp-bar").style.width = `${xpPct}%`;
    document.getElementById("dash-xp-text").textContent = `${lvInfo.xp.toLocaleString()} / ${lvInfo.nextXp.toLocaleString()} EXP`;
    document.getElementById("dash-total-xp").textContent = `${lvInfo.totalXp.toLocaleString()} EXP`;
    document.getElementById("dash-keys").textContent = act.totalKeystrokes.toLocaleString();

    document.getElementById("stat-crops").textContent = `${zones.filter((x) => x.kind === "crop").reduce((a, b) => a + b.qty, 0)} 株`;
    document.getElementById("stat-orchard").textContent = `${zones.filter((x) => x.kind === "orchard").reduce((a, b) => a + b.qty, 0)} 顆`;
    document.getElementById("stat-animals").textContent = `${(zones.find((x) => x.id === "pasture") || { qty: 0 }).qty} 隻`;
    document.getElementById("stat-flowers").textContent = `${(zones.find((x) => x.id === "flowers") || { qty: 0 }).qty} 叢`;

    const totalPend = zones.reduce((a, b) => a + b.seedPts + b.maturePts, 0);
    document.getElementById("pending-summary-inline").textContent = totalPend > 0 ? `待分配：${totalPend} 點` : "尚無待分配點數";

    const chipsWrap = document.getElementById("pending-chips");
    const pendingZones = zones.filter((z) => z.seedPts + z.maturePts > 0);
    chipsWrap.innerHTML = pendingZones.length
      ? pendingZones.map((it) => `
          <button type="button" data-z="${it.id}" class="zone-chip ${it.id === selectedId ? "selected" : ""}">
            <span>${it.icon} ${escapeHtml(it.short)}</span>
            ${it.seedPts > 0 ? `<span class="pts-badge-qty font-mono">🌱+${it.seedPts}</span>` : ""}
            ${it.maturePts > 0 ? `<span class="pts-badge-qual font-mono">✨+${it.maturePts}</span>` : ""}
          </button>
        `).join("")
      : `<span style="font-size:12px; color:var(--ink-muted);">目前沒有待分配的 AI 成長點數。完成首頁白板題並找 AI 批改後，點數會自動入帳在這裡！</span>`;

    chipsWrap.querySelectorAll(".zone-chip").forEach((btn) => {
      btn.addEventListener("click", () => {
        window.scrollTo({ top: 0, behavior: "smooth" });
        openZonePopover(btn.dataset.z);
      });
    });

    // Selected skill detail aside
    const z = zones.find((x) => x.id === selectedId) || zones[0];
    document.getElementById("dt-cat").textContent = z.category;
    document.getElementById("dt-title").textContent = `${z.icon} ${z.name}`;
    document.getElementById("dt-grade").textContent = `評價 ${z.grade}`;
    document.getElementById("dt-qty").textContent = `${z.qty} / ${z.maxQty} ${z.qtyUnit}`;
    document.getElementById("dt-qual").textContent = `Stage ${z.quality} / ${z.maxQuality}`;
    document.getElementById("dt-topics").innerHTML = z.topics
      .map((t) => `<span class="topic-chip">${escapeHtml(t)}</span>`)
      .join("");
    document.getElementById("dt-comments").innerHTML = z.comments.length
      ? z.comments.map((c) => `
          <div class="comment-card">
            <div class="font-mono" style="font-weight:700; color:var(--ember); margin-bottom:2px;">📅 ${escapeHtml(c.d)} · AI 評語</div>
            <div>${escapeHtml(c.t)}</div>
          </div>
        `).join("")
      : `<div class="comment-card" style="color:var(--ink-muted);">尚未有 AI 評語紀錄。回首頁白板練完這類題目後，讓 AI 批改即可留下評語與成長點數！</div>`;

    render24hChart(act.series, activeMetric);
    renderPhasePacing(act.phaseSplitsSec);
    renderSkillTree();
  }

  // =================================================================
  // 8. EVENT WIRING
  // =================================================================
  canvas.addEventListener("mousemove", (evt) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((evt.clientX - rect.left) / rect.width) * W;
    const y = ((evt.clientY - rect.top) / rect.height) * H;
    const z = hitZone(x, y);
    hoveredId = z ? z.id : null;
    if (z && !popoverOpen) {
      canvas.style.cursor = "pointer";
      const pend = z.seedPts + z.maturePts;
      hoverTip.innerHTML = `<strong>${z.icon} ${escapeHtml(z.short)}</strong> · ${z.qty}/${z.maxQty}${escapeHtml(z.qtyUnit)} · S${z.quality}${
        pend > 0 ? ` <span style="color:#cc4a1f;font-weight:800;">(點擊分配 ${pend} 點)</span>` : " (點擊查看)"
      }`;
      hoverTip.style.left = `${Math.min(82, Math.max(18, ((evt.clientX - rect.left) / rect.width) * 100))}%`;
      hoverTip.style.top = `${Math.max(14, ((evt.clientY - rect.top) / rect.height) * 100)}%`;
      hoverTip.classList.remove("hidden");
    } else {
      canvas.style.cursor = z ? "pointer" : "default";
      hoverTip.classList.add("hidden");
    }
  });

  canvas.addEventListener("mouseleave", () => {
    hoveredId = null;
    hoverTip.classList.add("hidden");
  });

  canvas.addEventListener("click", (evt) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((evt.clientX - rect.left) / rect.width) * W;
    const y = ((evt.clientY - rect.top) / rect.height) * H;
    const z = hitZone(x, y);
    if (z) openZonePopover(z.id);
    else closePopover();
  });

  window.addEventListener("resize", () => {
    if (popoverOpen) {
      const z = activeZones().find((x) => x.id === selectedId);
      if (z) positionPopoverZeroOverlap(z);
    }
  });

  document.getElementById("pop-close").addEventListener("click", closePopover);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closePopover();
  });

  document.getElementById("pop-choice-qty").addEventListener("click", () => {
    const z = activeZones().find((x) => x.id === selectedId);
    if (!z || z.seedPts <= 0 || z.qty >= z.maxQty) return;
    z.seedPts -= 1;
    z.qty += 1;
    if (z.quality === 0) z.quality = 1; // first planted item starts at Stage 1 sprout!
    fxTargetId = z.id;
    fxFrames = 48;
    saveLocalFarmState();
    popCanvasToast(z, `🌱 ${z.short} +1 (${z.qty}/${z.maxQty}${z.qtyUnit})`, "#3b7d2b");
    syncPopoverContent(z);
    positionPopoverZeroOverlap(z);
    syncDashboard();
  });

  document.getElementById("pop-choice-qual").addEventListener("click", () => {
    const z = activeZones().find((x) => x.id === selectedId);
    if (!z || z.maturePts <= 0 || z.quality >= z.maxQuality) return;
    z.maturePts -= 1;
    z.quality += 1;
    if (z.qty === 0) z.qty = 1; // ensure at least 1 visible item when maturing
    fxTargetId = z.id;
    fxFrames = 64;
    saveLocalFarmState();
    popCanvasToast(z, `✨ ${z.short} 升級至 Stage ${z.quality}!`, "#c47612");
    syncPopoverContent(z);
    positionPopoverZeroOverlap(z);
    syncDashboard();
  });

  document.getElementById("pop-sim-ai").addEventListener("click", () => {
    if (!demoMode) return;
    const z = activeZones().find((x) => x.id === selectedId);
    if (!z) return;
    z.seedPts += 2;
    z.maturePts += 1;
    z.comments.unshift({
      d: "範例模擬",
      t: `完成 ${z.short} 練習！已發放 🌱 +2 練習點 與 ✨ +1 精進點，請點擊選擇成長方式！`
    });
    popCanvasToast(z, `📬 範例 AI 發放點數給 ${z.short}！`, "#cc4a1f");
    syncPopoverContent(z);
    positionPopoverZeroOverlap(z);
    syncDashboard();
  });

  document.getElementById("pop-jump-detail").addEventListener("click", () => {
    closePopover();
    document.getElementById("sec-skill-detail").scrollIntoView({ behavior: "smooth" });
  });

  document.querySelectorAll(".metric-btn").forEach((b) => {
    b.addEventListener("click", () => {
      document.querySelectorAll(".metric-btn").forEach((x) => x.classList.remove("active"));
      b.classList.add("active");
      activeMetric = b.dataset.metric;
      syncDashboard();
    });
  });

  const btnDemo = document.getElementById("btn-toggle-demo");
  btnDemo.addEventListener("click", () => {
    demoMode = !demoMode;
    closePopover();
    btnDemo.classList.toggle("demo-on", demoMode);
    btnDemo.textContent = demoMode
      ? "🎨 目前：範例預覽模式（點此切回真實進度）"
      : "📊 目前：真實進度（點此切換範例預覽）";
    syncDashboard();
  });

  // Optional live fetch from local sync_daemon.py (for HTTPS GitHub Pages + local daemon)
  async function pullFromLocalDaemon() {
    try {
      const [actRes, farmRes] = await Promise.all([
        fetch(`${SYNC_BASE_URL}/activity`, { cache: "no-store" }),
        fetch(`${SYNC_BASE_URL}/farm-state`, { cache: "no-store" })
      ]);
      let changed = false;
      if (actRes.ok) {
        const d = await actRes.json();
        if (d && d.ok && d.activity) {
          daemonActivity = d.activity;
          changed = true;
        }
      }
      if (farmRes.ok) {
        const f = await farmRes.json();
        if (f && f.ok && f.farm && f.farm.zones) {
          daemonFarm = f.farm;
          realZones = buildRealZones();
          changed = true;
        }
      }
      if (changed && !demoMode) syncDashboard();
    } catch (_) {
      // Offline / localStorage-only mode is completely fine!
    }
  }

  // Listen to storage events when user types in index.html in another tab!
  window.addEventListener("storage", (e) => {
    if (e.key === LOCAL_ACTIVITY_KEY || e.key === DRAFT_KEY || e.key === FARM_STORAGE_KEY) {
      realZones = buildRealZones();
      if (!demoMode) syncDashboard();
    }
  });

  // Boot
  realZones = buildRealZones();
  demoZones = buildDemoZones();
  syncDashboard();
  pullFromLocalDaemon();
  requestAnimationFrame(renderOverlay);
})();

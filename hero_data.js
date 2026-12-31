// Interview RPG — Hero Save State & Quest Presets
// Updated by Antigravity after each live coding interview review.
// NOTE: Strictly zero raw LaTeX in strings; use plain text or semantic HTML.

window.HERO_STATE = {
  version: 1,
  updatedAt: "2026-12-30T22:32:00+08:00",
  hero: {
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
  },
  // 6 Core Interview Stats (Base 10, scale 0..100)
  stats: {
    INT: {
      code: "INT",
      name: "Pattern & Complexity",
      nameZh: "演算法直覺與複雜度",
      value: 10,
      desc: "Trigger recognition, optimal approach & upfront Time/Space Big-O."
    },
    DEX: {
      code: "DEX",
      name: "C++ STL Precision",
      nameZh: "C++ STL 語法精準度",
      value: 10,
      desc: "Clean container/template syntax with minimal syntax rewrites."
    },
    DEF: {
      code: "DEF",
      name: "Bug & Bounds Defense",
      nameZh: "邊界與防禦力",
      value: 10,
      desc: "Signed indices, >= 0 bounds, !empty() guards & edge cases on pass #1."
    },
    CHA: {
      code: "CHA",
      name: "English Narration",
      nameZh: "英文思考表達力",
      value: 10,
      desc: "Clear, idiomatic inline // comments explaining invariants & trade-offs."
    },
    AGI: {
      code: "AGI",
      name: "Velocity & Flow",
      nameZh: "手速與節奏流暢度",
      value: 10,
      desc: "Balanced 4-phase time splits (20-25m target) without long freezes."
    },
    WIS: {
      code: "WIS",
      name: "Self-Correction (Dry Run)",
      nameZh: "乾跑自省除錯力",
      value: 10,
      desc: "Catching off-by-one or logic slips during Phase 4 Dry Run before submit."
    }
  },
  // Core Pattern Skill Tree (Mastery Lv. 0..5)
  skills: [
    { id: "sliding-window", name: "Sliding Window", nameZh: "滑動視窗", level: 0, maxLevel: 5, xp: 0, nextXp: 100 },
    { id: "binary-search", name: "Binary Search", nameZh: "二分搜尋", level: 0, maxLevel: 5, xp: 0, nextXp: 100 },
    { id: "linked-list-lru", name: "Linked List & Cache", nameZh: "鏈結串列與快取", level: 0, maxLevel: 5, xp: 0, nextXp: 100 },
    { id: "tree-dfs", name: "Tree DFS & Recursion", nameZh: "樹與遞迴搜尋", level: 0, maxLevel: 5, xp: 0, nextXp: 100 },
    { id: "graph-bfs-topo", name: "Graph BFS & Topo Sort", nameZh: "圖論與拓撲排序", level: 0, maxLevel: 5, xp: 0, nextXp: 100 },
    { id: "backtracking-dp", name: "Backtracking & 1D DP", nameZh: "回溯法與動態規劃", level: 0, maxLevel: 5, xp: 0, nextXp: 100 }
  ],
  // Active Bounties / Monsters (Discovered & hunted across sessions; 3 clean hits = Slain!)
  bounties: [
    {
      id: "window-len-off-by-one",
      monster: "Off-By-One Slime",
      monsterZh: "差一史萊姆",
      rule: "Inclusive window length right - left + 1 & signed index casts",
      cleanHits: 0,
      requiredHits: 3,
      rewardXp: 40,
      status: "active"
    },
    {
      id: "stl-template-mimic",
      monster: "Template Mimic",
      monsterZh: "模板寶箱怪",
      rule: "Exact STL templates (unordered_set<T> vs unordered_map<K,V>, min-heap greater<T>)",
      cleanHits: 0,
      requiredHits: 3,
      rewardXp: 45,
      status: "active"
    },
    {
      id: "empty-guard-gargoyle",
      monster: "Null Gargoyle",
      monsterZh: "空指標石像鬼",
      rule: "Check !empty() before .top()/.front()/.pop() & handle empty inputs upfront",
      cleanHits: 0,
      requiredHits: 3,
      rewardXp: 40,
      status: "active"
    }
  ],
  badges: [],
  // Completed Quest History (populated as Antigravity grades sessions)
  questLog: [],
  // Living Farm Dual-Point State (AI grants seedPts for practice & maturePts for quality; user clicks to grow!)
  farm: {
    version: 1,
    zones: {
      "vector":         { qty: 0, quality: 0, seedPts: 0, maturePts: 0, grade: "—", comments: [] },
      "sliding-window": { qty: 0, quality: 0, seedPts: 0, maturePts: 0, grade: "—", comments: [] },
      "hashmap":        { qty: 0, quality: 0, seedPts: 0, maturePts: 0, grade: "—", comments: [] },
      "binary-search":  { qty: 0, quality: 0, seedPts: 0, maturePts: 0, grade: "—", comments: [] },
      "linked-list":    { qty: 0, quality: 0, seedPts: 0, maturePts: 0, grade: "—", comments: [] },
      "tree-dfs":       { qty: 0, quality: 0, seedPts: 0, maturePts: 0, grade: "—", comments: [] },
      "graph-bfs":      { qty: 0, quality: 0, seedPts: 0, maturePts: 0, grade: "—", comments: [] },
      "dp":             { qty: 0, quality: 0, seedPts: 0, maturePts: 0, grade: "—", comments: [] },
      "cpp-sys":        { qty: 0, quality: 0, seedPts: 0, maturePts: 0, grade: "—", comments: [] },
      "cpp-syntax":     { qty: 0, quality: 0, seedPts: 0, maturePts: 0, grade: "—", comments: [] },
      "stl-defense":    { qty: 0, quality: 0, seedPts: 0, maturePts: 0, grade: "—", comments: [] },
      "bigo":           { qty: 0, quality: 0, seedPts: 0, maturePts: 0, grade: "—", comments: [] },
      "pasture":        { qty: 0, quality: 0, seedPts: 0, maturePts: 0, grade: "—", comments: [] },
      "flowers":        { qty: 0, quality: 0, seedPts: 0, maturePts: 0, grade: "—", comments: [] }
    }
  }
};

// Zero-spoiler quest presets aligned with Week 2 schedule + Custom / Boss modes
window.QUEST_PRESETS = [
  {
    id: "day8-lc424",
    title: "Day 8 - LC 424. Longest Repeating Character Replacement",
    mode: "standard",
    targetMinutes: 25,
    skillId: "sliding-window",
    signature: `class Solution {\npublic:\n    int characterReplacement(string s, int k) {\n        \n    }\n};`
  },
  {
    id: "day9-lc33",
    title: "Day 9 - LC 33. Search in Rotated Sorted Array",
    mode: "standard",
    targetMinutes: 25,
    skillId: "binary-search",
    signature: `class Solution {\npublic:\n    int search(vector<int>& nums, int target) {\n        \n    }\n};`
  },
  {
    id: "day9-lc875",
    title: "Day 9 - LC 875. Koko Eating Bananas",
    mode: "standard",
    targetMinutes: 25,
    skillId: "binary-search",
    signature: `class Solution {\npublic:\n    int minEatingSpeed(vector<int>& piles, int h) {\n        \n    }\n};`
  },
  {
    id: "day10-lc206",
    title: "Day 10 - LC 206. Reverse Linked List",
    mode: "standard",
    targetMinutes: 20,
    skillId: "linked-list-lru",
    signature: `class Solution {\npublic:\n    ListNode* reverseList(ListNode* head) {\n        \n    }\n};`
  },
  {
    id: "day10-lc146",
    title: "Day 10 - LC 146. LRU Cache",
    mode: "standard",
    targetMinutes: 30,
    skillId: "linked-list-lru",
    signature: `class LRUCache {\npublic:\n    LRUCache(int capacity) {\n        \n    }\n    \n    int get(int key) {\n        \n    }\n    \n    void put(int key, int value) {\n        \n    }\n};`
  },
  {
    id: "day11-lc98",
    title: "Day 11 - LC 98. Validate Binary Search Tree",
    mode: "standard",
    targetMinutes: 25,
    skillId: "tree-dfs",
    signature: `class Solution {\npublic:\n    bool isValidBST(TreeNode* root) {\n        \n    }\n};`
  },
  {
    id: "day11-lc236",
    title: "Day 11 - LC 236. Lowest Common Ancestor of a Binary Tree",
    mode: "standard",
    targetMinutes: 25,
    skillId: "tree-dfs",
    signature: `class Solution {\npublic:\n    TreeNode* lowestCommonAncestor(TreeNode* root, TreeNode* p, TreeNode* q) {\n        \n    }\n};`
  },
  {
    id: "day12-lc207",
    title: "Day 12 - LC 207. Course Schedule",
    mode: "standard",
    targetMinutes: 25,
    skillId: "graph-bfs-topo",
    signature: `class Solution {\npublic:\n    bool canFinish(int numCourses, vector<vector<int>>& prerequisites) {\n        \n    }\n};`
  },
  {
    id: "day12-lc994",
    title: "Day 12 - LC 994. Rotting Oranges",
    mode: "standard",
    targetMinutes: 25,
    skillId: "graph-bfs-topo",
    signature: `class Solution {\npublic:\n    int orangesRotting(vector<vector<int>>& grid) {\n        \n    }\n};`
  },
  {
    id: "day13-lc78",
    title: "Day 13 - LC 78. Subsets",
    mode: "standard",
    targetMinutes: 25,
    skillId: "backtracking-dp",
    signature: `class Solution {\npublic:\n    vector<vector<int>> subsets(vector<int>& nums) {\n        \n    }\n};`
  },
  {
    id: "day13-lc322",
    title: "Day 13 - LC 322. Coin Change",
    mode: "standard",
    targetMinutes: 25,
    skillId: "backtracking-dp",
    signature: `class Solution {\npublic:\n    int coinChange(vector<int>& coins, int amount) {\n        \n    }\n};`
  },
  {
    id: "warmup-5m",
    title: "Warm-Up Drill (5-Min Blank Editor Skeleton)",
    mode: "warmup",
    targetMinutes: 8,
    skillId: "sliding-window",
    signature: `// Write the target data structure or pattern skeleton from memory:\n`
  },
  {
    id: "boss-raid",
    title: "Boss Raid — Timed 20-Min Verification (2x EXP)",
    mode: "boss",
    targetMinutes: 20,
    skillId: "sliding-window",
    signature: `class Solution {\npublic:\n    \n};`
  },
  {
    id: "custom",
    title: "Custom Interview Problem",
    mode: "standard",
    targetMinutes: 25,
    skillId: "sliding-window",
    signature: `class Solution {\npublic:\n    \n};`
  }
];

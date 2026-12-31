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
    difficulty: "Medium",
    mode: "standard",
    targetMinutes: 25,
    skillId: "sliding-window",
    statement: "You are given a string s and an integer k. You can choose any character of the string and change it to any other uppercase English character. You can perform this operation at most k times.\n\nReturn the length of the longest substring containing the same letter you can get after performing the above operations.",
    examples: [
      { input: 's = "ABAB", k = 2', output: "4", note: 'Replace the two "A"s with two "B"s or vice versa.' },
      { input: 's = "AABABBA", k = 1', output: "4", note: 'Replace the one "A" in the middle with "B" to form "AABBBBA" ("BBBB" has length 4).' }
    ],
    constraints: ["1 <= s.length <= 10^5", "s consists of only uppercase English letters.", "0 <= k <= s.length"],
    signature: `class Solution {\npublic:\n    int characterReplacement(string s, int k) {\n        \n    }\n};`
  },
  {
    id: "day9-lc33",
    title: "Day 9 - LC 33. Search in Rotated Sorted Array",
    difficulty: "Medium",
    mode: "standard",
    targetMinutes: 25,
    skillId: "binary-search",
    statement: "There is an integer array nums sorted in ascending order (with distinct values). Prior to being passed to your function, nums is possibly rotated at an unknown pivot index k (1 <= k < nums.length).\n\nGiven the array nums after the possible rotation and an integer target, return the index of target if it is in nums, or -1 if it is not in nums.\n\nYou must write an algorithm with O(log n) runtime complexity.",
    examples: [
      { input: "nums = [4,5,6,7,0,1,2], target = 0", output: "4" },
      { input: "nums = [4,5,6,7,0,1,2], target = 3", output: "-1" },
      { input: "nums = [1], target = 0", output: "-1" }
    ],
    constraints: ["1 <= nums.length <= 5000", "-10^4 <= nums[i], target <= 10^4", "All values of nums are unique."],
    signature: `class Solution {\npublic:\n    int search(vector<int>& nums, int target) {\n        \n    }\n};`
  },
  {
    id: "day9-lc875",
    title: "Day 9 - LC 875. Koko Eating Bananas",
    difficulty: "Medium",
    mode: "standard",
    targetMinutes: 25,
    skillId: "binary-search",
    statement: "Koko loves to eat bananas. There are n piles of bananas; the i-th pile has piles[i] bananas. The guards have gone and will come back in h hours.\n\nKoko can decide her bananas-per-hour eating speed of k. Each hour, she chooses some pile of bananas and eats k bananas from that pile. If the pile has less than k bananas, she eats all of them instead and will not eat any more bananas during this hour.\n\nReturn the minimum integer k such that she can eat all the bananas within h hours.",
    examples: [
      { input: "piles = [3,6,7,11], h = 8", output: "4" },
      { input: "piles = [30,11,23,4,20], h = 5", output: "30" },
      { input: "piles = [30,11,23,4,20], h = 6", output: "23" }
    ],
    constraints: ["1 <= piles.length <= 10^4", "piles.length <= h <= 10^9", "1 <= piles[i] <= 10^9"],
    signature: `class Solution {\npublic:\n    int minEatingSpeed(vector<int>& piles, int h) {\n        \n    }\n};`
  },
  {
    id: "day10-lc206",
    title: "Day 10 - LC 206. Reverse Linked List",
    difficulty: "Easy",
    mode: "standard",
    targetMinutes: 20,
    skillId: "linked-list-lru",
    statement: "Given the head of a singly linked list, reverse the list, and return the reversed list.\n\nFollow-up: Can you implement it both iteratively and recursively, and compare their space complexities?",
    examples: [
      { input: "head = [1,2,3,4,5]", output: "[5,4,3,2,1]" },
      { input: "head = [1,2]", output: "[2,1]" },
      { input: "head = []", output: "[]" }
    ],
    constraints: ["Number of nodes in the list is in the range [0, 5000].", "-5000 <= Node.val <= 5000"],
    signature: `class Solution {\npublic:\n    ListNode* reverseList(ListNode* head) {\n        \n    }\n};`
  },
  {
    id: "day10-lc146",
    title: "Day 10 - LC 146. LRU Cache",
    difficulty: "Medium",
    mode: "standard",
    targetMinutes: 30,
    skillId: "linked-list-lru",
    statement: "Design a data structure that follows the constraints of a Least Recently Used (LRU) cache.\n\nImplement the LRUCache class:\n- LRUCache(int capacity): Initialize the cache with positive size capacity.\n- int get(int key): Return the value of the key if the key exists, otherwise return -1.\n- void put(int key, int value): Update the value of the key if it exists; otherwise add the key-value pair. If the number of keys exceeds capacity, evict the least recently used key.\n\nBoth get and put must run in O(1) average time complexity.",
    examples: [
      {
        input: '["LRUCache","put","put","get","put","get","put","get","get","get"]\n[[2],[1,1],[2,2],[1],[3,3],[2],[4,4],[1],[3],[4]]',
        output: "[null,null,null,1,null,-1,null,-1,3,4]"
      }
    ],
    constraints: ["1 <= capacity <= 3000", "0 <= key <= 10^4", "0 <= value <= 10^5", "At most 2 * 10^5 calls to get and put."],
    signature: `class LRUCache {\npublic:\n    LRUCache(int capacity) {\n        \n    }\n    \n    int get(int key) {\n        \n    }\n    \n    void put(int key, int value) {\n        \n    }\n};`
  },
  {
    id: "day11-lc98",
    title: "Day 11 - LC 98. Validate Binary Search Tree",
    difficulty: "Medium",
    mode: "standard",
    targetMinutes: 25,
    skillId: "tree-dfs",
    statement: "Given the root of a binary tree, determine if it is a valid binary search tree (BST).\n\nA valid BST is defined as follows:\n- The left subtree of a node contains only nodes with keys strictly less than the node's key.\n- The right subtree of a node contains only nodes with keys strictly greater than the node's key.\n- Both the left and right subtrees must also be binary search trees.",
    examples: [
      { input: "root = [2,1,3]", output: "true" },
      { input: "root = [5,1,4,null,null,3,6]", output: "false", note: "Root is 5, but its right child is 4." }
    ],
    constraints: ["Number of nodes is in the range [1, 10^4].", "-2^31 <= Node.val <= 2^31 - 1"],
    signature: `class Solution {\npublic:\n    bool isValidBST(TreeNode* root) {\n        \n    }\n};`
  },
  {
    id: "day11-lc236",
    title: "Day 11 - LC 236. Lowest Common Ancestor of a Binary Tree",
    difficulty: "Medium",
    mode: "standard",
    targetMinutes: 25,
    skillId: "tree-dfs",
    statement: "Given a binary tree, find the lowest common ancestor (LCA) of two given nodes p and q in the tree.\n\nThe lowest common ancestor is defined between two nodes p and q as the lowest node in T that has both p and q as descendants (where we allow a node to be a descendant of itself).",
    examples: [
      { input: "root = [3,5,1,6,2,0,8,null,null,7,4], p = 5, q = 1", output: "3" },
      { input: "root = [3,5,1,6,2,0,8,null,null,7,4], p = 5, q = 4", output: "5", note: "A node can be a descendant of itself." }
    ],
    constraints: ["Number of nodes is in [2, 10^5].", "All Node.val are unique.", "p != q, and both p and q exist in the tree."],
    signature: `class Solution {\npublic:\n    TreeNode* lowestCommonAncestor(TreeNode* root, TreeNode* p, TreeNode* q) {\n        \n    }\n};`
  },
  {
    id: "day12-lc207",
    title: "Day 12 - LC 207. Course Schedule",
    difficulty: "Medium",
    mode: "standard",
    targetMinutes: 25,
    skillId: "graph-bfs-topo",
    statement: "There are a total of numCourses courses you have to take, labeled from 0 to numCourses - 1. You are given an array prerequisites where prerequisites[i] = [ai, bi] indicates that you must take course bi first if you want to take course ai.\n\nReturn true if you can finish all courses. Otherwise, return false.",
    examples: [
      { input: "numCourses = 2, prerequisites = [[1,0]]", output: "true", note: "Take course 0, then course 1." },
      { input: "numCourses = 2, prerequisites = [[1,0],[0,1]]", output: "false", note: "Cycle between 0 and 1." }
    ],
    constraints: ["1 <= numCourses <= 2000", "0 <= prerequisites.length <= 5000", "All pairs prerequisites[i] are unique."],
    signature: `class Solution {\npublic:\n    bool canFinish(int numCourses, vector<vector<int>>& prerequisites) {\n        \n    }\n};`
  },
  {
    id: "day12-lc994",
    title: "Day 12 - LC 994. Rotting Oranges",
    difficulty: "Medium",
    mode: "standard",
    targetMinutes: 25,
    skillId: "graph-bfs-topo",
    statement: "You are given an m x n grid where each cell can have one of three values:\n- 0 representing an empty cell\n- 1 representing a fresh orange\n- 2 representing a rotten orange\n\nEvery minute, any fresh orange that is 4-directionally adjacent to a rotten orange becomes rotten.\n\nReturn the minimum number of minutes that must elapse until no cell has a fresh orange. If this is impossible, return -1.",
    examples: [
      { input: "grid = [[2,1,1],[1,1,0],[0,1,1]]", output: "4" },
      { input: "grid = [[2,1,1],[0,1,1],[1,0,1]]", output: "-1", note: "Bottom-left orange is unreachable." },
      { input: "grid = [[0,2]]", output: "0", note: "No fresh oranges at minute 0." }
    ],
    constraints: ["1 <= m, n <= 10", "grid[i][j] is 0, 1, or 2."],
    signature: `class Solution {\npublic:\n    int orangesRotting(vector<vector<int>>& grid) {\n        \n    }\n};`
  },
  {
    id: "day13-lc78",
    title: "Day 13 - LC 78. Subsets",
    difficulty: "Medium",
    mode: "standard",
    targetMinutes: 25,
    skillId: "backtracking-dp",
    statement: "Given an integer array nums of unique elements, return all possible subsets (the power set).\n\nThe solution set must not contain duplicate subsets. Return the solution in any order.",
    examples: [
      { input: "nums = [1,2,3]", output: "[[],[1],[2],[1,2],[3],[1,3],[2,3],[1,2,3]]" },
      { input: "nums = [0]", output: "[[],[0]]" }
    ],
    constraints: ["1 <= nums.length <= 10", "-10 <= nums[i] <= 10", "All numbers in nums are unique."],
    signature: `class Solution {\npublic:\n    vector<vector<int>> subsets(vector<int>& nums) {\n        \n    }\n};`
  },
  {
    id: "day13-lc322",
    title: "Day 13 - LC 322. Coin Change",
    difficulty: "Medium",
    mode: "standard",
    targetMinutes: 25,
    skillId: "backtracking-dp",
    statement: "You are given an integer array coins representing coins of different denominations and an integer amount representing a total amount of money.\n\nReturn the fewest number of coins that you need to make up that amount. If that amount of money cannot be made up by any combination of the coins, return -1.\n\nYou may assume that you have an infinite number of each kind of coin.",
    examples: [
      { input: "coins = [1,2,5], amount = 11", output: "3", note: "11 = 5 + 5 + 1." },
      { input: "coins = [2], amount = 3", output: "-1" },
      { input: "coins = [1], amount = 0", output: "0" }
    ],
    constraints: ["1 <= coins.length <= 12", "1 <= coins[i] <= 2^31 - 1", "0 <= amount <= 10^4"],
    signature: `class Solution {\npublic:\n    int coinChange(vector<int>& coins, int amount) {\n        \n    }\n};`
  },
  {
    id: "warmup-5m",
    title: "Warm-Up Drill (5-Min Blank Editor Skeleton)",
    difficulty: "Drill",
    mode: "warmup",
    targetMinutes: 8,
    skillId: "sliding-window",
    statement: "Write the target C++ data structure, STL container template, or algorithm skeleton completely from memory without peeking.\n\nFocus on clean STL syntax, signed index safety, and stating Time / Space Big-O upfront.",
    examples: [
      { input: "Target: Min-Heap / Custom Comparator / BFS Level Loop", output: "Compile-clean C++20 snippet in <= 5 min" }
    ],
    constraints: ["Zero autocomplete", "Explain key invariants in // comments"],
    signature: `// Write the target data structure or pattern skeleton from memory:\n`
  },
  {
    id: "boss-raid",
    title: "Boss Raid — Timed 20-Min Verification (2x EXP)",
    difficulty: "Boss",
    mode: "boss",
    targetMinutes: 20,
    skillId: "sliding-window",
    statement: "Timed 20-minute live interview simulation (2x EXP). Click '✏️ 編輯題目' above to paste your Boss Raid problem statement, then complete all 4 phases (Clarify -> Approach -> C++ Coding -> Dry Run) before the clock runs out!",
    examples: [],
    constraints: ["Strict 20-minute timebox", "Narrate every major decision in English // comments", "Verify at least 1 edge case in Phase 4 Dry Run"],
    signature: `class Solution {\npublic:\n    \n};`
  },
  {
    id: "custom",
    title: "Custom Interview Problem",
    difficulty: "Custom",
    mode: "standard",
    targetMinutes: 25,
    skillId: "sliding-window",
    statement: "Click '✏️ 編輯題目' at the top of this panel to paste any custom LeetCode or interview problem description, examples, and constraints here.",
    examples: [],
    constraints: [],
    signature: `class Solution {\npublic:\n    \n};`
  }
];

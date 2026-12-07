// The states each demo can show. Every outcome here was checked against the real plugin hooks, real CLI builds or
// recorded agent sessions; test/model.test.js pins them.

const PLAIN = /^[A-Za-z0-9._/:=@+,-]+$/;

export const P1_PATHS = {
  ordinary: "/Users/dev/shop",
  space: "/Users/dev/my repo",
  accented: "/Users/dev/répo",
  quote: "/Users/dev/it's mine",
};

// How the actual CLI writes a word into the command it asks the agent to run.
export function cliQuote(word) {
  return PLAIN.test(word) ? word : `'${word.replaceAll("'", "'\\''")}'`;
}

function reportUseWords(path) {
  return [
    "actual",
    "rules",
    "report-use",
    "--claude-session",
    "3f2a9c1e",
    "--turn",
    "1-001f01bc",
    "--repo",
    cliQuote(path),
    "--none",
  ];
}

// lane: "original" (plugin 3.6.0) or "fixed" (3.6.1). Returns how the hook reads each word and its decision.
export function p1Read(lane, path) {
  const words = reportUseWords(path);
  // A backslash or double quote reaches the hook JSON-escaped, and the hook refuses any backslash before reading.
  if (words.some((w) => /[\\"]/.test(w))) {
    return { guard: true, words: words.map((text) => ({ text, state: "skip" })), decision: "none" };
  }
  let stopped = false;
  const read = words.map((text, i) => {
    if (stopped) return { text, state: "skip" };
    if (PLAIN.test(text)) return { text, state: "ok" };
    const quotedPath = /^'[^']*'$/.test(text) && ["--repo", "--rules-dir"].includes(words[i - 1]);
    if (lane === "fixed" && quotedPath) return { text, state: "ok", quoted: true };
    stopped = true;
    return { text, state: "stop" };
  });
  return { guard: false, words: read, decision: stopped ? "none" : "allow" };
}

export const K1_FILES = {
  compliant: { path: "src/math.ts", does: "exports add(a, b)" },
  violating: { path: "src/orders.ts", does: "appends orders to orders.json" },
};

// change: "compliant" or "violating". commit: whether the agent also makes the repository's first commit.
export function k1Check(lane, change, commit) {
  if (lane === "original") {
    return {
      base: commit ? "the new commit" : "none",
      collected: [],
      message: commit ? "found no diff to check" : "could not read the working-tree diff: git read-tree HEAD failed",
      modelCalls: 0,
      result: "unchecked",
    };
  }
  return {
    base: "empty tree",
    collected: [K1_FILES[change].path, "src/app.ts"],
    message: change === "violating" ? "Store orders in Postgres through the repository layer" : "",
    modelCalls: 1,
    result: change === "violating" ? "block" : "pass",
  };
}

export const K4_RULES = [
  {
    id: "R-BD2E7349-001",
    level: "MUST",
    statement: "Code under src/ accesses order storage only through modules in src/repo/.",
    files: "src/**",
  },
  {
    id: "R-BD2E7349-002",
    level: "MUST NOT",
    statement: "Code writes order data to local JSON files.",
    files: "src/**",
  },
  {
    id: "R-1BD8AA38-001",
    level: "MUST NOT",
    statement: "Log statements in src/ include tokens, passwords or API keys.",
    files: "src/**",
  },
];

const K4_TURN1_FILES = ["src/repo/db.ts", "src/repo/orders.ts"];

// What changes in the first rule. Wording is the change used in the recorded live run.
export const K4_CHANGES = {
  none: null,
  wording: {
    field: "statement",
    to: "Order storage code lives in src/storage/. Nothing under src/repo/ may read or write orders.",
  },
  level: { field: "level", to: "SHOULD" },
  files: { field: "files", to: "src/repo/orders.ts" },
};

function governed(glob) {
  return K4_TURN1_FILES.filter((f) => (glob.endsWith("/**") ? f.startsWith(glob.slice(0, -2)) : f === glob));
}

// A clearance from turn 1 is reused when its key still matches. The original key is the diff alone, the fixed key
// adds the level, statement and governed files the judge saw.
function clearanceKey(lane, rule) {
  if (lane === "original") return "diff";
  return ["diff", rule.level, rule.statement, governed(rule.files).join(",")].join("|");
}

export function k4Check(lane, changeKey) {
  const change = K4_CHANGES[changeKey];
  const rows = K4_RULES.map((rule, i) => {
    const now = change && i === 0 ? { ...rule, [change.field]: change.to } : rule;
    const reused = clearanceKey(lane, rule) === clearanceKey(lane, now);
    return { changed: now !== rule, action: reused ? "reuse" : "judge" };
  });
  const rulesSent = rows.filter((r) => r.action === "judge").length;
  return {
    rows,
    rulesSent,
    modelCalls: rulesSent > 0 ? 1 : 0,
  };
}

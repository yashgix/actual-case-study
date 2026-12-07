import { K1_FILES, K4_CHANGES, K4_RULES, P1_PATHS, k1Check, k4Check, p1Read } from "./model.js";

const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

// Runs [delay, fn] steps in order. With reduced motion every step runs at once, so the end state is the same.
function play(viz, steps) {
  (viz.timers ?? []).forEach(clearTimeout);
  if (reduceMotion.matches) {
    steps.forEach(([, fn]) => fn());
    return;
  }
  let at = 0;
  viz.timers = steps.map(([ms, fn]) => setTimeout(fn, (at += ms)));
}

const show = (el) => el && el.classList.add("in");

// reply: the real message, one string per line.
function result(kind, icon, text, ...reply) {
  const r = reply.map((line) => `<span class="reply">${esc(line)}</span>`).join("");
  return `<div class="result rv r-${kind}"><span class="ico" aria-hidden="true">${icon}</span><span>${text}${r}</span></div>`;
}

/* 03 Permission handling */

const P1_LANES = { original: ["Original", "plugin 3.6.0"], fixed: ["With the fix", "plugin 3.6.1"] };
const P1_CHECKS = ["Session id is this session's", "Path is this session's repository", "Repository has rules"];

function p1Result(decision, mode, before) {
  if (decision === "allow") {
    return result("ok", "✓", "<b>Approved</b> without a prompt.", "Recorded that no ADR shaped this turn's change.");
  }
  if (mode === "interactive") {
    return result(
      "wait",
      "?",
      `<b>No decision.</b> Claude Code asks you to approve the report.${before}`,
      "This command requires approval",
      "Do you want to proceed?",
    );
  }
  return result(
    "bad",
    "✕",
    `<b>No decision.</b> Claude Code denies it and the report is lost.${before}`,
    "This command requires approval",
  );
}

function renderP1(viz, form) {
  const path = P1_PATHS[form.elements["p1-path"].value];
  const mode = form.elements["p1-mode"].value;
  const reads = Object.keys(P1_LANES).map((lane) => ({ lane, ...p1Read(lane, path) }));
  const unchanged = reads[0].decision === reads[1].decision && reads[0].decision === "none";
  viz.innerHTML = `<div class="lanes">${reads
    .map(
      (r) => `<div class="lane" data-lane="${r.lane}">
        <div class="lane-h">${P1_LANES[r.lane][0]} <small>${P1_LANES[r.lane][1]}</small></div>
        ${r.guard ? `<p class="guard rv">The CLI writes the quote as <code>'\\''</code>. The hook refuses a backslash before reading.</p>` : ""}
        <div class="words${r.words.some((w) => w.state === "stop" || w.quoted) ? " has-tip" : ""}">${r.words
          .map((w) => `<span class="w">${esc(w.text)}</span>`)
          .join("")}</div>
        <ul class="checks">${P1_CHECKS.map((c) => `<li>${c}</li>`).join("")}</ul>
        ${p1Result(r.decision, mode, unchanged && r.lane === "fixed" ? " As before." : "")}
      </div>`,
    )
    .join("")}</div>`;

  const lanes = $$(".lane", viz);
  const steps = [[60, () => lanes.forEach((l) => show($(".guard", l)))]];
  reads[0].words.forEach((_, i) =>
    steps.push([
      110,
      () =>
        reads.forEach((r, li) => {
          const w = r.words[i];
          const el = $$(".w", lanes[li])[i];
          el.classList.add(w.state);
          if (w.quoted) el.classList.add("q");
          if (w.state === "stop") el.insertAdjacentHTML("beforeend", '<span class="tip">quoted: not read</span>');
          if (w.quoted) el.insertAdjacentHTML("beforeend", '<span class="tip">one quoted path</span>');
        }),
    ]),
  );
  P1_CHECKS.forEach((_, i) =>
    steps.push([
      i ? 160 : 260,
      () => reads.forEach((r, li) => $$(".checks li", lanes[li])[i].classList.add(r.decision === "allow" ? "y" : "n")),
    ]),
  );
  steps.push([260, () => lanes.forEach((l) => show($(".result", l)))]);
  return steps;
}

/* 01 New repository checks */

const calls = (n) => `${n} model call${n === 1 ? "" : "s"}`;

function k1Lane(lane, check, commit) {
  const isFixed = lane === "fixed";
  const outcome = isFixed
    ? check.result === "block"
      ? result(
          "bad",
          "✕",
          `<b>Blocked.</b> The agent is told which decision it broke and continues the turn.${commit ? " The commit stays." : ""} First check: ${calls(check.modelCalls)}.`,
          `Your changes break an architecture decision: "${check.message}"`,
        )
      : result("ok", "✓", `<b>Passes.</b> First check: ${calls(check.modelCalls)}.`)
    : result(
        "off",
        "◌",
        `<b>Not checked.</b> ${calls(check.modelCalls)}. The turn ends as if nothing happened.`,
        `impl-check ${check.message}`,
      );
  return `<div class="lane" data-lane="${lane}">
    <div class="lane-h">${isFixed ? "With the fix" : "Original"} <small>${isFixed ? "#1075" : "0.20.1"}</small></div>
    <div class="rowk"><span>Compare with</span><span class="base rv ${isFixed ? "tree" : ""}" data-end="${check.base}"><i></i><b>${isFixed ? check.base : "nothing recorded"}</b></span></div>
    <div class="rowk"><span>Changes found</span><span class="bucket">${
      isFixed
        ? check.collected
            .map((f, i) =>
              i
                ? `<span class="file old" title="Already in the folder before the first commit">${f}</span>`
                : `<span class="file">${f}</span>`,
            )
            .join("")
        : `<span class="note rv">${commit ? "none: the new commit matches the files" : "none: the diff cannot be read"}</span>`
    }</span></div>
    ${outcome}
  </div>`;
}

function renderK1(viz, form) {
  const change = form.elements["k1-change"].value;
  const commit = form.elements["k1-commit"].value === "yes";
  const file = K1_FILES[change];
  const events = [
    ["<code>git init</code>", "no commit yet"],
    ["Turn starts", "prompt sent"],
    [`<code>${file.path}</code>`, file.does],
    ["<code>git commit</code>", commit ? "the first commit" : "skipped"],
    ["Turn ends", "changes checked"],
  ];
  viz.innerHTML = `<ol class="git">${events
    .map(
      ([a, b], i) =>
        `<li class="${i === 3 ? "commit" : ""}"><span class="node"></span>${a}<span class="note">${b}</span></li>`,
    )
    .join("")}</ol>
    <div class="lanes cols">${["original", "fixed"].map((l) => k1Lane(l, k1Check(l, change, commit), commit)).join("")}</div>`;

  const nodes = $$(".git li", viz);
  const lanes = $$(".lane", viz);
  const steps = nodes.map((li, i) => [i ? 300 : 60, () => li.classList.add(i === 3 && !commit ? "off" : "on")]);
  steps.splice(2, 0, [0, () => lanes.forEach((l) => show($(".base", l)))]);
  if (commit) {
    steps.push([
      120,
      () => {
        const base = $(".base", lanes[0]);
        base.classList.add("commit");
        $("b", base).textContent = base.dataset.end;
      },
    ]);
  }
  steps.push([220, () => show($(".note.rv", lanes[0]))]);
  $$(".file", lanes[1]).forEach((f) => steps.push([160, () => show(f)]));
  steps.push([300, () => lanes.forEach((l) => show($(".result", l)))]);
  return steps;
}

/* 02 Rule changes */

const KEY_PARTS = { level: "level", statement: "wording", files: "files" };

function k4Rule(rule, change) {
  const field = (name, text) =>
    change?.field === name
      ? `<span class="was">${esc(text)}</span><span class="chg rv">${esc(change.to)}</span>`
      : esc(text);
  return `<div><span class="lv">${field("level", rule.level)}</span><span class="st">${field("statement", rule.statement)}</span>
    <span class="fl">${rule.id} · ${field("files", rule.files)}</span></div>`;
}

function k4Cell(lane, row, change) {
  const parts = lane === "original" ? ["diff"] : ["diff", "level", "wording", "files"];
  const hit = row.changed && lane === "fixed" ? KEY_PARTS[change.field] : null;
  const act =
    row.action === "judge"
      ? ["judge", "Checked again"]
      : row.changed
        ? ["stale", "Old pass reused"]
        : ["reuse", "Pass reused"];
  return `<div class="cell" data-label="${lane === "original" ? "Original" : "With the fix"}">
    <span class="key" title="What the stored pass is keyed on">${parts.map((p) => `<b data-hit="${p === hit}">${p}</b>`).join("")}</span>
    <span class="act rv ${act[0]}">${act[1]}</span></div>`;
}

function renderK4(viz, form) {
  const changeKey = form.elements["k4-change"].value;
  const change = K4_CHANGES[changeKey];
  const checks = { original: k4Check("original", changeKey), fixed: k4Check("fixed", changeKey) };
  viz.innerHTML = `<div class="rules">
      <div class="hd"><span>Rules cleared in turn 1</span><span>Original</span><span>With the fix</span></div>
      ${K4_RULES.map(
        (rule, i) => `<div class="rule">${k4Rule(rule, i === 0 ? change : null)}
          ${k4Cell("original", checks.original.rows[i], change)}${k4Cell("fixed", checks.fixed.rows[i], change)}</div>`,
      ).join("")}
    </div>
    <div class="tally">${["original", "fixed"]
      .map(
        (
          l,
        ) => `<div class="lane" data-lane="${l}"><div class="lane-h">${l === "original" ? "Original" : "With the fix"} <small>this check</small></div>
        <div class="pair rv"><div><span>Rules sent to the model</span><span class="num">${checks[l].rulesSent} <small>of 3</small></span></div>
        <div><span>Model calls</span><span class="num">${checks[l].modelCalls}</span></div></div></div>`,
      )
      .join("")}</div>
    <p class="note cmp">For comparison, turn 1 sent all 3 rules in 1 model call.</p>
    <div class="run">
      <h3>Recorded live run · Claude Code, real judge, with the fix</h3>
      <ol>
        <li><b>Turn 1</b>3 rules in 1 model call. All pass.</li>
        <li><b>Turn 2</b>Nothing changed. 0 model calls.</li>
        <li><b>Rule 1 reworded</b>Committed: order storage moves to <code>src/storage/</code>.</li>
        <li class="hit"><b>Turn 3</b>First check: only rule 1, in 1 model call. Blocked.</li>
      </ol>
      <p class="after">The agent changed nothing and asked the user what to do. Each later stop checked rule 1 again, one rule per call. Turn 3 made 4 model calls in all, blocked 3 times, then Actual stopped blocking at its round limit and named the rule. On the original build, turn 3 made no model call and ended unchecked.</p>
    </div>`;

  const steps = [[80, () => $$(".chg", viz).forEach(show)]];
  steps.push([360, () => $$('.key b[data-hit="true"]', viz).forEach((b) => b.classList.add("x"))]);
  steps.push([320, () => $$(".act", viz).forEach(show)]);
  steps.push([260, () => $$(".pair", viz).forEach(show)]);
  return steps;
}

/* wiring */

const RENDER = { k1: renderK1, k4: renderK4, p1: renderP1 };

// One persistent live region per demo, so screen readers hear each outcome once it is shown.
function spoken(el) {
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const parts = [];
  while (walk.nextNode()) {
    if (!walk.currentNode.parentElement.closest("[aria-hidden]")) parts.push(walk.currentNode.textContent.trim());
  }
  return parts.filter(Boolean).join(" ");
}

function announce(demo) {
  const lanes = $$(".lane", $(".viz", demo)).filter((l) => $(".result, .pair", l));
  $(".announce", demo).textContent = lanes
    .map((l) => `${$(".lane-h", l).firstChild.textContent.trim()}: ${spoken($(".result, .pair", l))}`)
    .join(" ");
}

function run(id) {
  const demo = $(`#demo-${id}`);
  const viz = $(".viz", demo);
  const steps = RENDER[id](viz, $("form", demo));
  steps.push([0, () => announce(demo)]);
  play(viz, steps);
}

function selectTab(tabs, tab) {
  tabs.forEach((t) => {
    const on = t === tab;
    t.setAttribute("aria-selected", on);
    t.tabIndex = on ? 0 : -1;
    $(`#${t.getAttribute("aria-controls")}`).hidden = !on;
  });
}

function tablist(list, onSelect) {
  const tabs = $$('[role="tab"]', list);
  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => onSelect(tab));
    tab.addEventListener("keydown", (e) => {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      const next = tabs[(i + step + tabs.length) % tabs.length];
      next.focus();
      onSelect(next);
    });
  });
  return tabs;
}

const pageTabs = tablist($(".tabs"), (tab) => {
  selectTab(pageTabs, tab);
  scrollTo(0, 0);
  if (tab.id === "tab-overview") moveCursor($('.turn [aria-selected="true"]'));
  history.replaceState(null, "", tab.id === "tab-details" ? "#details" : location.pathname);
});
if (location.hash === "#details") selectTab(pageTabs, $("#tab-details"));

// Puts the dot on the turn line above the selected fix.
function moveCursor(tab) {
  const rail = $(".rail").getBoundingClientRect();
  const box = tab.getBoundingClientRect();
  const at = Math.min(Math.max(box.left + box.width / 2 - rail.left, 0), rail.width);
  $(".cursor").style.setProperty("--at", `${at}px`);
}

const picks = tablist($(".turn"), (tab) => {
  selectTab(picks, tab);
  const id = tab.id.replace("pick-", "");
  moveCursor(tab);
  run(id);
});

for (const id of Object.keys(RENDER)) {
  const demo = $(`#demo-${id}`);
  $("form", demo).addEventListener("change", (e) => {
    if (e.target.name.endsWith("-focus")) demo.dataset.focus = e.target.value;
    else run(id);
  });
  $("form", demo).addEventListener("submit", (e) => e.preventDefault());
  $(".replay", demo).addEventListener("click", () => run(id));
}
run("k1");
moveCursor($("#pick-k1"));
addEventListener("resize", () => moveCursor($('.turn [aria-selected="true"]')));

$(".theme").addEventListener("click", () => {
  const dark = getComputedStyle(document.documentElement).colorScheme === "dark";
  document.documentElement.dataset.theme = dark ? "light" : "dark";
  localStorage.setItem("theme", document.documentElement.dataset.theme);
});

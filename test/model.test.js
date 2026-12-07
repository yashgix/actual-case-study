import assert from "node:assert/strict";
import test from "node:test";
import { P1_PATHS, cliQuote, k1Check, k4Check, p1Read } from "../assets/model.js";

// Decisions of the real report-use-allow.sh on main (a88eeea) and on the fix, for the command the CLI writes.
const HOOK_DECISIONS = {
  ordinary: { original: "allow", fixed: "allow" },
  space: { original: "none", fixed: "allow" },
  accented: { original: "none", fixed: "allow" },
  quote: { original: "none", fixed: "none" },
};

test("P1 decisions match the real hooks", () => {
  for (const [key, expected] of Object.entries(HOOK_DECISIONS)) {
    for (const lane of ["original", "fixed"]) {
      assert.equal(p1Read(lane, P1_PATHS[key]).decision, expected[lane], `${key} ${lane}`);
    }
  }
});

test("P1 quotes paths the way the CLI does", () => {
  assert.equal(cliQuote("/Users/dev/shop"), "/Users/dev/shop");
  assert.equal(cliQuote("/Users/dev/my repo"), "'/Users/dev/my repo'");
  assert.equal(cliQuote("/Users/dev/it's mine"), "'/Users/dev/it'\\''s mine'");
});

test("P1 original stops at the quoted path, the fix reads it as one word", () => {
  const original = p1Read("original", P1_PATHS.space).words;
  const fixed = p1Read("fixed", P1_PATHS.space).words;
  assert.equal(original.find((w) => w.state === "stop").text, "'/Users/dev/my repo'");
  assert.equal(original.at(-1).state, "skip");
  assert.ok(fixed.every((w) => w.state === "ok"));
  assert.ok(p1Read("fixed", P1_PATHS.quote).guard);
  assert.equal(p1Read("fixed", '/Users/dev/say "hi"').decision, "none");
});

test("K1 original never checks a new repository, the fix does", () => {
  for (const change of ["compliant", "violating"]) {
    for (const commit of [false, true]) {
      assert.equal(k1Check("original", change, commit).modelCalls, 0);
      assert.equal(k1Check("fixed", change, commit).base, "empty tree");
    }
  }
  assert.equal(k1Check("fixed", "violating", true).result, "block");
  assert.equal(k1Check("fixed", "compliant", false).result, "pass");
  assert.match(k1Check("original", "violating", true).message, /no diff/);
});

test("K4 judges only the changed rule again, and nothing when nothing changed", () => {
  for (const change of ["wording", "level", "files"]) {
    const fixed = k4Check("fixed", change);
    assert.deepEqual(
      fixed.rows.map((r) => r.action),
      ["judge", "reuse", "reuse"],
      change,
    );
    assert.equal(fixed.rulesSent, 1);
    assert.equal(fixed.modelCalls, 1);
    const original = k4Check("original", change);
    assert.equal(original.rulesSent, 0);
    assert.ok(original.rows[0].changed && original.rows[0].action === "reuse");
  }
  for (const lane of ["original", "fixed"]) {
    const none = k4Check(lane, "none");
    assert.equal(none.modelCalls, 0);
    assert.ok(none.rows.every((r) => r.action === "reuse"));
  }
});

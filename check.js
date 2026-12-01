const Module = require("module"), fs = require("fs"), path = require("path"), assert = require("assert");
const orig = Module._load; Module._load = (r, ...a) => r === "obsidian" ? { Plugin: class {}, ItemView: class {}, debounce: (f) => f } : orig(r, ...a);
// Self-check: every note gets one blossom and nothing leaves the frame.
// Run: node check.js [path/to/vault]   (with no vault, it uses 5 made-up notes per branch)
const { layout, BRANCHES } = require("./main.js");
const vault = process.argv[2] && path.resolve(process.argv[2]);

function branchOf(f, tags) {
  const top = f.split("/")[0], isTopic = top === "Topics", base = path.basename(f, ".md");
  const b = BRANCHES.findIndex(x => (isTopic && x.topics.includes(base)) || (!isTopic && (x.tags.some(t => tags.includes(t)) || (x.folders || []).includes(top))));
  return b < 0 ? BRANCHES.length - 1 : b;
}

let items;
if (vault) {
  const files = [];
  (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (e.name.startsWith(".")) continue; const p = path.join(d, e.name);
    e.isDirectory() ? walk(p) : p.endsWith(".md") && files.push(path.relative(vault, p)); } })(vault);
  items = files.filter(f => !f.startsWith("Templates/")).map(f => {
    const m = fs.readFileSync(path.join(vault, f), "utf8").match(/^tags:\s*\[(.*)\]/m);
    return { path: f, branch: branchOf(f, m ? m[1].split(",").map(s => s.trim()) : []), home: f === "Home.md" };
  });
} else {
  items = BRANCHES.flatMap((b, i) => Array.from({ length: 5 }, (_, k) => ({ path: `Notes/${b.name} ${k}.md`, branch: i, home: false })));
  assert.strictEqual(branchOf("Notes/x.md", ["side-project", "programming"]), 0, "first matching branch wins");
  assert.strictEqual(branchOf("Notes/x.md", ["unknown"]), BRANCHES.length - 1, "unmatched notes go to Other");
}

function check(list, label) { const s = layout(list), real = s.blossoms.filter(b => b.path);
  assert.strictEqual(real.length, list.filter(i => !i.home).length, "every note except Home gets a blossom");
  assert.strictEqual(new Set(real.map(b => b.path)).size, real.length, "no duplicates");
  const off = real.filter(b => b.x < 0 || b.x > 760 || b.y < 0 || b.y > 900).length;
  assert.strictEqual(off, 0, "no blossom leaves the frame");
  console.log(`${label}: ${real.length} note blossoms (+${s.blossoms.length - real.length} decorative), off-frame: ${off}`); }
check(items, vault ? "vault" : "sample notes");
check(items.concat(Array.from({ length: 150 }, (_, i) => ({ path: `Chats/new ${i}.md`, branch: i % BRANCHES.length, home: false }))), "with 150 more notes");

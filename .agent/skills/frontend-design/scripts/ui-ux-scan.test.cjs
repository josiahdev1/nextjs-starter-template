const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const test = require("node:test");
const { scanTarget } = require("./ui-ux-scan.cjs");

const cliPath = path.join(__dirname, "ui-ux-scan.cjs");

function withFixture(files, fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ui-ux-scan-"));
  try {
    for (const [rel, content] of Object.entries(files)) {
      const full = path.join(dir, rel);
      fs.mkdirSync(path.dirname(full), { recursive: true });
      fs.writeFileSync(full, content, "utf8");
    }
    return fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function ruleIds(report) {
  return new Set(report.candidates.map((c) => c.ruleId));
}

const RULE_CASES = [
  {
    id: "UX-A11Y-01",
    bad: { "a.tsx": `<img src="/logo.png" width={40} height={40} />` },
    good: { "a.tsx": `<img src="/logo.png" alt="" width={40} height={40} />` },
  },
  {
    id: "UX-A11Y-02",
    bad: { "a.tsx": `<button><SearchIcon /></button>` },
    good: { "a.tsx": `<button aria-label="Search"><SearchIcon /></button>` },
  },
  {
    id: "UX-A11Y-03",
    bad: { "a.tsx": `<div onClick={open}>Open</div>` },
    good: { "a.tsx": `<div role="button" tabIndex={0} onClick={open} onKeyDown={onKey}>Open</div>` },
  },
  {
    id: "UX-A11Y-04",
    bad: { "a.css": `button:focus { outline: none; }` },
    good: { "a.css": `button:focus { outline: none; } button:focus-visible { box-shadow: 0 0 0 2px blue; }` },
  },
  {
    id: "UX-A11Y-05",
    bad: { "a.tsx": `<input type="email" placeholder="Email" />` },
    good: { "a.tsx": `<label htmlFor="email">Email</label><input id="email" type="email" />` },
  },
  {
    id: "UX-A11Y-06",
    bad: { "index.html": `<html lang="en"><head><meta name="viewport" content="width=device-width, user-scalable=no" /></head></html>` },
    good: { "index.html": `<html lang="en"><head><meta name="viewport" content="width=device-width, initial-scale=1" /></head></html>` },
  },
  {
    id: "UX-A11Y-07",
    bad: { "index.html": `<html><head><meta name="viewport" content="width=device-width, initial-scale=1" /></head></html>` },
    good: { "index.html": `<html lang="en"><head><meta name="viewport" content="width=device-width, initial-scale=1" /></head></html>` },
  },
  {
    id: "UX-A11Y-08",
    bad: { "a.tsx": `<button tabIndex={2}>Next</button>` },
    good: { "a.tsx": `<button tabIndex={0}>Next</button>` },
  },
  {
    id: "UX-A11Y-09",
    bad: { "a.tsx": `<a href="#">Action</a>` },
    good: { "a.tsx": `<a href="/settings">Settings</a>` },
  },
  {
    id: "UX-A11Y-10",
    bad: { "a.tsx": `<video autoPlay src="/demo.mp4" />` },
    good: { "a.tsx": `<video autoPlay muted controls src="/demo.mp4" />` },
  },
  {
    id: "UX-RESP-01",
    bad: { "a.tsx": `<div className="h-screen">Hero</div>` },
    good: { "a.tsx": `<div className="min-h-dvh">Hero</div>` },
  },
  {
    id: "UX-RESP-02",
    bad: { "a.tsx": `<div className="w-[480px]">Box</div>` },
    good: { "a.tsx": `<div className="w-[480px] max-w-full">Box</div>` },
  },
  {
    id: "UX-RESP-03",
    bad: { "a.tsx": `<span className="text-[10px]">Tiny</span>` },
    good: { "a.tsx": `<span className="text-xs">Readable</span>` },
  },
  {
    id: "UX-RESP-04",
    bad: { "a.tsx": `<button className="size-5" aria-label="Close"><XIcon /></button>` },
    good: { "a.tsx": `<button className="size-11" aria-label="Close"><XIcon /></button>` },
  },
  {
    id: "UX-RESP-05",
    bad: { "index.html": `<html lang="en"><head><title>App</title></head></html>` },
    good: { "index.html": `<html lang="en"><head><meta name="viewport" content="width=device-width, initial-scale=1" /></head></html>` },
  },
  {
    id: "UX-CLS-01",
    bad: { "a.tsx": `<img src="/hero.jpg" alt="Hero" />` },
    good: { "a.tsx": `<img src="/hero.jpg" alt="Hero" width={800} height={400} />` },
  },
  {
    id: "UX-THEME-01",
    bad: { "a.tsx": `<div className="bg-[#123456]">Card</div>` },
    good: { "a.tsx": `<div className="bg-card">Card</div>` },
  },
  {
    id: "UX-MOTION-01",
    bad: { "a.css": `@keyframes fade { from { opacity: 0; } to { opacity: 1; } }` },
    good: { "a.css": `@keyframes fade { from { opacity: 0; } to { opacity: 1; } } @media (prefers-reduced-motion: reduce) { * { animation: none; } }` },
  },
  {
    id: "UX-MOB-01",
    bad: { "a.tsx": `import { Pressable, SafeAreaView } from "react-native";\nexport const A = () => <SafeAreaView><Pressable onPress={fn}><Icon /></Pressable></SafeAreaView>;` },
    good: { "a.tsx": `import { Pressable, SafeAreaView } from "react-native";\nexport const A = () => <SafeAreaView><Pressable accessibilityLabel="Close" accessibilityRole="button" onPress={fn}><Icon /></Pressable></SafeAreaView>;` },
  },
  {
    id: "UX-MOB-02",
    bad: { "a.tsx": `<Text allowFontScaling={false}>Hi</Text>` },
    good: { "a.tsx": `<Text allowFontScaling={true}>Hi</Text>` },
  },
  {
    id: "UX-MOB-03",
    bad: { "a.tsx": `import { ScrollView, SafeAreaView } from "react-native";\nexport const L = () => <SafeAreaView><ScrollView>{items.map(i => <Row key={i} />)}</ScrollView></SafeAreaView>;` },
    good: { "a.tsx": `import { FlatList, SafeAreaView } from "react-native";\nexport const L = () => <SafeAreaView><FlatList data={items} renderItem={render} /></SafeAreaView>;` },
  },
  {
    id: "UX-MOB-04",
    bad: { "a.tsx": `import { View, Text } from "react-native";\nexport const S = () => <View><Text>Home</Text></View>;` },
    good: { "a.tsx": `import { SafeAreaView, Text } from "react-native";\nexport const S = () => <SafeAreaView><Text>Home</Text></SafeAreaView>;` },
  },
  {
    id: "UX-MOB-05",
    bad: { "a.dart": `Widget build() => IconButton(icon: Icon(Icons.add), onPressed: fn);` },
    good: { "a.dart": `Widget build() => IconButton(icon: Icon(Icons.add), tooltip: 'Add item', onPressed: fn);` },
  },
];

for (const tc of RULE_CASES) {
  test(`${tc.id} fires on bad sample and stays silent on good sample`, () => {
    withFixture(tc.bad, (dir) => {
      const ids = ruleIds(scanTarget(dir));
      assert.equal(ids.has(tc.id), true, `Expected ${tc.id} to fire on bad fixture`);
    });
    withFixture(tc.good, (dir) => {
      const ids = ruleIds(scanTarget(dir));
      assert.equal(ids.has(tc.id), false, `Expected ${tc.id} NOT to fire on good fixture`);
    });
  });
}

test("default CLI run prints text to stdout and creates NO files", () => {
  withFixture({ "a.tsx": `<img src="/x.png" />` }, (dir) => {
    const before = fs.readdirSync(dir).sort();
    const res = spawnSync(process.execPath, [cliPath, dir], { encoding: "utf8" });
    assert.equal(res.status, 0, res.stderr);
    assert.match(res.stdout, /UX-A11Y-01/);
    assert.deepEqual(fs.readdirSync(dir).sort(), before);
  });
});

test("--out refuses paths outside docs/reports/UI_UX_AUDIT_REPORT.md and refuses when .gitignore is missing docs/reports/", () => {
  withFixture({ "a.tsx": `<img src="/x.png" />` }, (dir) => {
    const badOut = path.join(dir, "other.md");
    const r1 = spawnSync(process.execPath, [cliPath, dir, "--format", "md", "--out", badOut], { encoding: "utf8" });
    assert.notEqual(r1.status, 0);
    assert.match(r1.stderr, /Refused --out/);
    assert.equal(fs.existsSync(badOut), false);

    const reportPath = path.join(dir, "docs", "reports", "UI_UX_AUDIT_REPORT.md");
    const r2 = spawnSync(process.execPath, [cliPath, dir, "--format", "md", "--out", reportPath], { encoding: "utf8" });
    assert.notEqual(r2.status, 0);
    assert.match(r2.stderr, /\.gitignore/);
    assert.equal(fs.existsSync(reportPath), false);

    fs.writeFileSync(path.join(dir, ".gitignore"), "docs/reports/\n", "utf8");
    const r3 = spawnSync(process.execPath, [cliPath, dir, "--format", "md", "--out", reportPath], { encoding: "utf8" });
    assert.equal(r3.status, 0, r3.stderr);
    assert.equal(fs.existsSync(reportPath), true);
  });
});

test("--fail-on exits with code 2 when severity threshold is met", () => {
  withFixture({ "a.tsx": `<button><SearchIcon /></button>` }, (dir) => {
    const res = spawnSync(process.execPath, [cliPath, dir, "--format", "json", "--fail-on", "high"], { encoding: "utf8" });
    assert.equal(res.status, 2);
    const parsed = JSON.parse(res.stdout);
    assert.equal(parsed.totalCandidates >= 1, true);
  });
});

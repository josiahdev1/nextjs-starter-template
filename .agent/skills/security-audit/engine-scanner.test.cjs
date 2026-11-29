const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const test = require("node:test");

const scannerPath = path.join(__dirname, "engine-scanner.cjs");

test("default run is strictly read-only and creates no files in the target directory", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "engine-scanner-ro-"));
  try {
    fs.writeFileSync(
      path.join(tmpDir, "package.json"),
      JSON.stringify({ dependencies: { express: "^4.19.0" } }, null, 2),
      "utf8"
    );
    fs.mkdirSync(path.join(tmpDir, "src"), { recursive: true });
    fs.writeFileSync(
      path.join(tmpDir, "src", "users.js"),
      "const rows = sequelize.query('SELECT * FROM users WHERE id=' + id);\n",
      "utf8"
    );

    const beforeFiles = fs.readdirSync(tmpDir).sort();
    const res = spawnSync(process.execPath, [scannerPath, tmpDir], { encoding: "utf8" });

    assert.equal(res.status, 0, res.stderr || res.stdout);
    assert.match(res.stdout, /Read-only mode \(default\): no files were written/i);
    assert.match(res.stdout, /Potential Unsafe Raw SQL/);
    assert.doesNotMatch(res.stdout, /Migrate to typed Supabase/i);

    const afterFiles = fs.readdirSync(tmpDir).sort();
    assert.deepEqual(afterFiles, beforeFiles, "Default run must not create any files in targetDir");
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("never prints secret values when reporting a SUPABASE_SERVICE_ROLE_KEY hotspot", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "engine-scanner-secret-"));
  const secretValue = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.FAKE_SECRET_DO_NOT_PRINT_99999";
  try {
    fs.mkdirSync(path.join(tmpDir, "components"), { recursive: true });
    fs.writeFileSync(
      path.join(tmpDir, "components", "leak.tsx"),
      `const SUPABASE_SERVICE_ROLE_KEY = "${secretValue}";\n`,
      "utf8"
    );

    const res = spawnSync(process.execPath, [scannerPath, tmpDir], { encoding: "utf8" });
    assert.equal(res.status, 0, res.stderr || res.stdout);
    assert.match(res.stdout, /Service-Role Key Quarantine Candidate/);
    assert.match(res.stdout, /components\/leak\.tsx/);
    assert.equal(res.stdout.includes(secretValue), false, "Scanner must never print secret values");
    assert.equal(res.stderr.includes(secretValue), false, "Scanner must never print secret values to stderr");
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("--generate-blueprint writes assessment only for non-Next/Supabase stacks and avoids Supabase migration directives", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "engine-scanner-bp-"));
  try {
    fs.writeFileSync(
      path.join(tmpDir, "composer.json"),
      JSON.stringify({ require: { "laravel/framework": "^11.0" } }, null, 2),
      "utf8"
    );

    const res = spawnSync(process.execPath, [scannerPath, tmpDir, "--generate-blueprint"], { encoding: "utf8" });
    assert.equal(res.status, 0, res.stderr || res.stdout);
    assert.equal(fs.existsSync(path.join(tmpDir, "TARGET_CODEBASE_ASSESSMENT.md")), true);
    assert.equal(fs.existsSync(path.join(tmpDir, "GENERATED_MIGRATION_BLUEPRINT.md")), false);

    const assessment = fs.readFileSync(path.join(tmpDir, "TARGET_CODEBASE_ASSESSMENT.md"), "utf8");
    assert.doesNotMatch(assessment, /Next Action Directive/i);
    assert.doesNotMatch(assessment, /Migrate to typed Supabase/i);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

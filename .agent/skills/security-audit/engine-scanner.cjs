#!/usr/bin/env node

/**
 * Multi-Stack Codebase Scanner (Read-Only by Default)
 *
 * Static analysis only:
 *   - Never executes target project code.
 *   - Never makes network calls.
 *   - Never prints secret values (reports only file paths and hotspot categories).
 *   - Creates NO files by default (prints summary to stdout).
 *
 * Usage:
 *   node security-audit/engine-scanner.cjs [path-to-target-project]
 *   node security-audit/engine-scanner.cjs [path-to-target-project] --generate-blueprint
 *
 * Options:
 *   --generate-blueprint  Opt-in flag to write TARGET_CODEBASE_ASSESSMENT.md and
 *                         GENERATED_MIGRATION_BLUEPRINT.md into the target directory.
 */

const fs = require("node:fs");
const path = require("node:path");

const useColor = process.stdout.isTTY && !process.env.NO_COLOR;
const color = {
  reset: (text) => (useColor ? `\x1b[0m${text}\x1b[0m` : text),
  bold: (text) => (useColor ? `\x1b[1m${text}\x1b[0m` : text),
  green: (text) => (useColor ? `\x1b[32m${text}\x1b[0m` : text),
  red: (text) => (useColor ? `\x1b[31m${text}\x1b[0m` : text),
  yellow: (text) => (useColor ? `\x1b[33m${text}\x1b[0m` : text),
  cyan: (text) => (useColor ? `\x1b[36m${text}\x1b[0m` : text),
  dim: (text) => (useColor ? `\x1b[2m${text}\x1b[0m` : text),
};

// 1. Resolve Target Project Directory & Flags (read-only by default)
const cliArgs = process.argv.slice(2);
const generateBlueprint = cliArgs.includes("--generate-blueprint");
const rawTarget = cliArgs.find((a) => !a.startsWith("-")) || ".";
const targetDir = path.resolve(process.cwd(), rawTarget);

console.log(color.bold(color.cyan("================================================================================")));
console.log(color.bold(color.cyan("   CODEBASE STACK & HOTSPOT SCANNER (READ-ONLY BY DEFAULT)")));
console.log(color.bold(color.cyan("================================================================================")));
console.log(`${color.dim("Scanner Location:")} ${__dirname}`);
console.log(`${color.dim("Target Codebase :")} ${targetDir}`);
console.log(`${color.dim("Mode            :")} ${generateBlueprint ? "Generate Blueprint (--generate-blueprint)" : "Read-Only (stdout only)"}`);
console.log();

if (!fs.existsSync(targetDir)) {
  console.error(color.red(`Error: Target directory does not exist: ${targetDir}`));
  process.exit(1);
}

// 2. Stack Detection Engine
const stack = {
  frameworks: [],
  languages: [],
  databases: [],
  authMethods: [],
  models: [],
  vulnerabilities: [],
};

function hasFile(relPath) {
  return fs.existsSync(path.join(targetDir, relPath));
}

function readJsonFile(relPath) {
  try {
    return JSON.parse(fs.readFileSync(path.join(targetDir, relPath), "utf8"));
  } catch {
    return null;
  }
}

function readTextFile(relPath) {
  try {
    return fs.readFileSync(path.join(targetDir, relPath), "utf8");
  } catch {
    return null;
  }
}

// Check PHP / Laravel
if (hasFile("artisan") || hasFile("composer.json")) {
  stack.languages.push("PHP");
  const composer = readJsonFile("composer.json");
  if (composer && composer.require) {
    if (composer.require["laravel/framework"]) stack.frameworks.push("Laravel " + composer.require["laravel/framework"]);
    if (composer.require["symfony/framework-bundle"]) stack.frameworks.push("Symfony");
  } else {
    stack.frameworks.push("PHP");
  }
}

// Check Python / Django / Flask / FastAPI
if (hasFile("manage.py") || hasFile("wsgi.py") || hasFile("requirements.txt") || hasFile("pyproject.toml") || hasFile("Pipfile")) {
  stack.languages.push("Python");
  const reqs = `${readTextFile("requirements.txt") || ""}\n${readTextFile("pyproject.toml") || ""}`.toLowerCase();
  if (hasFile("manage.py") || reqs.includes("django")) stack.frameworks.push("Django");
  if (reqs.includes("flask")) stack.frameworks.push("Flask");
  if (reqs.includes("fastapi")) stack.frameworks.push("FastAPI");
}

// Check Flutter
if (hasFile("pubspec.yaml")) {
  stack.languages.push("Dart");
  const pubspec = readTextFile("pubspec.yaml") || "";
  if (pubspec.includes("flutter:")) stack.frameworks.push("Flutter");
}

// Check Node.js / JavaScript / TypeScript
let hasNext = false;
let hasSupabase = hasFile("supabase/config.toml");

if (hasFile("package.json")) {
  const pkg = readJsonFile("package.json");
  const allDeps = Object.assign({}, pkg?.dependencies, pkg?.devDependencies);

  if (allDeps.typescript) stack.languages.push("TypeScript");
  else stack.languages.push("JavaScript");

  if (allDeps.next) {
    hasNext = true;
    stack.frameworks.push(`Next.js (${allDeps.next})`);
  }
  if (allDeps.vue || allDeps.nuxt) stack.frameworks.push(allDeps.nuxt ? "Nuxt / Vue" : "Vue");
  if (allDeps.svelte) stack.frameworks.push("Svelte");
  if (allDeps.express) stack.frameworks.push("Express.js");
  if (allDeps.fastify) stack.frameworks.push("Fastify");
  if (allDeps["@nestjs/core"]) stack.frameworks.push("NestJS");
  if (allDeps.expo) stack.frameworks.push("Expo");
  if (allDeps["react-native"]) stack.frameworks.push("React Native");
  if (allDeps.react && !allDeps.next && !allDeps["react-native"]) stack.frameworks.push("React");

  if (allDeps.prisma || allDeps["@prisma/client"]) stack.databases.push("Prisma ORM");
  if (allDeps.typeorm) stack.databases.push("TypeORM");
  if (allDeps.sequelize) stack.databases.push("Sequelize");
  if (allDeps.mongoose) stack.databases.push("Mongoose (MongoDB)");
  if (allDeps["drizzle-orm"] || allDeps.drizzle) stack.databases.push("Drizzle ORM");
  if (allDeps["@supabase/supabase-js"] || allDeps["@supabase/ssr"]) {
    hasSupabase = true;
    stack.databases.push("Supabase");
  }

  if (allDeps["next-auth"]) stack.authMethods.push("NextAuth / Auth.js");
  if (allDeps.passport) stack.authMethods.push("Passport.js");
  if (allDeps["@clerk/nextjs"]) stack.authMethods.push("Clerk");
}

const isNextSupabaseStack = hasNext && hasSupabase;

// 3. Scan for Entity Models
console.log(color.bold("Step 1: Discovering Entity Models and Schemas..."));

function discoverModels() {
  const modelPaths = [
    "app/Models",
    "src/models",
    "models",
    "src/entities",
    "prisma/schema.prisma",
  ];

  for (const mPath of modelPaths) {
    const full = path.join(targetDir, mPath);
    if (fs.existsSync(full)) {
      if (fs.statSync(full).isDirectory()) {
        const files = fs.readdirSync(full);
        for (const file of files) {
          if (/\.(php|ts|js|py)$/i.test(file)) {
            const modelName = path.basename(file, path.extname(file));
            stack.models.push({ name: modelName, file: path.join(mPath, file) });
          }
        }
      } else if (path.basename(mPath) === "schema.prisma" || mPath.endsWith(".prisma")) {
        const content = readTextFile(mPath) || "";
        const matches = content.matchAll(/model\s+(\w+)\s+\{/g);
        for (const match of matches) {
          stack.models.push({ name: match[1], file: mPath });
        }
      }
    }
  }
}

discoverModels();
console.log(`  ${color.green("✔")} Discovered ${stack.models.length} entity models in target.`);

// 4. Scan for Security Hotspots (static, never prints secret values)
console.log(color.bold("Step 2: Scanning Static Security Hotspots..."));

function auditHotspots() {
  const walkDirs = ["app", "src", "routes", "controllers", "pages", "components"];
  let checkedFiles = 0;

  function walk(current) {
    if (!fs.existsSync(current)) return;
    const entries = fs.readdirSync(current, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) {
        if (!["node_modules", ".git", ".next", "vendor", "dist", "build"].includes(entry.name)) {
          walk(full);
        }
      } else if (entry.isFile() && /\.(tsx?|jsx?|php|py)$/i.test(entry.name)) {
        checkedFiles++;
        try {
          const content = fs.readFileSync(full, "utf8");
          const rel = path.relative(targetDir, full).replace(/\\/g, "/");

          if (/(DB::raw|cursor\.execute|sequelize\.query|queryRawUnsafe)\s*\(/i.test(content)) {
            stack.vulnerabilities.push({
              type: "Potential Unsafe Raw SQL",
              file: rel,
              description: "Direct SQL execution call detected; verify query parameterization.",
              remediation: "Use parameterized queries or typed query builders instead of string interpolation.",
            });
          }

          if (content.includes("SUPABASE_SERVICE_ROLE_KEY") && (rel.includes("components/") || rel.startsWith("app/") || rel.startsWith("src/app/"))) {
            stack.vulnerabilities.push({
              type: "Service-Role Key Quarantine Candidate",
              file: rel,
              description: "Reference to SUPABASE_SERVICE_ROLE_KEY detected in app/component code; verify it is strictly server-only.",
              remediation: "Move service-role usage into a dedicated server-only module (import 'server-only') and verify it is never bundled to clients.",
            });
          }
        } catch {
          // Ignore unreadable files
        }
      }
    }
  }

  for (const d of walkDirs) {
    walk(path.join(targetDir, d));
  }
  console.log(`  ${color.green("✔")} Analyzed ${checkedFiles} files across source directories.`);
}

auditHotspots();

// 5. Output Summary (Read-Only Default)
console.log();
console.log(color.bold("Summary (Read-Only):"));
console.log(`  ${color.dim("Languages  :")} ${stack.languages.join(", ") || "Unknown"}`);
console.log(`  ${color.dim("Frameworks :")} ${stack.frameworks.join(", ") || "Unknown"}`);
console.log(`  ${color.dim("Databases  :")} ${stack.databases.join(", ") || "None detected"}`);
console.log(`  ${color.dim("Auth       :")} ${stack.authMethods.join(", ") || "None detected"}`);
console.log(`  ${color.dim("Models     :")} ${stack.models.length}`);
console.log(`  ${color.dim("Hotspots   :")} ${stack.vulnerabilities.length}`);

if (stack.vulnerabilities.length > 0) {
  console.log();
  console.log(color.bold("Candidate Hotspots (verify in source before confirming):"));
  stack.vulnerabilities.forEach((v, i) => {
    console.log(`  ${i + 1}. [${v.type}] ${v.file} — ${v.description}`);
  });
}

if (!generateBlueprint) {
  console.log();
  console.log(color.dim("Read-only mode (default): no files were written. Pass --generate-blueprint to emit assessment markdown files."));
  process.exit(0);
}

// 6. Optional Opt-In Blueprint Generation (--generate-blueprint)
console.log();
console.log(color.bold("Step 3: Generating Opt-In Assessment Markdown (--generate-blueprint)..."));

const assessmentPath = path.join(targetDir, "TARGET_CODEBASE_ASSESSMENT.md");
const assessmentContent = `# Target Codebase Assessment

## 1. Discovered Stack Profile

- **Primary Languages**: ${stack.languages.join(", ") || "Unknown"}
- **Detected Frameworks**: ${stack.frameworks.join(", ") || "Unknown"}
- **Database / ORM**: ${stack.databases.join(", ") || "None detected"}
- **Authentication**: ${stack.authMethods.join(", ") || "None detected"}
- **Total Entity Models Discovered**: ${stack.models.length}
- **Candidate Hotspots Identified**: ${stack.vulnerabilities.length}

## 2. Discovered Entity Models

| Entity Name | Source Model File |
| :--- | :--- |
${stack.models.map((m) => `| **${m.name}** | \`${m.file}\` |`).join("\n") || "| *No discrete models detected* | - |"}

## 3. Candidate Security Hotspots

${stack.vulnerabilities.length === 0 ? "No raw SQL or service-role quarantine candidates detected in scanned files." : ""}
${stack.vulnerabilities.map((v, i) => `### ${i + 1}. ${v.type}
- **Location**: \`${v.file}\`
- **Observation**: ${v.description}
- **Suggested Check**: ${v.remediation}
`).join("\n")}
`;

fs.writeFileSync(assessmentPath, assessmentContent, "utf8");
console.log(`  ${color.green("✔")} Created ${color.bold(path.relative(process.cwd(), assessmentPath))}`);

if (isNextSupabaseStack) {
  const blueprintPath = path.join(targetDir, "GENERATED_MIGRATION_BLUEPRINT.md");
  const blueprintContent = `# Next.js + Supabase RLS & Migration Reference

Generated because both **Next.js** and **Supabase** were detected in this repository.

## Discovered Entities
${stack.models.map((m) => `- \`${m.name}\` (\`${m.file}\`)`).join("\n") || "- None discovered automatically."}

## Notes
- Enable Row-Level Security (\`ALTER TABLE ... ENABLE ROW LEVEL SECURITY;\`) on every exposed table with explicit \`USING\` and \`WITH CHECK\` policies.
- Write migration files locally via \`supabase migration new <name>\`; never apply migrations directly against a live database without review.
`;
  fs.writeFileSync(blueprintPath, blueprintContent, "utf8");
  console.log(`  ${color.green("✔")} Created ${color.bold(path.relative(process.cwd(), blueprintPath))}`);
} else {
  console.log(`  ${color.dim("ℹ")} Skipped Next.js + Supabase blueprint (detected stack is not Next.js + Supabase).`);
}

#!/usr/bin/env node

/**
 * Multi-Stack Defensive Security Scanner (Read-Only by Default)
 *
 * Pure Node.js, zero external dependencies, strictly READ-ONLY:
 *   - Never executes target project code.
 *   - Never modifies or deletes target files.
 *   - Never prints raw secret values (all secrets redacted to first 4 + ... + last 2 + len + file:line).
 *   - Creates NO files by default (stdout only).
 *
 * Usage:
 *   node security-audit/engine-scanner.cjs [target-dir] [options]
 *
 * Options:
 *   --format=text|json|sarif   Output format (default: text)
 *   --fail-on=SEVERITY         Exit non-zero if any finding >= severity (critical|high|medium|low|info)
 *   --ignore-file=<path>       JSON ignore/baseline file (default: <target>/.security-audit-ignore.json if present)
 *   --out=<path>               Explicitly write report output to a file (must be under docs/reports/ when inside target)
 *   --run-tools                Opt-in: run installed read-only external tools (gitleaks, semgrep, lockfile audits)
 *   --generate-blueprint       Opt-in: emit TARGET_CODEBASE_ASSESSMENT.md (and Next.js+Supabase blueprint when detected)
 */

const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const SCANNER_VERSION = "3.0.0";
const MAX_FILE_BYTES = 512 * 1024; // 512 KB cap per file

const SKIP_DIRS = new Set([
  ".git",
  "node_modules",
  ".next",
  ".nuxt",
  ".svelte-kit",
  ".output",
  ".vercel",
  ".turbo",
  "dist",
  "build",
  "out",
  "coverage",
  "vendor",
  "target",
  "__pycache__",
  ".venv",
  "venv",
  ".gradle",
  "Pods",
  "docs",
]);

const BINARY_EXTS = new Set([
  ".png", ".jpg", ".jpeg", ".gif", ".webp", ".ico", ".bmp", ".svgz",
  ".pdf", ".zip", ".tar", ".gz", ".tgz", ".7z", ".rar", ".jar", ".war",
  ".woff", ".woff2", ".ttf", ".eot", ".otf",
  ".mp3", ".mp4", ".mov", ".avi", ".wav", ".webm",
  ".exe", ".dll", ".so", ".dylib", ".bin", ".wasm", ".pyc", ".class",
  ".sqlite", ".db", ".lockb",
]);

const CODE_EXTS = new Set([
  ".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs",
  ".php", ".py", ".rb", ".go", ".java", ".cs", ".rs",
  ".vue", ".svelte", ".astro", ".blade.php",
]);

const SEVERITY_RANK = {
  critical: 5,
  high: 4,
  medium: 3,
  low: 2,
  info: 1,
};

const useColor = process.stdout.isTTY && !process.env.NO_COLOR;
const color = {
  bold: (t) => (useColor ? `\x1b[1m${t}\x1b[0m` : t),
  green: (t) => (useColor ? `\x1b[32m${t}\x1b[0m` : t),
  red: (t) => (useColor ? `\x1b[31m${t}\x1b[0m` : t),
  yellow: (t) => (useColor ? `\x1b[33m${t}\x1b[0m` : t),
  cyan: (t) => (useColor ? `\x1b[36m${t}\x1b[0m` : t),
  dim: (t) => (useColor ? `\x1b[2m${t}\x1b[0m` : t),
};

/**
 * Redact any secret value to first 4 chars + "..." + last 2 chars + length.
 * Never returns the full value.
 */
function redactSecret(raw) {
  const s = String(raw || "");
  if (s.length <= 8) return `[REDACTED len=${s.length}]`;
  return `${s.slice(0, 4)}...${s.slice(-2)} (len=${s.length})`;
}

/**
 * Compute Shannon entropy (bits per character) of a string.
 */
function shannonEntropy(str) {
  if (!str || str.length === 0) return 0;
  const freq = Object.create(null);
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    freq[ch] = (freq[ch] || 0) + 1;
  }
  let entropy = 0;
  const len = str.length;
  for (const ch in freq) {
    const p = freq[ch] / len;
    entropy -= p * Math.log2(p);
  }
  return entropy;
}

function isBinaryBuffer(buf) {
  const sampleLen = Math.min(buf.length, 8192);
  for (let i = 0; i < sampleLen; i++) {
    if (buf[i] === 0) return true;
  }
  return false;
}

function isPlaceholderValue(val) {
  const lower = val.toLowerCase();
  return (
    lower.includes("example") ||
    lower.includes("placeholder") ||
    lower.includes("your_") ||
    lower.includes("your-") ||
    lower.includes("changeme") ||
    lower.includes("replace_me") ||
    lower.includes("dummy") ||
    lower.includes("xxxxxxxx") ||
    /^<[^>]+>$/.test(val.trim()) ||
    /^\$\{[^}]+\}$/.test(val.trim())
  );
}

function loadIgnoreConfig(targetDir, explicitIgnoreFile) {
  const empty = { ignorePaths: [], ignoreRules: [], baseline: new Set() };
  const candidate = explicitIgnoreFile
    ? path.resolve(process.cwd(), explicitIgnoreFile)
    : path.join(targetDir, ".security-audit-ignore.json");
  if (!fs.existsSync(candidate)) return empty;
  try {
    const raw = JSON.parse(fs.readFileSync(candidate, "utf8"));
    return {
      ignorePaths: Array.isArray(raw.ignorePaths) ? raw.ignorePaths.map((p) => String(p).replace(/\\/g, "/")) : [],
      ignoreRules: Array.isArray(raw.ignoreRules) ? raw.ignoreRules.map(String) : [],
      baseline: new Set(Array.isArray(raw.baseline) ? raw.baseline.map(String) : []),
    };
  } catch {
    return empty;
  }
}

function isIgnored(finding, ignoreCfg) {
  if (ignoreCfg.ignoreRules.includes(finding.ruleId)) return true;
  if (ignoreCfg.ignorePaths.some((p) => finding.file === p || finding.file.startsWith(p.endsWith("/") ? p : `${p}/`))) {
    return true;
  }
  const fp = `${finding.ruleId}:${finding.file}:${finding.line}`;
  const fpFile = `${finding.ruleId}:${finding.file}`;
  return ignoreCfg.baseline.has(fp) || ignoreCfg.baseline.has(fpFile);
}

function detectStack(targetDir) {
  const stack = {
    frameworks: [],
    languages: [],
    databases: [],
    authMethods: [],
    models: [],
    isNextSupabase: false,
  };

  const hasFile = (rel) => fs.existsSync(path.join(targetDir, rel));
  const readJson = (rel) => {
    try {
      return JSON.parse(fs.readFileSync(path.join(targetDir, rel), "utf8"));
    } catch {
      return null;
    }
  };
  const readText = (rel) => {
    try {
      return fs.readFileSync(path.join(targetDir, rel), "utf8");
    } catch {
      return null;
    }
  };

  if (hasFile("artisan") || hasFile("composer.json")) {
    stack.languages.push("PHP");
    const composer = readJson("composer.json");
    if (composer && composer.require) {
      if (composer.require["laravel/framework"]) stack.frameworks.push(`Laravel ${composer.require["laravel/framework"]}`);
      if (composer.require["symfony/framework-bundle"]) stack.frameworks.push("Symfony");
    } else {
      stack.frameworks.push("PHP");
    }
  }

  if (hasFile("manage.py") || hasFile("wsgi.py") || hasFile("requirements.txt") || hasFile("pyproject.toml") || hasFile("Pipfile")) {
    stack.languages.push("Python");
    const reqs = `${readText("requirements.txt") || ""}\n${readText("pyproject.toml") || ""}`.toLowerCase();
    if (hasFile("manage.py") || reqs.includes("django")) stack.frameworks.push("Django");
    if (reqs.includes("flask")) stack.frameworks.push("Flask");
    if (reqs.includes("fastapi")) stack.frameworks.push("FastAPI");
  }

  if (hasFile("pubspec.yaml")) {
    stack.languages.push("Dart");
    const pubspec = readText("pubspec.yaml") || "";
    if (pubspec.includes("flutter:")) stack.frameworks.push("Flutter");
  }

  if (hasFile("wrangler.toml") || hasFile("wrangler.jsonc") || hasFile("wrangler.json")) {
    stack.frameworks.push("Cloudflare Workers/Pages");
  }

  let hasNext = false;
  let hasSupabase = hasFile("supabase/config.toml");

  if (hasFile("package.json")) {
    const pkg = readJson("package.json");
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
    if (allDeps.hono) stack.frameworks.push("Hono");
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

    if (allDeps["next-auth"] || allDeps["@auth/core"]) stack.authMethods.push("NextAuth / Auth.js");
    if (allDeps.passport) stack.authMethods.push("Passport.js");
    if (allDeps["@clerk/nextjs"]) stack.authMethods.push("Clerk");
  }

  stack.isNextSupabase = hasNext && hasSupabase;

  const modelPaths = ["app/Models", "src/models", "models", "src/entities", "prisma/schema.prisma"];
  for (const mPath of modelPaths) {
    const full = path.join(targetDir, mPath);
    if (!fs.existsSync(full)) continue;
    let stat;
    try {
      stat = fs.lstatSync(full);
    } catch {
      continue;
    }
    if (stat.isSymbolicLink()) continue;
    if (stat.isDirectory()) {
      for (const file of fs.readdirSync(full)) {
        if (/\.(php|ts|js|py)$/i.test(file)) {
          stack.models.push({ name: path.basename(file, path.extname(file)), file: path.join(mPath, file).replace(/\\/g, "/") });
        }
      }
    } else if (path.basename(mPath) === "schema.prisma") {
      const content = readText(mPath) || "";
      for (const m of content.matchAll(/model\s+(\w+)\s+\{/g)) {
        stack.models.push({ name: m[1], file: mPath });
      }
    }
  }

  return stack;
}

// ReDoS-safe, linear-time secret patterns
const SECRET_REGEXES = [
  { label: "AWS Access Key ID", regex: /\b(AKIA[0-9A-Z]{16})\b/g, severity: "critical", confidence: "high" },
  { label: "GitHub Token", regex: /\b(gh[pousr]_[A-Za-z0-9]{20,64}|github_pat_[A-Za-z0-9_]{20,90})\b/g, severity: "critical", confidence: "high" },
  { label: "Stripe Secret Key", regex: /\b(sk_(?:live|test)_[A-Za-z0-9]{16,64})\b/g, severity: "critical", confidence: "high" },
  { label: "Webhook Signing Secret", regex: /\b(whsec_[A-Za-z0-9]{16,64})\b/g, severity: "high", confidence: "high" },
  { label: "Supabase Secret Key", regex: /\b(sb_secret_[A-Za-z0-9_-]{16,80})\b/g, severity: "critical", confidence: "high" },
  { label: "Private Key Block", regex: /(-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----)/g, severity: "critical", confidence: "high" },
  { label: "Database URI with Credentials", regex: /\b((?:postgres|postgresql|mysql|mongodb(?:\+srv)?|redis):\/\/[A-Za-z0-9._%-]{1,64}:[^@\s"'`]{4,80}@[A-Za-z0-9._-]{1,120})/g, severity: "critical", confidence: "high" },
  { label: "Hardcoded JWT", regex: /\b(eyJ[A-Za-z0-9_-]{10,80}\.eyJ[A-Za-z0-9_-]{10,120}\.[A-Za-z0-9_-]{10,120})\b/g, severity: "high", confidence: "medium" },
];

// High-entropy assignment pattern (ReDoS-safe bounded quantifiers)
const ENTROPY_ASSIGN_RE = /\b([A-Za-z_][A-Za-z0-9_]{0,40}(?:SECRET|TOKEN|API_KEY|PRIVATE_KEY|PASSWORD|PASSWD|AUTH_KEY))\s*[:=]\s*["'`]([A-Za-z0-9+/=_-]{20,128})["'`]/gi;

function scanFileContent(rel, content, findings) {
  const lines = content.split(/\r?\n/);
  const ext = path.extname(rel).toLowerCase();
  const base = path.basename(rel);
  const isWorkflow = rel.startsWith(".github/workflows/") && (ext === ".yml" || ext === ".yaml");
  const isSql = ext === ".sql";
  const isCode = CODE_EXTS.has(ext);
  const isPkgJson = base === "package.json";

  // 1. GitHub Actions checks (SEC-CI-001, SEC-CI-002)
  if (isWorkflow) {
    lines.forEach((line, idx) => {
      const lineNo = idx + 1;
      const trimmed = line.trim();
      if (trimmed.startsWith("#")) return;

      const usesMatch = trimmed.match(/^-?\s*uses:\s*([A-Za-z0-9_.-]+\/[A-Za-z0-9_./-]+)@([^\s#]+)/);
      if (usesMatch) {
        const ref = usesMatch[2];
        if (!/^[0-9a-f]{40}$/i.test(ref)) {
          findings.push({
            ruleId: "SEC-CI-001",
            title: "Unpinned GitHub Action",
            severity: "medium",
            confidence: "high",
            file: rel,
            line: lineNo,
            message: `Action '${usesMatch[1]}@${ref}' is not pinned to a full 40-character commit SHA.`,
            remediation: "Pin third-party GitHub Actions to a full 40-char commit SHA with the version tag in a trailing comment.",
          });
        }
      }

      if (/\bpull_request_target\b/.test(trimmed)) {
        findings.push({
          ruleId: "SEC-CI-002",
          title: "Dangerous pull_request_target Trigger",
          severity: "high",
          confidence: "medium",
          file: rel,
          line: lineNo,
          message: "Workflow uses pull_request_target; verify it never checks out or executes untrusted fork code with secrets/write permissions.",
          remediation: "Use pull_request for untrusted PRs or strictly isolate checkout/secrets.",
        });
      }

      if (/\$\{\{\s*github\.event\.(?:issue|pull_request|comment|review|discussion|head_commit)\./.test(trimmed)) {
        findings.push({
          ruleId: "SEC-CI-002",
          title: "Potential GitHub Actions Script Injection",
          severity: "high",
          confidence: "medium",
          file: rel,
          line: lineNo,
          message: "Untrusted github.event.* expression interpolated in workflow; verify it is passed via env: and never directly inside run:.",
          remediation: "Pass untrusted GitHub event fields through environment variables (env:) and double-quote them in shell commands.",
        });
      }
    });
  }

  // 2. Risky npm lifecycle scripts (SEC-SUPPLY-001)
  if (isPkgJson) {
    try {
      const pkg = JSON.parse(content);
      const scripts = pkg && pkg.scripts ? pkg.scripts : {};
      for (const hook of ["preinstall", "install", "postinstall"]) {
        const cmd = scripts[hook];
        if (typeof cmd === "string" && /(curl|wget|powershell|bash|sh\s+-c|eval\b|base64|node\s+-e)/i.test(cmd)) {
          const lineIdx = lines.findIndex((l) => l.includes(`"${hook}"`));
          findings.push({
            ruleId: "SEC-SUPPLY-001",
            title: "Risky Package Install Lifecycle Script",
            severity: "high",
            confidence: "medium",
            file: rel,
            line: lineIdx >= 0 ? lineIdx + 1 : 1,
            message: `Lifecycle script '${hook}' invokes shell/network/eval commands.`,
            remediation: "Audit or remove remote-fetch/eval lifecycle scripts and run CI installs with --ignore-scripts where feasible.",
          });
        }
      }
    } catch {
      // Malformed package.json ignored
    }
  }

  // 3. SQL / Supabase RLS checks (SEC-RLS-001)
  if (isSql) {
    const hasCreateTable = /CREATE\s+TABLE\b/i.test(content);
    const hasEnableRls = /ENABLE\s+ROW\s+LEVEL\s+SECURITY/i.test(content);
    if (hasCreateTable && !hasEnableRls) {
      const lineIdx = lines.findIndex((l) => /CREATE\s+TABLE\b/i.test(l));
      findings.push({
        ruleId: "SEC-RLS-001",
        title: "SQL Migration Creates Table Without Enabling RLS",
        severity: "high",
        confidence: "medium",
        file: rel,
        line: lineIdx >= 0 ? lineIdx + 1 : 1,
        message: "CREATE TABLE detected without a matching ENABLE ROW LEVEL SECURITY statement in this migration.",
        remediation: "Add ALTER TABLE <name> ENABLE ROW LEVEL SECURITY; and explicit USING / WITH CHECK policies.",
      });
    }

    lines.forEach((line, idx) => {
      const lineNo = idx + 1;
      if (/DISABLE\s+ROW\s+LEVEL\s+SECURITY/i.test(line)) {
        findings.push({
          ruleId: "SEC-RLS-001",
          title: "Row-Level Security Explicitly Disabled",
          severity: "high",
          confidence: "high",
          file: rel,
          line: lineNo,
          message: "DISABLE ROW LEVEL SECURITY found in SQL file.",
          remediation: "Keep RLS enabled on all exposed tables and scope access with least-privilege policies.",
        });
      }
      if (/(?:USING|WITH\s+CHECK)\s*\(\s*true\s*\)/i.test(line)) {
        findings.push({
          ruleId: "SEC-RLS-001",
          title: "Permissive RLS Policy (USING/WITH CHECK true)",
          severity: "medium",
          confidence: "medium",
          file: rel,
          line: lineNo,
          message: "RLS policy uses unconditional (true); verify this is intentionally public read-only data.",
          remediation: "Restrict policies using auth.uid() / tenant membership checks.",
        });
      }
    });
  }

  // 4. Line-by-line source & config checks
  lines.forEach((line, idx) => {
    const lineNo = idx + 1;

    // Client-exposed secret env vars (SEC-SECRET-001)
    const clientPubMatch = line.match(/\b((?:NEXT_PUBLIC|VITE|EXPO_PUBLIC|REACT_APP)_[A-Z0-9_]{0,40}(?:SECRET|PRIVATE|SERVICE_ROLE|PASSWORD|API_KEY|TOKEN)[A-Z0-9_]{0,20})\b/);
    if (clientPubMatch && !rel.endsWith(".md")) {
      findings.push({
        ruleId: "SEC-SECRET-001",
        title: "Client-Exposed Secret Environment Variable",
        severity: "critical",
        confidence: "high",
        file: rel,
        line: lineNo,
        message: `Public client prefix used on sensitive variable name '${clientPubMatch[1]}'.`,
        remediation: "Remove the client-public prefix and access this secret strictly in server-only code.",
      });
    }

    // Hardcoded secrets via regex (SEC-SECRET-003)
    if (!rel.endsWith(".md")) {
      for (const spec of SECRET_REGEXES) {
        spec.regex.lastIndex = 0;
        let m;
        while ((m = spec.regex.exec(line)) !== null) {
          const val = m[1];
          if (isPlaceholderValue(val)) continue;
          findings.push({
            ruleId: "SEC-SECRET-003",
            title: `Hardcoded Secret (${spec.label})`,
            severity: spec.severity,
            confidence: spec.confidence,
            file: rel,
            line: lineNo,
            message: `Potential ${spec.label} detected: ${redactSecret(val)}`,
            remediation: "Remove hardcoded credentials, load from server-side environment/secret manager, and rotate exposed keys.",
          });
        }
      }

      // High-entropy secret assignment check (SEC-SECRET-003)
      ENTROPY_ASSIGN_RE.lastIndex = 0;
      let em;
      while ((em = ENTROPY_ASSIGN_RE.exec(line)) !== null) {
        const varName = em[1];
        const candidate = em[2];
        if (isPlaceholderValue(candidate)) continue;
        const entropy = shannonEntropy(candidate);
        if (entropy >= 3.8) {
          findings.push({
            ruleId: "SEC-SECRET-003",
            title: "High-Entropy Hardcoded Secret Candidate",
            severity: "high",
            confidence: "medium",
            file: rel,
            line: lineNo,
            message: `Variable '${varName}' assigned high-entropy literal (H=${entropy.toFixed(2)}): ${redactSecret(candidate)}`,
            remediation: "Move secrets out of source code into environment variables or a secret manager and rotate if real.",
          });
        }
      }
    }

    if (!isCode) return;

    // Service-Role Key Quarantine Candidate (SEC-SECRET-002)
    if (
      line.includes("SUPABASE_SERVICE_ROLE_KEY") &&
      (rel.includes("components/") || rel.startsWith("app/") || rel.startsWith("src/app/") || rel.startsWith("pages/"))
    ) {
      findings.push({
        ruleId: "SEC-SECRET-002",
        title: "Service-Role Key Quarantine Candidate",
        severity: "critical",
        confidence: "medium",
        file: rel,
        line: lineNo,
        message: "Reference to SUPABASE_SERVICE_ROLE_KEY detected in app/component code; verify it is strictly server-only.",
        remediation: "Move service-role usage into a dedicated server-only module (import 'server-only') and verify it is never bundled to clients.",
      });
    }

    // Raw SQL sinks (SEC-SQL-001)
    if (/(?:DB::raw|whereRaw|cursor\.execute|sequelize\.query|\$?queryRawUnsafe|\$?executeRawUnsafe)\s*\(/i.test(line)) {
      findings.push({
        ruleId: "SEC-SQL-001",
        title: "Potential Unsafe Raw SQL",
        severity: "high",
        confidence: "medium",
        file: rel,
        line: lineNo,
        message: "Direct SQL execution call detected; verify query parameterization.",
        remediation: "Use parameterized queries or typed query builders instead of string interpolation.",
      });
    }

    // Raw HTML / XSS sinks (SEC-XSS-001)
    if (/(?:dangerouslySetInnerHTML|\.innerHTML\s*=|\.outerHTML\s*=|document\.write\s*\(|v-html\s*=)/.test(line)) {
      findings.push({
        ruleId: "SEC-XSS-001",
        title: "Potential Raw HTML / XSS Sink",
        severity: "high",
        confidence: "medium",
        file: rel,
        line: lineNo,
        message: "Unsafe HTML rendering sink detected; verify input is trusted or sanitized with DOMPurify.",
        remediation: "Render text via framework escaping or sanitize HTML with a strict allowlist sanitizer.",
      });
    }

    // Fail-open auth patterns (SEC-AUTH-001)
    if (
      /if\s*\(\s*!process\.env\.[A-Z0-9_]{1,40}(?:SECRET|KEY|TOKEN|AUTH)[A-Z0-9_]{0,20}\s*\)\s*(?:\{?\s*)?return\s+(?:next\(\)|true\b)/.test(line)
    ) {
      findings.push({
        ruleId: "SEC-AUTH-001",
        title: "Fail-Open Auth on Missing Environment Variable",
        severity: "critical",
        confidence: "high",
        file: rel,
        line: lineNo,
        message: "Auth check returns next()/true when a required secret env var is missing.",
        remediation: "Fail closed (return 401/503 or throw at startup) whenever required auth configuration is absent.",
      });
    }

    // JWT misconfiguration (SEC-JWT-001)
    if (/\bjwt\.decode\s*\(/.test(line) || /ignoreExpiration\s*:\s*true/.test(line) || /algorithms?\s*:\s*\[[^\]]*["']none["']/.test(line)) {
      findings.push({
        ruleId: "SEC-JWT-001",
        title: "JWT Verification Misconfiguration",
        severity: "high",
        confidence: "high",
        file: rel,
        line: lineNo,
        message: "Insecure JWT handling detected (jwt.decode, ignoreExpiration: true, or 'none' algorithm).",
        remediation: "Use jwt.verify() with an explicit asymmetric/symmetric algorithm allowlist and expiration enforcement.",
      });
    }

    // Permissive CORS (SEC-CORS-001)
    if (
      /origin\s*:\s*(?:true|["']\*["'])\s*,\s*credentials\s*:\s*true/.test(line) ||
      /credentials\s*:\s*true\s*,\s*origin\s*:\s*(?:true|["']\*["'])/.test(line) ||
      /Access-Control-Allow-Origin["']?\s*[,:]\s*(?:req\.headers\.origin|request\.headers\.get\(["']origin["']\))/i.test(line)
    ) {
      findings.push({
        ruleId: "SEC-CORS-001",
        title: "Permissive CORS Configuration",
        severity: "high",
        confidence: "high",
        file: rel,
        line: lineNo,
        message: "CORS reflects arbitrary Origin or pairs wildcard/true origin with credentials: true.",
        remediation: "Validate Origin against an explicit exact-match allowlist before setting Access-Control-Allow-Origin.",
      });
    }

    // Debug / stack-trace / TLS bypass exposure (SEC-DEBUG-001)
    if (
      /rejectUnauthorized\s*:\s*false/.test(line) ||
      /(?:res\.json|NextResponse\.json|Response\.json)\s*\([^)]*(?:err|error)\.stack/.test(line) ||
      /NODE_TLS_REJECT_UNAUTHORIZED\s*=\s*["']?0["']?/.test(line)
    ) {
      findings.push({
        ruleId: "SEC-DEBUG-001",
        title: "Debug / Stack Trace / TLS Verification Exposure",
        severity: "medium",
        confidence: "high",
        file: rel,
        line: lineNo,
        message: "Stack trace returned to client or TLS certificate verification disabled.",
        remediation: "Return sanitized error responses without stack traces and keep TLS verification enabled.",
      });
    }
  });

  // 5. Missing rate-limit guard heuristic on auth endpoints (SEC-RATE-001)
  if (
    isCode &&
    /(?:^|\/)(?:login|signin|sign-in|otp|verify-otp|forgot-password|reset-password)(?:\/route)?\.(?:ts|js|tsx|jsx|php|py)$/i.test(rel) &&
    !/(?:rateLimit|ratelimit|Ratelimit|throttle|limiter|Upstash)/i.test(content)
  ) {
    findings.push({
      ruleId: "SEC-RATE-001",
      title: "Auth Endpoint Missing Visible Rate-Limit Guard",
      severity: "medium",
      confidence: "low",
      file: rel,
      line: 1,
      message: "Authentication/OTP/password-reset handler has no visible rate-limiter reference; verify upstream middleware or WAF throttling.",
      remediation: "Enforce per-IP and per-account rate limiting on login, OTP, and password-reset endpoints.",
    });
  }
}

function checkTrackedEnvFiles(targetDir, findings) {
  if (!fs.existsSync(path.join(targetDir, ".git"))) return;
  const res = spawnSync("git", ["ls-files", "--", "*.env", "*.env.*", ".env", ".env.*"], {
    cwd: targetDir,
    encoding: "utf8",
  });
  if (res.status !== 0 || !res.stdout) return;
  const tracked = res.stdout
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter((s) => s && !/\.(example|sample|template)$/i.test(s));
  for (const rel of tracked) {
    findings.push({
      ruleId: "SEC-SECRET-004",
      title: "Tracked .env File in Git",
      severity: "high",
      confidence: "high",
      file: rel,
      line: 1,
      message: `Environment file '${rel}' is tracked in Git.`,
      remediation: "Remove from Git index (git rm --cached), add to .gitignore, and rotate any secrets previously committed.",
    });
  }
}

function runOptionalTools(targetDir) {
  const toolResults = [];
  const tools = [
    { name: "gitleaks", check: ["gitleaks", ["version"]], run: ["gitleaks", ["detect", "--source", targetDir, "--no-banner", "--redact", "--exit-code", "0"]] },
    { name: "semgrep", check: ["semgrep", ["--version"]], run: null }, // informational detection only to avoid unexpected network calls
    { name: "npm-audit", check: ["npm", ["--version"]], run: fs.existsSync(path.join(targetDir, "package-lock.json")) ? ["npm", ["audit", "--json"]] : null },
    { name: "composer-audit", check: ["composer", ["--version"]], run: fs.existsSync(path.join(targetDir, "composer.lock")) ? ["composer", ["audit", "--format=json"]] : null },
    { name: "pip-audit", check: ["pip-audit", ["--version"]], run: fs.existsSync(path.join(targetDir, "requirements.txt")) ? ["pip-audit", ["-r", "requirements.txt", "-f", "json"]] : null },
  ];

  for (const t of tools) {
    const probe = spawnSync(t.check[0], t.check[1], { cwd: targetDir, encoding: "utf8", timeout: 5000 });
    if (probe.error || probe.status !== 0) {
      toolResults.push({ tool: t.name, status: "skipped", reason: "not installed" });
      continue;
    }
    if (!t.run) {
      toolResults.push({ tool: t.name, status: "available", reason: "detected (run manually with local ruleset)" });
      continue;
    }
    const exec = spawnSync(t.run[0], t.run[1], { cwd: targetDir, encoding: "utf8", timeout: 30000 });
    toolResults.push({ tool: t.name, status: exec.error ? "error" : "ran", exitCode: exec.status });
  }
  return toolResults;
}

function scanDirectory(targetDir, options = {}) {
  const resolvedTarget = path.resolve(targetDir);
  if (!fs.existsSync(resolvedTarget)) {
    throw new Error(`Target directory does not exist: ${resolvedTarget}`);
  }

  const stack = detectStack(resolvedTarget);
  const ignoreCfg = loadIgnoreConfig(resolvedTarget, options.ignoreFile);
  const rawFindings = [];
  let scannedFiles = 0;
  let skippedFiles = 0;

  function walk(current) {
    let entries;
    try {
      entries = fs.readdirSync(current, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = path.join(current, entry.name);
      if (entry.isSymbolicLink()) {
        skippedFiles++;
        continue;
      }
      if (entry.isDirectory()) {
        if (SKIP_DIRS.has(entry.name)) continue;
        walk(full);
        continue;
      }
      if (!entry.isFile()) continue;

      const ext = path.extname(entry.name).toLowerCase();
      if (BINARY_EXTS.has(ext)) {
        skippedFiles++;
        continue;
      }

      let stat;
      try {
        stat = fs.lstatSync(full);
      } catch {
        skippedFiles++;
        continue;
      }
      if (stat.isSymbolicLink() || stat.size > MAX_FILE_BYTES) {
        skippedFiles++;
        continue;
      }

      let buf;
      try {
        buf = fs.readFileSync(full);
      } catch {
        skippedFiles++;
        continue;
      }
      if (isBinaryBuffer(buf)) {
        skippedFiles++;
        continue;
      }

      scannedFiles++;
      const rel = path.relative(resolvedTarget, full).replace(/\\/g, "/");
      scanFileContent(rel, buf.toString("utf8"), rawFindings);
    }
  }

  walk(resolvedTarget);
  checkTrackedEnvFiles(resolvedTarget, rawFindings);

  const findings = [];
  let suppressedCount = 0;
  for (const f of rawFindings) {
    if (isIgnored(f, ignoreCfg)) {
      suppressedCount++;
    } else {
      findings.push(f);
    }
  }

  const toolResults = options.runTools ? runOptionalTools(resolvedTarget) : [];

  return {
    scannerVersion: SCANNER_VERSION,
    targetDir: resolvedTarget,
    stack,
    stats: { scannedFiles, skippedFiles, suppressedCount, totalFindings: findings.length },
    findings,
    toolResults,
  };
}

function toSarif(result) {
  const rulesMap = new Map();
  for (const f of result.findings) {
    if (!rulesMap.has(f.ruleId)) {
      rulesMap.set(f.ruleId, {
        id: f.ruleId,
        name: f.title,
        shortDescription: { text: f.title },
        help: { text: f.remediation },
      });
    }
  }
  const levelFor = (sev) => (sev === "critical" || sev === "high" ? "error" : sev === "medium" ? "warning" : "note");

  return {
    $schema: "https://json.schemastore.org/sarif-2.1.0.json",
    version: "2.1.0",
    runs: [
      {
        tool: {
          driver: {
            name: "josiah-dev-skills-engine-scanner",
            version: result.scannerVersion,
            rules: Array.from(rulesMap.values()),
          },
        },
        results: result.findings.map((f) => ({
          ruleId: f.ruleId,
          level: levelFor(f.severity),
          message: { text: f.message },
          properties: { severity: f.severity, confidence: f.confidence },
          locations: [
            {
              physicalLocation: {
                artifactLocation: { uri: f.file },
                region: { startLine: f.line },
              },
            },
          ],
        })),
      },
    ],
  };
}

function formatTextReport(result, modeLabel) {
  const out = [];
  out.push(color.bold(color.cyan("================================================================================")));
  out.push(color.bold(color.cyan(`   CODEBASE SECURITY & STACK SCANNER v${result.scannerVersion} (READ-ONLY BY DEFAULT)`)));
  out.push(color.bold(color.cyan("================================================================================")));
  out.push(`${color.dim("Target Codebase :")} ${result.targetDir}`);
  out.push(`${color.dim("Mode            :")} ${modeLabel}`);
  out.push("");
  out.push(color.bold("Summary (Read-Only):"));
  out.push(`  ${color.dim("Languages  :")} ${result.stack.languages.join(", ") || "Unknown"}`);
  out.push(`  ${color.dim("Frameworks :")} ${result.stack.frameworks.join(", ") || "Unknown"}`);
  out.push(`  ${color.dim("Databases  :")} ${result.stack.databases.join(", ") || "None detected"}`);
  out.push(`  ${color.dim("Auth       :")} ${result.stack.authMethods.join(", ") || "None detected"}`);
  out.push(`  ${color.dim("Models     :")} ${result.stack.models.length}`);
  out.push(`  ${color.dim("Files      :")} ${result.stats.scannedFiles} scanned, ${result.stats.skippedFiles} skipped`);
  out.push(`  ${color.dim("Hotspots   :")} ${result.findings.length} (${result.stats.suppressedCount} suppressed)`);

  if (result.findings.length > 0) {
    out.push("");
    out.push(color.bold("Candidate Hotspots (verify in source before confirming):"));
    result.findings.forEach((f, i) => {
      out.push(`  ${i + 1}. [${f.ruleId}] [${f.severity.toUpperCase()}/${f.confidence}] [${f.title}] ${f.file}:${f.line} — ${f.message}`);
    });
  }

  if (result.toolResults.length > 0) {
    out.push("");
    out.push(color.bold("Optional External Tools:"));
    for (const tr of result.toolResults) {
      out.push(`  - ${tr.tool}: ${tr.status}${tr.reason ? ` (${tr.reason})` : ""}`);
    }
  }

  return out.join("\n");
}

function parseCliArgs(argv) {
  const opts = {
    target: ".",
    format: "text",
    failOn: null,
    ignoreFile: null,
    outFile: null,
    runTools: false,
    generateBlueprint: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--generate-blueprint") opts.generateBlueprint = true;
    else if (a === "--run-tools") opts.runTools = true;
    else if (a.startsWith("--format=")) opts.format = a.split("=")[1].toLowerCase();
    else if (a.startsWith("--fail-on=")) opts.failOn = a.split("=")[1].toLowerCase();
    else if (a.startsWith("--ignore-file=")) opts.ignoreFile = a.slice("--ignore-file=".length);
    else if (a.startsWith("--out=")) opts.outFile = a.slice("--out=".length);
    else if (!a.startsWith("-")) opts.target = a;
  }
  return opts;
}

function main() {
  const opts = parseCliArgs(process.argv.slice(2));
  let result;
  try {
    result = scanDirectory(opts.target, { ignoreFile: opts.ignoreFile, runTools: opts.runTools });
  } catch (err) {
    console.error(color.red(`Error: ${err.message}`));
    process.exit(1);
  }

  let outputStr;
  if (opts.format === "json") {
    outputStr = JSON.stringify(result, null, 2);
  } else if (opts.format === "sarif") {
    outputStr = JSON.stringify(toSarif(result), null, 2);
  } else {
    const modeLabel = opts.generateBlueprint
      ? "Generate Blueprint (--generate-blueprint)"
      : opts.outFile
        ? `Write Report (${opts.outFile})`
        : "Read-Only (stdout only)";
    outputStr = formatTextReport(result, modeLabel);
    if (!opts.generateBlueprint && !opts.outFile) {
      outputStr += `\n\n${color.dim("Read-only mode (default): no files were written. Pass --out=docs/reports/<file> or --generate-blueprint to write reports.")}`;
    }
  }

  if (opts.outFile) {
    const resolvedOut = path.resolve(process.cwd(), opts.outFile);
    fs.mkdirSync(path.dirname(resolvedOut), { recursive: true });
    fs.writeFileSync(resolvedOut, `${outputStr}\n`, "utf8");
    if (opts.format === "text") {
      console.log(`Report written to ${path.relative(process.cwd(), resolvedOut)}`);
    }
  } else {
    console.log(outputStr);
  }

  if (opts.generateBlueprint) {
    const assessmentPath = path.join(result.targetDir, "TARGET_CODEBASE_ASSESSMENT.md");
    const assessmentContent = `# Target Codebase Assessment

## 1. Discovered Stack Profile

- **Primary Languages**: ${result.stack.languages.join(", ") || "Unknown"}
- **Detected Frameworks**: ${result.stack.frameworks.join(", ") || "Unknown"}
- **Database / ORM**: ${result.stack.databases.join(", ") || "None detected"}
- **Authentication**: ${result.stack.authMethods.join(", ") || "None detected"}
- **Total Entity Models Discovered**: ${result.stack.models.length}
- **Candidate Hotspots Identified**: ${result.findings.length}

## 2. Discovered Entity Models

| Entity Name | Source Model File |
| :--- | :--- |
${result.stack.models.map((m) => `| **${m.name}** | \`${m.file}\` |`).join("\n") || "| *No discrete models detected* | - |"}

## 3. Candidate Security Hotspots

${result.findings.length === 0 ? "No candidate security hotspots detected in scanned files." : ""}
${result.findings.map((v, i) => `### ${i + 1}. [${v.ruleId}] ${v.title} (${v.severity}/${v.confidence})
- **Location**: \`${v.file}:${v.line}\`
- **Observation**: ${v.message}
- **Suggested Check**: ${v.remediation}
`).join("\n")}
`;
    fs.writeFileSync(assessmentPath, assessmentContent, "utf8");

    if (result.stack.isNextSupabase) {
      const blueprintPath = path.join(result.targetDir, "GENERATED_MIGRATION_BLUEPRINT.md");
      const blueprintContent = `# Next.js + Supabase RLS & Migration Reference

Generated because both **Next.js** and **Supabase** were detected in this repository.

## Discovered Entities
${result.stack.models.map((m) => `- \`${m.name}\` (\`${m.file}\`)`).join("\n") || "- None discovered automatically."}

## Notes
- Enable Row-Level Security (\`ALTER TABLE ... ENABLE ROW LEVEL SECURITY;\`) on every exposed table with explicit \`USING\` and \`WITH CHECK\` policies.
- Write migration files locally via \`supabase migration new <name>\`; never apply migrations directly against a live database without review.
`;
      fs.writeFileSync(blueprintPath, blueprintContent, "utf8");
    }
  }

  if (opts.failOn && SEVERITY_RANK[opts.failOn]) {
    const threshold = SEVERITY_RANK[opts.failOn];
    const failing = result.findings.filter((f) => (SEVERITY_RANK[f.severity] || 0) >= threshold);
    if (failing.length > 0) {
      process.exit(2);
    }
  }
  process.exit(0);
}

if (require.main === module) {
  main();
}

module.exports = {
  SCANNER_VERSION,
  redactSecret,
  shannonEntropy,
  scanDirectory,
  toSarif,
};

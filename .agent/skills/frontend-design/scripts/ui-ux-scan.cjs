#!/usr/bin/env node

/**
 * Report-Only UI/UX Static Scanner (Web & Mobile)
 *
 * Guarantees:
 *   - Zero dependencies, Node >= 18, cross-platform.
 *   - Static analysis only: never executes target code, never makes network calls,
 *     never installs anything, and never prints raw secret values.
 *   - Default run prints text to stdout and creates NO files.
 *   - `--out` may write ONLY to `<target-dir>/docs/reports/UI_UX_AUDIT_REPORT.md`
 *     and ONLY when `<target-dir>/.gitignore` already ignores `docs/reports/`.
 *
 * Usage:
 *   node frontend-design/scripts/ui-ux-scan.cjs <target-dir> [--format text|json|md] [--out <file>] [--fail-on high|medium|low]
 */

const fs = require("node:fs");
const path = require("node:path");

const MAX_FILE_BYTES = 1024 * 1024; // 1 MB
const MAX_HITS_PER_RULE = 50;
const SEVERITY_RANK = { low: 1, medium: 2, high: 3 };

const SKIP_DIRS = new Set([
  "node_modules",
  ".git",
  "dist",
  "build",
  ".next",
  "out",
  "coverage",
  "vendor",
  "Pods",
]);

const SCAN_EXTS = new Set([
  ".tsx",
  ".jsx",
  ".ts",
  ".js",
  ".vue",
  ".svelte",
  ".astro",
  ".html",
  ".css",
  ".scss",
  ".dart",
]);

const COMPONENT_EXTS = new Set([".tsx", ".jsx", ".vue", ".svelte", ".astro", ".html"]);
const STYLE_EXTS = new Set([".css", ".scss"]);
const CODE_EXTS = new Set([".tsx", ".jsx", ".ts", ".js", ".vue", ".svelte", ".astro"]);

const RULES = {
  "UX-A11Y-01": { severity: "medium", wcag: "1.1.1", verify: "Confirm whether the image is informative (needs descriptive alt) or decorative (use alt=\"\")." },
  "UX-A11Y-02": { severity: "high", wcag: "4.1.2", verify: "Confirm button/link has visible text, aria-label, aria-labelledby, title, or sr-only label." },
  "UX-A11Y-03": { severity: "high", wcag: "2.1.1", verify: "Replace clickable div/span with <button>, or verify role, tabIndex={0}, and Enter/Space key handler." },
  "UX-A11Y-04": { severity: "high", wcag: "2.4.7", verify: "Verify a visible focus-visible ring or custom focus style replaces the removed outline." },
  "UX-A11Y-05": { severity: "high", wcag: "1.3.1/3.3.2", verify: "Verify control is wrapped in or linked to a <label> (htmlFor/for) or has aria-label/aria-labelledby." },
  "UX-A11Y-06": { severity: "high", wcag: "1.4.4", verify: "Remove user-scalable=no / maximum-scale=1 so users can pinch-zoom to 200%+." },
  "UX-A11Y-07": { severity: "medium", wcag: "3.1.1", verify: "Add a valid lang attribute (e.g., lang=\"en\") to the root <html> element." },
  "UX-A11Y-08": { severity: "medium", wcag: "2.4.3", verify: "Remove positive tabIndex values; rely on natural DOM order or tabIndex={0}/{-1}." },
  "UX-A11Y-09": { severity: "medium", wcag: "4.1.2", verify: "Replace <a href=\"#\"> or javascript: links with a native <button type=\"button\">." },
  "UX-A11Y-10": { severity: "medium", wcag: "1.4.2", verify: "Add muted and/or controls to autoplaying media, or disable autoplay." },
  "UX-RESP-01": { severity: "low", wcag: "N/A", verify: "Prefer 100dvh / h-dvh / min-h-dvh over 100vh / h-screen to avoid mobile browser bar clipping." },
  "UX-RESP-02": { severity: "medium", wcag: "N/A", verify: "Check if fixed width >= 300px overflows 360px/390px viewports; pair with max-w-full or responsive classes." },
  "UX-RESP-03": { severity: "medium", wcag: "N/A", verify: "Increase readable UI text to >= 12px (ideally 14px–16px for body text)." },
  "UX-RESP-04": { severity: "low", wcag: "2.5.8", verify: "Verify interactive hit target is >= 24px (WCAG 2.5.8 minimum) and >= 44px on touch devices." },
  "UX-RESP-05": { severity: "medium", wcag: "N/A", verify: "Add <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\" /> in the HTML head." },
  "UX-CLS-01": { severity: "medium", wcag: "N/A", verify: "Reserve explicit width/height, fill, or aspect-ratio to prevent Cumulative Layout Shift." },
  "UX-THEME-01": { severity: "low", wcag: "N/A", verify: "Replace hard-coded hex/rgb colors with semantic theme tokens for light/dark contrast." },
  "UX-MOTION-01": { severity: "low", wcag: "2.3.3", verify: "Add prefers-reduced-motion media query or Tailwind motion-reduce: variants for animations." },
  "UX-MOB-01": { severity: "high", wcag: "4.1.2", verify: "Add accessibilityLabel and accessibilityRole=\"button\" to icon/image Pressable/Touchable controls." },
  "UX-MOB-02": { severity: "medium", wcag: "1.4.4", verify: "Remove allowFontScaling={false} so OS dynamic text sizing works for low-vision users." },
  "UX-MOB-03": { severity: "medium", wcag: "N/A", verify: "Replace ScrollView + .map() with FlatList or FlashList for virtualized list rendering." },
  "UX-MOB-04": { severity: "low", wcag: "N/A", verify: "Wrap screens with SafeAreaView / SafeAreaProvider or useSafeAreaInsets to avoid notch/bar overlap." },
  "UX-MOB-05": { severity: "medium", wcag: "4.1.2", verify: "Add tooltip to Flutter IconButton and wrap custom GestureDetector targets in Semantics." },
};

function redactSnippet(line) {
  let s = String(line || "").trim().replace(/\s+/g, " ");
  s = s.replace(/(eyJ[A-Za-z0-9_-]{8})[A-Za-z0-9._-]+/g, "$1...[REDACTED]");
  s = s.replace(/((?:sb_secret_|sb_publishable_|sk_live_|sk_test_|ghp_|AKIA)[A-Za-z0-9_-]{4})[A-Za-z0-9_-]+/g, "$1...[REDACTED]");
  if (s.length > 120) s = s.slice(0, 117) + "...";
  return s;
}

function lineNumberAt(content, index) {
  let line = 1;
  for (let i = 0; i < index; i++) {
    if (content.charCodeAt(i) === 10) line++;
  }
  return line;
}

function getLineText(lines, lineNo) {
  return lines[lineNo - 1] || "";
}

function isGitignoreIgnoringReports(targetDir) {
  const giPath = path.join(targetDir, ".gitignore");
  if (!fs.existsSync(giPath)) return false;
  const content = fs.readFileSync(giPath, "utf8");
  return content.split(/\r?\n/).some((raw) => {
    const line = raw.trim();
    if (!line || line.startsWith("#")) return false;
    return /^\/?docs\/reports\/?$/.test(line) || /^\/?docs\/reports\/\*$/.test(line);
  });
}

function scanTarget(targetDir) {
  const absTarget = path.resolve(targetDir);
  if (!fs.existsSync(absTarget) || !fs.statSync(absTarget).isDirectory()) {
    throw new Error(`Target directory does not exist or is not a directory: ${absTarget}`);
  }

  const hitsByRule = new Map();
  const totalCountByRule = new Map();
  const cappedRules = new Set();
  const scannedTypes = new Set();
  const skippedTypes = new Set();
  let scannedFileCount = 0;
  let skippedLargeFiles = 0;

  // Project-level trackers
  let hasAnyAnimation = false;
  let hasReducedMotion = false;
  let firstAnimationLoc = null;
  let hasReactNativeScreens = false;
  let hasSafeArea = false;
  let firstRnScreenLoc = null;

  function addHit(ruleId, relFile, lineNo, rawSnippet) {
    const meta = RULES[ruleId];
    const prevCount = totalCountByRule.get(ruleId) || 0;
    totalCountByRule.set(ruleId, prevCount + 1);
    if (!hitsByRule.has(ruleId)) hitsByRule.set(ruleId, []);
    const bucket = hitsByRule.get(ruleId);
    if (bucket.length >= MAX_HITS_PER_RULE) {
      cappedRules.add(ruleId);
      return;
    }
    bucket.push({
      ruleId,
      severity: meta.severity,
      location: `${relFile}:${lineNo}`,
      snippet: redactSnippet(rawSnippet),
      wcag: meta.wcag,
      howToVerify: meta.verify,
    });
  }

  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, entry.name);
      const relPath = path.relative(absTarget, fullPath).replace(/\\/g, "/");
      if (entry.isDirectory()) {
        if (
          SKIP_DIRS.has(entry.name) ||
          relPath === "android/build" ||
          relPath.endsWith("/android/build") ||
          relPath === "ios/build" ||
          relPath.endsWith("/ios/build")
        ) {
          continue;
        }
        walk(fullPath);
        continue;
      }
      if (!entry.isFile()) continue;

      const ext = path.extname(entry.name).toLowerCase() || "(no-ext)";
      if (!SCAN_EXTS.has(ext)) {
        skippedTypes.add(ext);
        continue;
      }

      const stat = fs.statSync(fullPath);
      if (stat.size > MAX_FILE_BYTES) {
        skippedLargeFiles++;
        continue;
      }

      scannedTypes.add(ext);
      scannedFileCount++;
      let content;
      try {
        content = fs.readFileSync(fullPath, "utf8");
      } catch {
        continue;
      }

      const lines = content.split(/\r?\n/);

      // Project-level motion tracking
      if (/prefers-reduced-motion|motion-reduce:/i.test(content)) {
        hasReducedMotion = true;
      }
      if (!hasAnyAnimation) {
        const animMatch = /@keyframes\s+|animation\s*:|\banimate-(?:spin|bounce|pulse|ping)\b/.exec(content);
        if (animMatch) {
          hasAnyAnimation = true;
          const ln = lineNumberAt(content, animMatch.index);
          firstAnimationLoc = { file: relPath, line: ln, text: getLineText(lines, ln) };
        }
      }

      // Project-level RN SafeArea tracking
      if (/from\s+["']react-native["']/.test(content)) {
        if (/SafeAreaView|useSafeAreaInsets|SafeAreaProvider/.test(content)) {
          hasSafeArea = true;
        }
        if (/<(?:View|ScrollView|FlatList)\b/.test(content) && !firstRnScreenLoc) {
          hasReactNativeScreens = true;
          const m = /<(?:View|ScrollView|FlatList)\b/.exec(content);
          const ln = lineNumberAt(content, m.index);
          firstRnScreenLoc = { file: relPath, line: ln, text: getLineText(lines, ln) };
        }
      } else if (/SafeAreaView|useSafeAreaInsets|SafeAreaProvider/.test(content)) {
        hasSafeArea = true;
      }

      // Collect <label htmlFor/for="id"> IDs in file for UX-A11Y-05
      const labeledIds = new Set();
      for (const lm of content.matchAll(/<label\b[^>]*\b(?:htmlFor|for)\s*=\s*["']([^"']+)["']/gi)) {
        labeledIds.add(lm[1]);
      }

      // 1. Component / HTML rules
      if (COMPONENT_EXTS.has(ext)) {
        // UX-A11Y-01: <img without alt=
        for (const m of content.matchAll(/<img\b([^>]*?)>/gi)) {
          const attrs = m[1];
          if (!/\balt\s*=/.test(attrs)) {
            const ln = lineNumberAt(content, m.index);
            addHit("UX-A11Y-01", relPath, ln, m[0]);
          }
          // UX-CLS-01: <img without width/height, fill, or aspect-
          const hasDims = /\bwidth\s*=/.test(attrs) && /\bheight\s*=/.test(attrs);
          const hasFillOrAspect = /\bfill\b|\baspect-|\bsize-\d|\bw-\d|\bh-\d/.test(attrs);
          if (!hasDims && !hasFillOrAspect) {
            const ln = lineNumberAt(content, m.index);
            addHit("UX-CLS-01", relPath, ln, m[0]);
          }
        }

        // UX-CLS-01 for Next.js <Image
        for (const m of content.matchAll(/<Image\b([^>]*?)>/g)) {
          const attrs = m[1];
          const hasDims = /\bwidth\s*=/.test(attrs) && /\bheight\s*=/.test(attrs);
          const hasFillOrAspect = /\bfill\b|\baspect-/.test(attrs);
          if (!hasDims && !hasFillOrAspect) {
            const ln = lineNumberAt(content, m.index);
            addHit("UX-CLS-01", relPath, ln, m[0]);
          }
        }

        // UX-A11Y-02: icon-only button/link with no accessible name
        for (const m of content.matchAll(/<(button|Button|a)\b([^>]*)>([\s\S]*?)<\/\1>/g)) {
          const attrs = m[2];
          const inner = m[3];
          if (/\b(?:aria-label|aria-labelledby|title)\s*=/.test(attrs)) continue;
          if (/sr-only/.test(inner)) continue;
          const hasIconChild = /<(?:svg|[A-Z][A-Za-z0-9]*Icon|Icon)\b/.test(inner);
          const strippedText = inner.replace(/<[^>]+>/g, "").replace(/\{[^}]*\}/g, "").trim();
          if (hasIconChild && strippedText.length === 0) {
            const ln = lineNumberAt(content, m.index);
            addHit("UX-A11Y-02", relPath, ln, getLineText(lines, ln));
          }
        }

        // UX-A11Y-03: div/span with onClick/@click and no role/tabIndex/key handler
        for (const m of content.matchAll(/<(div|span)\b([^>]*?(?:onClick|@click)[^>]*)>/g)) {
          const attrs = m[2];
          const hasRole = /\brole\s*=/.test(attrs);
          const hasTab = /\b(?:tabIndex|tabindex)\s*=/.test(attrs);
          const hasKey = /\b(?:onKeyDown|onKeyUp|onKeyPress|@keydown|@keyup)\s*=/.test(attrs);
          if (!(hasRole && hasTab && hasKey)) {
            const ln = lineNumberAt(content, m.index);
            addHit("UX-A11Y-03", relPath, ln, m[0]);
          }
        }

        // UX-A11Y-05: form control without label/aria-label/aria-labelledby
        for (const m of content.matchAll(/<(input|select|textarea)\b([^>]*?)>/gi)) {
          const tag = m[1].toLowerCase();
          const attrs = m[2];
          if (tag === "input" && /\btype\s*=\s*["'](?:hidden|submit|button|reset)["']/i.test(attrs)) continue;
          if (/\b(?:aria-label|aria-labelledby|title)\s*=/.test(attrs)) continue;
          const idMatch = attrs.match(/\bid\s*=\s*["']([^"']+)["']/);
          if (idMatch && labeledIds.has(idMatch[1])) continue;
          // Check if wrapped directly inside <label>...</label>
          const before = content.slice(Math.max(0, m.index - 200), m.index);
          const lastOpenLabel = before.lastIndexOf("<label");
          const lastCloseLabel = before.lastIndexOf("</label");
          if (lastOpenLabel !== -1 && lastOpenLabel > lastCloseLabel) continue;
          const ln = lineNumberAt(content, m.index);
          addHit("UX-A11Y-05", relPath, ln, m[0]);
        }

        // UX-A11Y-06: zoom blocked
        for (const m of content.matchAll(/(?:user-scalable\s*=\s*(?:no|0)|maximum-scale\s*=\s*1(?:\.0)?(?=[,"'\s;]|$))/gi)) {
          const ln = lineNumberAt(content, m.index);
          addHit("UX-A11Y-06", relPath, ln, getLineText(lines, ln));
        }

        // UX-A11Y-07: missing lang on <html
        for (const m of content.matchAll(/<html\b([^>]*)>/gi)) {
          if (!/\blang\s*=/.test(m[1])) {
            const ln = lineNumberAt(content, m.index);
            addHit("UX-A11Y-07", relPath, ln, m[0]);
          }
        }

        // UX-A11Y-08: positive tabindex
        for (const m of content.matchAll(/\b(?:tabIndex|tabindex)\s*=\s*(?:\{\s*([1-9]\d*)\s*\}|["']([1-9]\d*)["'])/g)) {
          const ln = lineNumberAt(content, m.index);
          addHit("UX-A11Y-08", relPath, ln, getLineText(lines, ln));
        }

        // UX-A11Y-09: anchor with href="#" or javascript:
        for (const m of content.matchAll(/<a\b[^>]*\bhref\s*=\s*["'](?:#|javascript:[^"']*)["'][^>]*>/gi)) {
          const ln = lineNumberAt(content, m.index);
          addHit("UX-A11Y-09", relPath, ln, m[0]);
        }

        // UX-A11Y-10: autoplay media without muted or controls
        for (const m of content.matchAll(/<(video|audio)\b([^>]*\bautoPlay\b[^>]*)>/gi)) {
          const attrs = m[2];
          if (!/\bmuted\b/i.test(attrs) && !/\bcontrols\b/i.test(attrs)) {
            const ln = lineNumberAt(content, m.index);
            addHit("UX-A11Y-10", relPath, ln, m[0]);
          }
        }

        // UX-RESP-04: very small interactive targets on button/Button/a
        for (const m of content.matchAll(/<(button|Button|a)\b([^>]*\b(?:size-[1-6]|(?:w-[1-6]\s+h-[1-6])|(?:h-[1-6]\s+w-[1-6]))\b[^>]*)>/g)) {
          const ln = lineNumberAt(content, m.index);
          addHit("UX-RESP-04", relPath, ln, m[0]);
        }

        // UX-RESP-05: HTML head missing viewport meta
        if (/<head\b/i.test(content) && !/<meta\b[^>]*name\s*=\s*["']viewport["']/i.test(content)) {
          const hm = /<head\b/i.exec(content);
          const ln = lineNumberAt(content, hm.index);
          addHit("UX-RESP-05", relPath, ln, getLineText(lines, ln));
        }

        // UX-THEME-01: hard-coded hex/rgb colors in component styling (not token files)
        const baseLower = path.basename(relPath).toLowerCase();
        if (!baseLower.includes("theme") && !baseLower.includes("token")) {
          for (const m of content.matchAll(/(?:className|class|style)\s*=\s*(?:\{\{[^}]*(?:#[0-9a-fA-F]{3,8}|rgba?\([^)]+\))[^}]*\}\}|["'][^"']*(?:bg|text|border)-\[(?:#[0-9a-fA-F]{3,8}|rgba?\([^)]+\))\][^"']*["'])/g)) {
            const ln = lineNumberAt(content, m.index);
            addHit("UX-THEME-01", relPath, ln, getLineText(lines, ln));
          }
        }
      }

      // 2. Shared CSS / Component rules (UX-A11Y-04, UX-RESP-01, UX-RESP-02, UX-RESP-03)
      if (COMPONENT_EXTS.has(ext) || STYLE_EXTS.has(ext)) {
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          const ln = i + 1;

          // UX-A11Y-04: outline removed without focus-visible/ring replacement
          if (/\boutline-none\b|outline\s*:\s*(?:none|0)\b/.test(line)) {
            const windowText = lines.slice(Math.max(0, i - 1), Math.min(lines.length, i + 3)).join(" ");
            if (!/focus-visible|focus:ring|ring-/.test(windowText)) {
              addHit("UX-A11Y-04", relPath, ln, line);
            }
          }

          // UX-RESP-01: 100vh / h-screen
          if (/\b100vh\b|\bh-screen\b/.test(line) && !/dvh|svh/.test(line)) {
            addHit("UX-RESP-01", relPath, ln, line);
          }

          // UX-RESP-02: large fixed widths >= 300px without max-w-
          const wMatch = line.match(/(?:\b(?:w|min-w)-\[(\d+)px\]|\b(?:width|min-width)\s*:\s*(\d+)px)/);
          if (wMatch) {
            const px = Number(wMatch[1] || wMatch[2]);
            if (px >= 300 && !/max-w-|max-width/.test(line)) {
              addHit("UX-RESP-02", relPath, ln, line);
            }
          }

          // UX-RESP-03: text under 12px
          const fsMatch = line.match(/(?:\btext-\[(\d+)px\]|font-size\s*:\s*(\d+)px)/);
          if (fsMatch) {
            const px = Number(fsMatch[1] || fsMatch[2]);
            if (px > 0 && px < 12) {
              addHit("UX-RESP-03", relPath, ln, line);
            }
          }
        }
      }

      // 3. React Native mobile rules (UX-MOB-01, UX-MOB-02, UX-MOB-03)
      if (CODE_EXTS.has(ext)) {
        // UX-MOB-01: Pressable/Touchable* wrapping icon/image without accessibilityLabel/accessibilityRole
        for (const m of content.matchAll(/<(Pressable|TouchableOpacity|TouchableHighlight|TouchableWithoutFeedback)\b([^>]*)>([\s\S]*?)<\/\1>/g)) {
          const attrs = m[2];
          const inner = m[3];
          if (/\baccessibilityLabel\s*=/.test(attrs) && /\baccessibilityRole\s*=/.test(attrs)) continue;
          const hasIconOrImg = /<(?:Image|Icon|[A-Z][A-Za-z0-9]*Icon|Ionicons|MaterialIcons|Feather)\b/.test(inner);
          const hasText = /<Text\b/.test(inner);
          if (hasIconOrImg && !hasText) {
            const ln = lineNumberAt(content, m.index);
            addHit("UX-MOB-01", relPath, ln, getLineText(lines, ln));
          }
        }

        // UX-MOB-02: allowFontScaling={false}
        for (const m of content.matchAll(/allowFontScaling\s*=\s*\{\s*false\s*\}/g)) {
          const ln = lineNumberAt(content, m.index);
          addHit("UX-MOB-02", relPath, ln, getLineText(lines, ln));
        }

        // UX-MOB-03: ScrollView rendering .map()
        for (const m of content.matchAll(/<ScrollView\b[^>]*>([\s\S]*?)<\/ScrollView>/g)) {
          if (/\.map\s*\(/.test(m[1])) {
            const ln = lineNumberAt(content, m.index);
            addHit("UX-MOB-03", relPath, ln, getLineText(lines, ln));
          }
        }
      }

      // 4. Flutter mobile rules (UX-MOB-05)
      if (ext === ".dart") {
        for (const m of content.matchAll(/\bIconButton\s*\(/g)) {
          let depth = 1;
          let pos = m.index + m[0].length;
          while (pos < content.length && depth > 0) {
            const ch = content[pos];
            if (ch === "(") depth++;
            else if (ch === ")") depth--;
            pos++;
          }
          const argsSlice = content.slice(m.index + m[0].length, pos - 1);
          if (!/\btooltip\s*:/.test(argsSlice)) {
            const ln = lineNumberAt(content, m.index);
            addHit("UX-MOB-05", relPath, ln, getLineText(lines, ln));
          }
        }
        for (const m of content.matchAll(/\bGestureDetector\s*\(/g)) {
          const before = content.slice(Math.max(0, m.index - 150), m.index);
          if (!/\bSemantics\s*\(/.test(before)) {
            const ln = lineNumberAt(content, m.index);
            addHit("UX-MOB-05", relPath, ln, getLineText(lines, ln));
          }
        }
      }
    }
  }

  walk(absTarget);

  // Project-level rules
  if (hasAnyAnimation && !hasReducedMotion && firstAnimationLoc) {
    addHit("UX-MOTION-01", firstAnimationLoc.file, firstAnimationLoc.line, firstAnimationLoc.text);
  }
  if (hasReactNativeScreens && !hasSafeArea && firstRnScreenLoc) {
    addHit("UX-MOB-04", firstRnScreenLoc.file, firstRnScreenLoc.line, firstRnScreenLoc.text);
  }

  const candidates = [];
  for (const ruleId of Object.keys(RULES)) {
    const list = hitsByRule.get(ruleId) || [];
    candidates.push(...list);
  }

  const ruleCounts = {};
  for (const [ruleId, count] of totalCountByRule.entries()) {
    ruleCounts[ruleId] = { count, capped: cappedRules.has(ruleId) };
  }

  return {
    targetDir: absTarget,
    scannedFileCount,
    skippedLargeFiles,
    scannedFileTypes: Array.from(scannedTypes).sort(),
    skippedFileTypes: Array.from(skippedTypes).sort(),
    totalCandidates: candidates.length,
    ruleCounts,
    candidates,
  };
}

function formatText(report) {
  const out = [];
  out.push("=== UI/UX Static Candidate Scanner (Report-Only) ===");
  out.push(`Target             : ${report.targetDir}`);
  out.push(`Files scanned      : ${report.scannedFileCount} (skipped >1MB: ${report.skippedLargeFiles})`);
  out.push(`Scanned file types : ${report.scannedFileTypes.join(", ") || "none"}`);
  out.push(`Skipped file types : ${report.skippedFileTypes.join(", ") || "none"}`);
  out.push(`Total candidates   : ${report.totalCandidates}`);
  out.push("");
  out.push("Per-rule counts:");
  const keys = Object.keys(report.ruleCounts);
  if (keys.length === 0) {
    out.push("  (0 candidates found)");
  } else {
    for (const k of keys) {
      const info = report.ruleCounts[k];
      out.push(`  ${k}: ${info.count}${info.capped ? ` (capped at ${MAX_HITS_PER_RULE})` : ""}`);
    }
  }
  if (report.candidates.length > 0) {
    out.push("");
    out.push("Candidates (verify each in source before marking confirmed):");
    for (const c of report.candidates) {
      out.push(`- [${c.ruleId}] (${c.severity}, WCAG ${c.wcag}) ${c.location}`);
      out.push(`    Snippet : ${c.snippet}`);
      out.push(`    Verify  : ${c.howToVerify}`);
    }
  }
  return out.join("\n") + "\n";
}

function formatMarkdown(report) {
  const out = [];
  out.push("# UI/UX Audit Report (Report-Only — No UI Code Modified)");
  out.push("");
  out.push("## Scanner Summary");
  out.push(`- **Files Scanned:** ${report.scannedFileCount} (skipped >1 MB: ${report.skippedLargeFiles})`);
  out.push(`- **Scanned File Types:** ${report.scannedFileTypes.join(", ") || "none"}`);
  out.push(`- **Skipped File Types (not scanned):** ${report.skippedFileTypes.join(", ") || "none"}`);
  out.push(`- **Total Candidates:** ${report.totalCandidates}`);
  out.push("");
  out.push("## Candidate Findings (Verify Before Confirming)");
  if (report.candidates.length === 0) {
    out.push("No static UI/UX candidates detected. Complete `CHECKLIST.md` for manual/runtime checks.");
  } else {
    out.push("| Rule ID | Severity | Location | WCAG | Snippet | How to Verify |");
    out.push("| :--- | :--- | :--- | :--- | :--- | :--- |");
    for (const c of report.candidates) {
      const esc = (s) => String(s).replace(/\|/g, "\\|");
      out.push(`| ${c.ruleId} | \`${c.severity}\` | \`${esc(c.location)}\` | ${c.wcag} | \`${esc(c.snippet)}\` | ${esc(c.howToVerify)} |`);
    }
  }
  return out.join("\n") + "\n";
}

function main(argv) {
  const args = argv.slice(2);
  let targetDir = null;
  let format = "text";
  let outFile = null;
  let failOn = null;

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--format" && args[i + 1]) {
      format = args[++i];
    } else if (a.startsWith("--format=")) {
      format = a.split("=")[1];
    } else if (a === "--out" && args[i + 1]) {
      outFile = args[++i];
    } else if (a.startsWith("--out=")) {
      outFile = a.split("=")[1];
    } else if (a === "--fail-on" && args[i + 1]) {
      failOn = args[++i];
    } else if (a.startsWith("--fail-on=")) {
      failOn = a.split("=")[1];
    } else if (!a.startsWith("-") && !targetDir) {
      targetDir = a;
    }
  }

  if (!targetDir) {
    console.error("Usage: node frontend-design/scripts/ui-ux-scan.cjs <target-dir> [--format text|json|md] [--out <file>] [--fail-on high|medium|low]");
    return 1;
  }
  if (!["text", "json", "md"].includes(format)) {
    console.error(`Invalid --format '${format}'. Expected text, json, or md.`);
    return 1;
  }
  if (failOn && !SEVERITY_RANK[failOn]) {
    console.error(`Invalid --fail-on '${failOn}'. Expected high, medium, or low.`);
    return 1;
  }

  const absTarget = path.resolve(process.cwd(), targetDir);

  if (outFile) {
    const expectedOut = path.resolve(absTarget, "docs", "reports", "UI_UX_AUDIT_REPORT.md");
    const requestedOut = path.resolve(process.cwd(), outFile);
    if (requestedOut !== expectedOut) {
      console.error(`Refused --out: output is allowed ONLY at '${expectedOut}', got '${requestedOut}'.`);
      return 1;
    }
    if (!isGitignoreIgnoringReports(absTarget)) {
      console.error("Refused --out: target .gitignore does not ignore 'docs/reports/'. Add 'docs/reports/' to .gitignore first.");
      return 1;
    }
  }

  const report = scanTarget(absTarget);
  const rendered =
    format === "json"
      ? JSON.stringify(report, null, 2) + "\n"
      : format === "md"
        ? formatMarkdown(report)
        : formatText(report);

  if (outFile) {
    const requestedOut = path.resolve(process.cwd(), outFile);
    fs.mkdirSync(path.dirname(requestedOut), { recursive: true });
    fs.writeFileSync(requestedOut, rendered, "utf8");
    console.log(`Wrote UI/UX report to ${requestedOut}`);
  } else {
    process.stdout.write(rendered);
  }

  if (failOn) {
    const minRank = SEVERITY_RANK[failOn];
    const hasFailure = report.candidates.some((c) => SEVERITY_RANK[c.severity] >= minRank);
    if (hasFailure) return 2;
  }
  return 0;
}

if (require.main === module) {
  process.exit(main(process.argv));
}

module.exports = { RULES, scanTarget, isGitignoreIgnoringReports, redactSnippet };

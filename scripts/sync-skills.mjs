#!/usr/bin/env node

import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const REPO_ROOT = path.resolve(__dirname, '..')
const SKILLS_DEST = path.join(REPO_ROOT, '.agent', 'skills')
const CLAUDE_SYMLINK = path.join(REPO_ROOT, '.claude', 'skills')

const UPSTREAM_REPO =
  process.env.SKILLS_REPO ||
  'https://github.com/josiahdev1/josiah-dev-skills.git'
const DEFAULT_REF = 'main'

const EXCLUDED_DIRS = new Set([
  '.git',
  '.github',
  'node_modules',
  'image',
  'examples',
  'scripts',
])

const PRESERVED_LOCAL_FILES = new Set(['NEXTJS_STARTER_OVERRIDES.md'])

function parseSemver(tag) {
  const match = /^v?(\d+)\.(\d+)\.(\d+)(?:-(.+))?$/.exec(tag)
  if (!match) return null
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    prerelease: match[4] ?? '',
  }
}

function compareSemverDesc(a, b) {
  const pa = parseSemver(a)
  const pb = parseSemver(b)
  if (!pa && !pb) return b.localeCompare(a)
  if (!pa) return 1
  if (!pb) return -1
  if (pa.major !== pb.major) return pb.major - pa.major
  if (pa.minor !== pb.minor) return pb.minor - pa.minor
  if (pa.patch !== pb.patch) return pb.patch - pa.patch
  if (!pa.prerelease && pb.prerelease) return -1
  if (pa.prerelease && !pb.prerelease) return 1
  return pb.prerelease.localeCompare(pa.prerelease)
}

function resolveLatestTag() {
  try {
    const out = execFileSync(
      'git',
      ['ls-remote', '--tags', '--refs', UPSTREAM_REPO],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }
    )
    const tags = out
      .split(/\r?\n/)
      .map((line) => line.trim().split(/\s+/)[1])
      .filter(Boolean)
      .map((ref) => ref.replace(/^refs\/tags\//, ''))
      .filter((tag) => parseSemver(tag) !== null)

    if (tags.length > 0) {
      tags.sort(compareSemverDesc)
      return tags[0]
    }
  } catch (err) {
    console.warn(
      `[skills:sync] Could not query remote tags (${err.message}); falling back to ${DEFAULT_REF}.`
    )
  }
  return DEFAULT_REF
}

function resolveTargetRef() {
  const refIdx = process.argv.indexOf('--ref')
  if (refIdx !== -1 && process.argv[refIdx + 1]) {
    return process.argv[refIdx + 1]
  }
  if (process.argv.includes('--latest-tag')) {
    return resolveLatestTag()
  }
  if (process.env.SKILLS_REF) {
    return process.env.SKILLS_REF
  }
  return DEFAULT_REF
}

function extractReferencedEntries(skillMdPath) {
  const referencedDirs = new Set()
  const referencedFiles = new Set()
  if (!fs.existsSync(skillMdPath)) {
    return { referencedDirs, referencedFiles }
  }
  const content = fs.readFileSync(skillMdPath, 'utf8')
  const linkRegex = /\]\(([^)#\s]+)(?:#[^)]*)?\)/g
  let match
  while ((match = linkRegex.exec(content)) !== null) {
    const target = match[1].replace(/^\.\//, '')
    if (
      target.startsWith('http://') ||
      target.startsWith('https://') ||
      target.startsWith('mailto:') ||
      target.startsWith('..')
    ) {
      continue
    }
    const parts = target.split('/')
    if (parts.length > 1) {
      referencedDirs.add(parts[0])
    } else if (parts[0]) {
      referencedFiles.add(parts[0])
    }
  }
  return { referencedDirs, referencedFiles }
}

function discoverUpstreamEntries(tmpDir) {
  const rootSkillMd = path.join(tmpDir, 'SKILL.md')
  if (!fs.existsSync(rootSkillMd)) {
    throw new Error('Expected root file "SKILL.md" not found in upstream repo.')
  }

  const { referencedDirs, referencedFiles } =
    extractReferencedEntries(rootSkillMd)

  const syncFiles = ['SKILL.md']
  const syncDirs = []

  const entries = fs.readdirSync(tmpDir, { withFileTypes: true })
  for (const entry of entries) {
    const name = entry.name
    if (entry.isDirectory()) {
      if (EXCLUDED_DIRS.has(name) || name.startsWith('.')) {
        continue
      }
      const hasSkillMd = fs.existsSync(path.join(tmpDir, name, 'SKILL.md'))
      if (hasSkillMd || referencedDirs.has(name)) {
        syncDirs.push(name)
      }
    } else if (entry.isFile()) {
      if (name !== 'SKILL.md' && referencedFiles.has(name)) {
        syncFiles.push(name)
      }
    }
  }

  syncFiles.sort()
  syncDirs.sort()
  return { syncFiles, syncDirs }
}

function pruneStaleEntries(validFiles, validDirs) {
  const existing = fs.readdirSync(SKILLS_DEST, { withFileTypes: true })
  for (const entry of existing) {
    const name = entry.name
    if (PRESERVED_LOCAL_FILES.has(name)) {
      continue
    }
    const fullPath = path.join(SKILLS_DEST, name)
    if (entry.isDirectory() && !validDirs.has(name)) {
      fs.rmSync(fullPath, { recursive: true, force: true })
      console.log(`[skills:sync] Removed stale dir:  .agent/skills/${name}/`)
    } else if (entry.isFile() && !validFiles.has(name)) {
      fs.rmSync(fullPath, { force: true })
      console.log(`[skills:sync] Removed stale file: .agent/skills/${name}`)
    }
  }
}

function verifyClaudeSymlink() {
  try {
    const stat = fs.lstatSync(CLAUDE_SYMLINK)
    if (stat.isSymbolicLink()) {
      const target = fs.readlinkSync(CLAUDE_SYMLINK)
      console.log(`[skills:sync] Symlink intact: .claude/skills -> ${target}`)
    } else {
      console.warn(
        '[skills:sync] Warning: .claude/skills exists but is not a symlink.'
      )
    }
  } catch {
    console.warn(
      '[skills:sync] Note: .claude/skills symlink not found (skipping symlink check).'
    )
  }
}

function main() {
  const targetRef = resolveTargetRef()
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'josiah-skills-sync-'))

  console.log(`[skills:sync] Upstream: ${UPSTREAM_REPO}`)
  console.log(`[skills:sync] Ref:      ${targetRef}`)

  try {
    execFileSync(
      'git',
      [
        'clone',
        '--depth',
        '1',
        '--branch',
        targetRef,
        '--single-branch',
        UPSTREAM_REPO,
        tmpDir,
      ],
      { stdio: 'inherit' }
    )

    const { syncFiles, syncDirs } = discoverUpstreamEntries(tmpDir)

    fs.mkdirSync(SKILLS_DEST, { recursive: true })

    for (const file of syncFiles) {
      const src = path.join(tmpDir, file)
      const dest = path.join(SKILLS_DEST, file)
      fs.copyFileSync(src, dest)
      console.log(`[skills:sync] Synced file: .agent/skills/${file}`)
    }

    for (const dir of syncDirs) {
      const src = path.join(tmpDir, dir)
      const dest = path.join(SKILLS_DEST, dir)
      fs.rmSync(dest, { recursive: true, force: true })
      fs.cpSync(src, dest, { recursive: true })
      console.log(`[skills:sync] Synced dir:  .agent/skills/${dir}/`)
    }

    pruneStaleEntries(new Set(syncFiles), new Set(syncDirs))

    for (const localFile of PRESERVED_LOCAL_FILES) {
      const fullPath = path.join(SKILLS_DEST, localFile)
      if (fs.existsSync(fullPath)) {
        console.log(`[skills:sync] Preserved:   .agent/skills/${localFile}`)
      }
    }

    verifyClaudeSymlink()
    console.log(
      `[skills:sync] Done! Synced ${syncDirs.length} directories and ${syncFiles.length} root files at ${targetRef}.`
    )
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  }
}

main()

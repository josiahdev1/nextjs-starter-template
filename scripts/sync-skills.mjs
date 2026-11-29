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
const FALLBACK_REF = 'v2.0.0'

const SYNC_FILES = ['SKILL.md']
const SYNC_DIRS = [
  'engineering-skills',
  'frontend-design',
  'web-backend-engineering',
  'mobile-engineering',
  'security-audit',
  'supabase',
  'supabase-postgres-best-practices',
  'supabase-realtime-data',
  'github-writing-templates',
  'github-stacked-prs',
]

const PRESERVED_LOCAL_FILES = ['NEXTJS_STARTER_OVERRIDES.md']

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

function resolveRefArg() {
  const refIdx = process.argv.indexOf('--ref')
  if (refIdx !== -1 && process.argv[refIdx + 1]) {
    return process.argv[refIdx + 1]
  }
  if (process.env.SKILLS_REF) {
    return process.env.SKILLS_REF
  }
  return null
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
      `[skills:sync] Could not query remote tags (${err.message}); falling back to ${FALLBACK_REF}.`
    )
  }
  return FALLBACK_REF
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
  const targetRef = resolveRefArg() || resolveLatestTag()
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

    fs.mkdirSync(SKILLS_DEST, { recursive: true })

    for (const file of SYNC_FILES) {
      const src = path.join(tmpDir, file)
      const dest = path.join(SKILLS_DEST, file)
      if (!fs.existsSync(src)) {
        throw new Error(
          `Expected root file "${file}" not found in upstream repo.`
        )
      }
      fs.copyFileSync(src, dest)
      console.log(`[skills:sync] Synced file: .agent/skills/${file}`)
    }

    for (const dir of SYNC_DIRS) {
      const src = path.join(tmpDir, dir)
      const dest = path.join(SKILLS_DEST, dir)
      if (!fs.existsSync(src)) {
        console.warn(`[skills:sync] Skipping missing upstream folder: ${dir}`)
        continue
      }
      fs.rmSync(dest, { recursive: true, force: true })
      fs.cpSync(src, dest, { recursive: true })
      console.log(`[skills:sync] Synced dir:  .agent/skills/${dir}/`)
    }

    for (const localFile of PRESERVED_LOCAL_FILES) {
      const fullPath = path.join(SKILLS_DEST, localFile)
      if (fs.existsSync(fullPath)) {
        console.log(`[skills:sync] Preserved:   .agent/skills/${localFile}`)
      }
    }

    verifyClaudeSymlink()
    console.log(
      `[skills:sync] Done! Synced ${SYNC_DIRS.length} skills at ${targetRef}.`
    )
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  }
}

main()

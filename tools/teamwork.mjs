#!/usr/bin/env node
/**
 * teamwork bridge CLI (one-shot process; never a daemon).
 *
 * Commands (PLAN §2.4 / T65):
 *   scan   --archive <dir> [--out <tree.json>] [--limit N] [--json]  read-only archive scan
 *   tree   --archive <dir> [--out <tree.json>]                       same payload written to a file
 *   attach --archive <dir> [--home <DSH_HOME>]                       register the project in plugin-data
 *   list   [--home <DSH_HOME>] [--json]                              list registered projects
 *   verify --archive <dir>                                           assert the frozen 202-archive counts
 *
 * The archive directory is always read-only. Only attach writes, and only to
 * <DSH_HOME>/plugin-data/dsh-plugin-teamwork/registry.json.
 *
 * COPIED-FROM: architecture spec §2.4/§5.4 B3-1;
 *              architecture spec T65;
 *              architecture spec sibling boost plugin/tools/verify-skill.mjs (CLI shape knowledge)
 * copy-date: 2026-11-19 (v2 B3)
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { scanArchive } from '../lib/tree-scan.mjs'
import { createTeamworkRuntime, realpathDir } from '../lib/registry.mjs'
import { resolveDshHome } from '../lib/paths.mjs'

function argument(name, fallback) {
  const index = process.argv.indexOf('--' + name)
  if (index >= 0 && process.argv[index + 1] !== undefined) return process.argv[index + 1]
  return fallback
}

const wantsJson = process.argv.includes('--json')
const command = process.argv[2]
const archive = argument('archive', process.env.TEAMWORK_ARCHIVE)
const home = resolveDshHome({ DSH_HOME: argument('home', process.env.DSH_HOME) })
const out = argument('out')
const limit = Number(argument('limit', '400'))
const FROZEN = { nodeCount: 202, root: 'orchestrator', maxDepth: 2, spawnRecordsUsed: 7, dirs: 202, fileCount: 1025, mdCount: 841, bytes: 8019491, maxMtime: '2026-11-14T05:09:38Z' }

function fail(message, code = 1) {
  console.error('[teamwork-cli] ' + message)
  process.exit(code)
}

function requireArchive() {
  if (archive === undefined || archive.length === 0) fail('missing --archive <dir>')
  try {
    return realpathDir(archive)
  } catch (error) {
    fail('archive is not a readable directory: ' + archive + ' (' + (error.code ?? error.message) + ')')
  }
}

function printStats(tree) {
  const stats = tree.stats
  const payload = {
    nodeCount: stats.nodeCount,
    root: stats.root,
    maxDepth: stats.maxDepth,
    perDepth: stats.perDepth,
    resolvedBy: stats.resolvedBy,
    spawnRecordsUsed: stats.spawnRecordsUsed,
    archive: stats.archive,
    truncated: stats.truncated,
    unattached: stats.unattached,
  }
  if (wantsJson) console.log(JSON.stringify(payload))
  else {
    console.log('nodes        : ' + stats.nodeCount)
    console.log('root         : ' + stats.root)
    console.log('max depth    : ' + stats.maxDepth + '  perDepth=' + JSON.stringify(stats.perDepth))
    console.log('resolvedBy   : ' + JSON.stringify(stats.resolvedBy))
    console.log('archive      : ' + JSON.stringify(stats.archive))
    console.log('unattached   : ' + JSON.stringify(stats.unattached))
    console.log('truncated    : ' + stats.truncated)
  }
  return payload
}

const startedAt = Date.now()
if (command === 'scan' || command === 'tree') {
  const realArchive = requireArchive()
  const tree = scanArchive(realArchive, { limit: Number.isFinite(limit) ? limit : 400 })
  const elapsed = Date.now() - startedAt
  if (typeof out === 'string' && out.length > 0) {
    const outPath = resolve(out)
    mkdirSync(dirname(outPath), { recursive: true })
    writeFileSync(outPath, JSON.stringify(tree), 'utf8')
    if (!wantsJson) console.log('[teamwork-cli] wrote ' + outPath + ' (' + JSON.stringify(tree).length + ' B)')
  }
  const payload = printStats(tree)
  if (command === 'scan' && wantsJson) {
    // B3-1: stdout is the machine-readable stats JSON. The elapsed time goes to
    // stderr so the JSON stays parseable.
    console.error('[teamwork-cli] scan ' + elapsed + 'ms')
  }
  process.exit(0)
}

if (command === 'attach') {
  const realArchive = requireArchive()
  const runtime = createTeamworkRuntime({ dshHome: home, env: { ...process.env, DSH_HOME: home } })
  runtime.scanAndCache(realArchive).then((scanned) => {
    const payload = {
      home,
      dir: scanned.meta.dir,
      sha1: scanned.meta.sha1,
      nodeCount: scanned.tree.stats.nodeCount,
      lastScanMs: scanned.lastScanMs,
      registry: runtime.loadRegistry().projects.map((row) => ({ dir: row.dir, nodeCount: row.nodeCount })),
    }
    console.log(JSON.stringify(payload))
    process.exit(0)
  }).catch((error) => fail('attach failed: ' + (error.message ?? error)))
} else if (command === 'list') {
  const runtime = createTeamworkRuntime({ dshHome: home })
  const registry = runtime.loadRegistry()
  const payload = {
    home,
    lastDir: registry.lastDir ?? null,
    projects: registry.projects.map((row) => ({ dir: row.dir, realpath: row.realpath, nodeCount: row.nodeCount, lastScanAt: row.lastScanAt })),
  }
  if (wantsJson) console.log(JSON.stringify(payload))
  else console.log(JSON.stringify(payload, null, 2))
  process.exit(0)
} else if (command === 'verify') {
  const realArchive = requireArchive()
  const tree = scanArchive(realArchive, { limit: 400 })
  const stats = tree.stats
  const checks = [
    ['nodeCount', stats.nodeCount, FROZEN.nodeCount],
    ['root', stats.root, FROZEN.root],
    ['maxDepth', stats.maxDepth, FROZEN.maxDepth],
    ['spawnRecordsUsed', stats.spawnRecordsUsed, FROZEN.spawnRecordsUsed],
    ['perDepth.0', stats.perDepth['0'], 1],
    ['perDepth.1', stats.perDepth['1'], 16],
    ['perDepth.2', stats.perDepth['2'], 185],
    ['resolvedBy.spawn-record', stats.resolvedBy['spawn-record'], 63],
    ['resolvedBy.name-heuristic', stats.resolvedBy['name-heuristic'], 138],
    ['resolvedBy.root', stats.resolvedBy['root'], 1],
    ['archive.dirs', stats.archive.dirs, FROZEN.dirs],
    ['archive.fileCount', stats.archive.fileCount, FROZEN.fileCount],
    ['archive.mdCount', stats.archive.mdCount, FROZEN.mdCount],
    ['archive.bytes', stats.archive.bytes, FROZEN.bytes],
    ['archive.maxMtime', stats.archive.maxMtime, FROZEN.maxMtime],
  ]
  let failed = 0
  for (const [label, actual, expected] of checks) {
    if (actual === expected) console.log('PASS ' + label + ' = ' + JSON.stringify(actual))
    else { failed += 1; console.log('FAIL ' + label + ' expected ' + JSON.stringify(expected) + ' got ' + JSON.stringify(actual)) }
  }
  console.log(failed === 0 ? 'RESULT: PASS (' + checks.length + ' checks)' : 'RESULT: FAIL (' + failed + '/' + checks.length + ')')
  process.exit(failed === 0 ? 0 : 1)
} else {
  fail('unknown command ' + JSON.stringify(command) + '; expected scan|tree|attach|list|verify')
}

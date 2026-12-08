/**
 * teamwork bridge scanner: real AGY delegation archive -> tree.json.
 *
 * Provenance chain (R2 §C0 DS01–DS10, R3 §C.4.1; frozen by B3-1 acceptance):
 *   1. node id           = top-level agent state folder name (202 folders here);
 *   2. parent evidence   = BRIEFING.md "Original parent conversation ID: <uuid>"
 *                          (or "Original parent: <uuid>") resolved through the
 *                          spawn-record map "<agent> (conversation ID: <uuid>)"
 *                          found in any sibling state file (63 nodes here);
 *   3. fallback          = directory-name grammar (sub_orch_* / *_mN_genK /
 *                          teamwork_* / *_m8 / *_mN / *_genN), counted explicitly
 *                          as name-heuristic (138 nodes here) – never silent;
 *   4. unattached        = no parent record / parent uuid not present in the
 *                          archive / unresolved heuristic / cycle. Reported in
 *                          stats.unattached and kept in nodes (no node is lost).
 *
 * The scanner is READ-ONLY on the archive. It never writes the archive; the
 * caller (command / route / CLI) owns the plugin-data cache write.
 *
 * Frozen expectations (PLAN §5.4 B3-1, R3 §C.4.1):
 *   nodeCount 202, root orchestrator, maxDepth 2, perDepth {0:1,1:16,2:185},
 *   resolvedBy {spawn-record:63, name-heuristic:138, root:1},
 *   spawnRecordsUsed 7, archive {dirs:202, fileCount:1025, mdCount:841, bytes:8019491,
 *   maxMtime:'2026-11-14T05:09:38Z'}.
 *
 * COPIED-FROM: architecture spec §1.10.2/§2.4;
 *              architecture spec T11/T42/T53/T65;
 *              architecture spec DS01–DS10;
 *              architecture spec §C.4.1;
 *              architecture spec (rule knowledge only)
 * copy-date: 2026-11-19 (v2 B3)
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

/** State files surfaced in the detail evidence block (fixture-compatible subset). */
export const STATE_FILES = [
  'BRIEFING.md', 'DISPATCH.md', 'handoff.md', 'progress.md',
  'SCOPE.md', 'GATE_STATUS.md', 'DEAD_ENDS.md', 'PROJECT.md', 'analysis.md',
]

/** Extensions treated as binary (no text preview; /api/node answers 415; T29). */
export const BINARY_EXTENSIONS = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp', '.ico', '.pdf',
  '.zip', '.gz', '.7z', '.rar', '.pyc', '.pyo', '.bin', '.exe', '.dll',
  '.woff', '.woff2', '.ttf', '.otf', '.mp3', '.mp4', '.wav', '.webm',
  '.xlsx', '.docx', '.pptx', '.sqlite', '.db',
])

/** Root node name that the real archive uses. */
export const ROOT_NAME = 'orchestrator'

/** schemaVersion for tree.json (PLAN §1.10.2). */
export const TREE_SCHEMA_VERSION = 1

const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/iu
const ISO_RE = /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z?/u

const SPAWN_PATTERNS = [
  /`([A-Za-z][A-Za-z0-9_]*)`\s*\(\s*conversation ID:?\s*`?([0-9a-f-]{36})`?\s*\)/giu,
  /`([A-Za-z][A-Za-z0-9_]*)`\s*\(\s*`?([0-9a-f-]{36})`?\s*\)/giu,
]

/** Top-level names that the archive declares as roots without a parent record. */
const TOP_LEVEL_PREFIXES = ['judge_variance_', 'round2_gate_']
const TOP_LEVEL_NAMES = new Set(['sentinel', 'interviewer', 'victory_auditor'])

/** Role grammar from directory names (R2 DS04; matches the frozen fixture role table). */
export function roleOf(name) {
  if (name === ROOT_NAME || name.startsWith('orchestrator_m')) return 'orchestrator'
  if (name.startsWith('sub_orch')) return 'sub_orchestrator'
  if (name.startsWith('teamwork_')) return 'teamwork_' + (name.split('_')[1] || 'agent')
  const cut = name.replace(/_m\d+.*$/u, '').replace(/_gen\d+.*$/u, '')
  const known = ['auditor', 'challenger', 'explorer', 'reviewer', 'worker', 'spec_miner', 'interviewer', 'judge', 'sentinel']
  return known.find((candidate) => cut === candidate) ?? cut
}

/** Generation / retry token: gen > it > r > p, else 0 (R2 DS04). */
export function genOf(name) {
  const gen = /_gen(\d+)/u.exec(name)
  if (gen !== null) return Number(gen[1])
  const it = /_it(\d+)/u.exec(name)
  if (it !== null) return Number(it[1])
  const r = /_r(\d+)/u.exec(name)
  if (r !== null) return Number(r[1])
  const p = /_p(\d+)/u.exec(name)
  if (p !== null) return Number(p[1])
  return 0
}

/** Milestone token from the directory name (m1..m8), or null. */
export function milestoneOf(name) {
  const match = /_m(\d+)/u.exec(name)
  return match === null ? null : 'm' + match[1]
}

/**
 * Normalize a handoff verdict into the four-state UI enum (T32/F14).
 * Unrecognized text stays 'unknown'; the raw text is never rendered as status.
 */
export function normalizeVerdict(value) {
  if (typeof value !== 'string') return null
  const cleaned = value.toUpperCase().replace(/[^A-Z_ -]+/gu, ' ').replace(/\s+/gu, ' ').trim()
  if (cleaned.length === 0) return null
  if (/^(CLEAN|APPROVE|APPROVED|PASS|PASSED|ACCEPTED|OK)\b/u.test(cleaned)) return 'clean'
  if (/(REQUEST_CHANGES|REJECT|REJECTED|FAIL|FAILED|VIOLATION|INTEGRITY VIOLATION|BLOCKED)\b/u.test(cleaned)) return 'violation'
  if (/^(PENDING|IN_PROGRESS|IN PROGRESS|UNKNOWN|NONE|N\/A)\b/u.test(cleaned)) return 'pending'
  return 'unknown'
}

/** Handover evidence state derived only from real file existence (visual spec §6.2). */
export function handoverStateOf(stateFiles) {
  const has = (name) => stateFiles.includes(name)
  if (!has('BRIEFING.md') || !has('DISPATCH.md')) return 'incomplete'
  if (has('handoff.md')) return 'handed-off'
  return 'no-handoff'
}

/** Last-visited timestamp from progress.md, else the BRIEFING headline timestamp. */
function updatedAtOf(briefingText, progressText) {
  if (progressText !== undefined) {
    const line = /Last visited:\s*([^\r\n]+)/iu.exec(progressText)
    if (line !== null) {
      const iso = ISO_RE.exec(line[1])
      if (iso !== null) return iso[0]
    }
  }
  if (briefingText !== undefined) {
    const firstLine = briefingText.split(/\r?\n/u)[0] ?? ''
    const iso = ISO_RE.exec(firstLine)
    if (iso !== null) return iso[0]
  }
  return null
}

/**
 * Parent UUID declared by BRIEFING.md, or null.
 * Priority follows R2 DS02 exactly (field-name matching, never fixed lines):
 *   1. "Original parent conversation ID: <uuid>"
 *   2. "Original parent: <uuid>"
 *   3. the "## Current Parent" section "- Conversation ID: <uuid>"
 * A field whose value carries no UUID (e.g. "Original parent: top-level
 * orchestrator") is still a parent *record*; classifyParentField() reports it.
 */
export function parentUuidOf(briefingText) {
  if (typeof briefingText !== 'string') return null
  const direct = [
    /Original parent conversation ID:\s*([^\n]+)/iu,
    /Original parent:\s*([^\n]+)/iu,
  ]
  for (const pattern of direct) {
    const match = pattern.exec(briefingText)
    if (match === null) continue
    const uuid = UUID_RE.exec(match[1])
    if (uuid !== null) return uuid[0].toLowerCase()
  }
  const section = /##\s*Current Parent[\s\S]*?(?=\n##\s|$)/iu.exec(briefingText)
  if (section !== null) {
    const match = /-\s*Conversation ID:\s*([^\n]+)/iu.exec(section[0])
    if (match !== null) {
      const uuid = UUID_RE.exec(match[1])
      if (uuid !== null) return uuid[0].toLowerCase()
    }
  }
  return null
}

/**
 * Classify the BRIEFING parent field for DS02/T11 diagnostics.
 * @returns {'conversation-id'|'original-parent'|'original-parent-text'|'current-parent'|null}
 */
export function classifyParentField(briefingText) {
  if (typeof briefingText !== 'string') return null
  if (/Original parent conversation ID:/iu.test(briefingText)) return 'conversation-id'
  const original = /Original parent:\s*([^\n]+)/iu.exec(briefingText)
  if (original !== null) return UUID_RE.test(original[1]) ? 'original-parent' : 'original-parent-text'
  const section = /##\s*Current Parent[\s\S]*?(?=\n##\s|$)/iu.exec(briefingText)
  if (section !== null && /-\s*Conversation ID:\s*[0-9a-f-]{36}/iu.test(section[0])) return 'current-parent'
  return null
}

/** Verdict text declared by handoff.md, or null. */
function verdictOf(handoffText) {
  if (typeof handoffText !== 'string') return null
  const patterns = [
    /\*\*Verdict\*\*\s*:?\s*\*{0,2}([A-Za-z_ -]+)/iu,
    /Final (?:Binary )?Verdict\*{0,2}\s*:?\s*\*{0,2}([A-Za-z_ -]+)/iu,
    /Verdict\s*:\s*\*{0,2}([A-Za-z_ -]+)/iu,
  ]
  for (const pattern of patterns) {
    const match = pattern.exec(handoffText)
    if (match !== null) return normalizeVerdict(match[1])
  }
  return null
}

/** Directory-name grammar fallback for the parent (R3 §C.4.1 step 3). */
export function heuristicParent(name, dirSet) {
  if (name === ROOT_NAME) return null
  if (name.startsWith('sub_orch_') || name === 'orchestrator_m8') return dirSet.has(ROOT_NAME) ? ROOT_NAME : null
  if (/^(?:teamwork_|round2_gate_)/u.test(name)) {
    const milestone = /_m(\d+)/u.exec(name)
    const target = milestone === null ? 'sub_orch_m2' : 'sub_orch_m' + milestone[1]
    return dirSet.has(target) ? target : (dirSet.has(ROOT_NAME) ? ROOT_NAME : null)
  }
  let match = /_m(\d+)_gen(\d+)/u.exec(name)
  if (match !== null) {
    const generation = 'sub_orch_m' + match[1] + '_gen' + match[2]
    if (dirSet.has(generation)) return generation
  }
  if (/_m8/u.test(name) && dirSet.has('orchestrator_m8')) return 'orchestrator_m8'
  match = /_m(\d+)/u.exec(name)
  if (match !== null) {
    const target = 'sub_orch_m' + match[1]
    if (dirSet.has(target)) return target
  }
  if (/_gen(\d+)/u.test(name)) {
    const base = name.replace(/_gen\d+.*$/u, '')
    if (dirSet.has(base)) return base
  }
  if (name.startsWith('orchestrator')) return dirSet.has(ROOT_NAME) ? ROOT_NAME : null
  if (TOP_LEVEL_NAMES.has(name) || TOP_LEVEL_PREFIXES.some((prefix) => name.startsWith(prefix))) {
    return dirSet.has(ROOT_NAME) ? ROOT_NAME : null
  }
  return null
}

/**
 * DS03 roster map (diagnostic only): BRIEFING "## Team Roster" table rows that
 * map an agent directory name to its conversation UUID. The R2 T2 口径 combines
 * this map with spawn records; B3 resolution intentionally stays spawn-only to
 * keep the frozen B3-1 counts (63/138/1), so this map feeds T11 counters only.
 */
function buildRosterMap(records, dirSet) {
  const uuidToAgent = new Map()
  let rows = 0
  for (const record of records.values()) {
    const briefing = record.markdown.get('BRIEFING.md')
    if (briefing === undefined) continue
    for (const line of briefing.split(/\r?\n/u)) {
      if (!line.trim().startsWith('|')) continue
      const cells = line.split('|').map((cell) => cell.trim()).filter((cell) => cell.length > 0 || false)
      if (cells.length < 2) continue
      const agentCell = cells[0]
      if (!/^[a-z][a-z0-9_]*$/u.test(agentCell)) continue
      if (!dirSet.has(agentCell)) continue
      const uuid = UUID_RE.exec(line)
      if (uuid === null) continue
      const key = uuid[0].toLowerCase()
      if (!uuidToAgent.has(key)) uuidToAgent.set(key, agentCell)
      rows += 1
    }
  }
  return { uuidToAgent, rows }
}

/** Recursive archive accounting (fileCount/mdCount/bytes + newest mtime). */
function archiveAccounting(archiveDir) {
  let fileCount = 0
  let mdCount = 0
  let bytes = 0
  let newestMtime = 0
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const fullPath = join(dir, entry.name)
      if (entry.isDirectory()) {
        walk(fullPath)
        continue
      }
      if (!entry.isFile()) continue
      const stat = statSync(fullPath)
      fileCount += 1
      bytes += stat.size
      if (entry.name.endsWith('.md')) mdCount += 1
      if (stat.mtimeMs > newestMtime) newestMtime = stat.mtimeMs
    }
  }
  walk(archiveDir)
  return { fileCount, mdCount, bytes, newestMtime }
}

/** ISO-8601 UTC timestamp (second precision: no milliseconds, always Z) for a mtime in ms. */
function isoSeconds(mtimeMs) {
  return new Date(mtimeMs).toISOString().replace(/\.\d{3}Z$/u, 'Z')
}

/**
 * Cheap cache fingerprint: newest mtime among the archive root entries
 * (root dir itself + root files). Structural changes (add/remove an agent
 * folder) invalidate the cached tree; content edits inside a folder are picked
 * up by the explicit /teamwork or CLI scan (PLAN §1.10.2).
 */
export function archiveRootSignature(archiveDir) {
  const rootStat = statSync(archiveDir)
  let newest = rootStat.mtimeMs
  for (const entry of readdirSync(archiveDir, { withFileTypes: true })) {
    const stat = statSync(join(archiveDir, entry.name))
    if (stat.mtimeMs > newest) newest = stat.mtimeMs
  }
  return Math.round(newest)
}

/**
 * Scan one real archive read-only and derive the delegation tree.
 * @param {string} archiveDir absolute archive directory
 * @param {{ limit?: number, env?: Record<string, string | undefined> }} [options]
 * @returns {object} tree.json payload (schemaVersion/generatedAt/sourceDir/sourceMtimeMax/stats/nodes/edges)
 */
export function scanArchive(archiveDir, options = {}) {
  const limit = Number.isFinite(options.limit) && options.limit > 0 ? Math.trunc(options.limit) : 400
  const archiveStat = statSync(archiveDir)
  if (!archiveStat.isDirectory()) {
    const error = new Error('archive path is not a directory: ' + archiveDir)
    error.code = 'ENOTDIR'
    throw error
  }
  const dirs = readdirSync(archiveDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()
  const dirSet = new Set(dirs)

  // Pass 1: enumerate top-level files, read every markdown file once (core
  // files kept in memory for the metadata parse; all files feed spawn records).
  const records = new Map()
  for (const name of dirs) {
    const nodeDir = join(archiveDir, name)
    const files = []
    const markdown = new Map()
    let sizeBytes = 0
    for (const entry of readdirSync(nodeDir, { withFileTypes: true })) {
      if (!entry.isFile()) continue
      const fullPath = join(nodeDir, entry.name)
      const stat = statSync(fullPath)
      files.push({ name: entry.name, bytes: stat.size, binary: BINARY_EXTENSIONS.has(extnameLower(entry.name)) })
      sizeBytes += stat.size
      if (entry.name.endsWith('.md')) markdown.set(entry.name, readFileSync(fullPath, 'utf8'))
    }
    files.sort((left, right) => left.name.localeCompare(right.name))
    records.set(name, { name, dir: nodeDir, files, sizeBytes, markdown })
  }

  // Spawn-record map: child conversation uuid -> spawning agent folder.
  const uuidToAgent = new Map()
  for (const name of dirs) {
    const record = records.get(name)
    for (const text of record.markdown.values()) {
      for (const pattern of SPAWN_PATTERNS) {
        pattern.lastIndex = 0
        for (const match of text.matchAll(pattern)) {
          const candidate = match[1]
          const uuid = match[2].toLowerCase()
          if (candidate === name) continue
          if (!dirSet.has(candidate)) continue
          if (!uuidToAgent.has(uuid)) uuidToAgent.set(uuid, candidate)
        }
      }
    }
  }

  const nodes = []
  for (const name of dirs) {
    const record = records.get(name)
    const stateFiles = STATE_FILES.filter((fileName) => record.markdown.has(fileName))
    const briefingText = record.markdown.get('BRIEFING.md')
    const handoffText = record.markdown.get('handoff.md')
    const progressText = record.markdown.get('progress.md')
    const briefingLine = briefingText === undefined
      ? null
      : (briefingText.split(/\r?\n/u).find((line) => line.startsWith('# ')) ?? null)
    const briefing = briefingLine === null ? '' : briefingLine.slice(2).trim().slice(0, 160)
    const parentUuid = parentUuidOf(briefingText)
    const parentField = classifyParentField(briefingText)
    const verdict = handoffText === undefined ? null : verdictOf(handoffText)
    nodes.push({
      id: name,
      name,
      parent: null,
      depth: null,
      role: roleOf(name),
      gen: genOf(name),
      milestone: milestoneOf(name),
      resolvedBy: null,
      stateFiles,
      files: record.files,
      briefing,
      verdict,
      handoverState: handoverStateOf(stateFiles),
      updatedAt: updatedAtOf(briefingText, progressText),
      sizeBytes: record.sizeBytes,
      parentUuid: parentUuid === null ? null : parentUuid,
      parentField,
    })
  }

  // T2 diagnostic map: spawn records + roster (R2 DS10); resolution below uses
  // the spawn map only (frozen B3-1 口径).
  const roster = buildRosterMap(records, dirSet)
  // Pass 2: resolve parents with explicit evidence.
  const byId = new Map(nodes.map((node) => [node.id, node]))
  const unattached = { noParentRecord: 0, parentUnresolvable: 0, selfCycle: 0, cycle: 0, total: 0 }
  // DS02/T11 diagnostics (non-exclusive classes):
  //   noParentRecord  = no BRIEFING parent field at all
  //   textOnlyParent  = a parent field exists but carries no UUID
  //   uuidUnmappable  = parent UUID exists but no spawn record maps it
  //   heuristicFallback = final resolution used the directory-name grammar
  const parentDiagnostics = { noParentRecord: 0, textOnlyParent: 0, uuidUnmappable: 0, uuidUnmappableSpawnOnly: 0, heuristicFallback: 0, spawnRecord: 0, root: 0, currentParent: 0 }
  for (const node of nodes) {
    if (node.id === ROOT_NAME) {
      node.resolvedBy = 'root'
      node.depth = 0
      continue
    }
    let parent = null
    let evidence = null
    if (node.parentUuid !== null) node.parentUuidMapped = uuidToAgent.has(node.parentUuid) || roster.uuidToAgent.has(node.parentUuid)
    if (node.parentUuid !== null && uuidToAgent.has(node.parentUuid)) {
      node.parentUuidMappedBySpawn = true
      const candidate = uuidToAgent.get(node.parentUuid)
      if (candidate !== node.id && byId.has(candidate)) {
        parent = candidate
        evidence = 'spawn-record'
      }
    }
    if (parent === null) {
      const fallback = heuristicParent(node.id, dirSet)
      if (fallback !== null && fallback !== node.id) {
        parent = fallback
        evidence = 'name-heuristic'
      }
    }
    if (parent === null) {
      node.resolvedBy = 'unattached'
      node.unattachedReason = node.parentUuid === null ? 'no-parent-record' : 'parent-unresolvable'
      unattached[node.parentUuid === null ? 'noParentRecord' : 'parentUnresolvable'] += 1
      unattached.total += 1
      continue
    }
    if (parent === node.id) {
      node.resolvedBy = 'unattached'
      node.unattachedReason = 'self-cycle'
      unattached.selfCycle += 1
      unattached.total += 1
      continue
    }
    node.parent = parent
    node.resolvedBy = evidence
    node.parentUuid = node.parentUuid === null ? null : node.parentUuid.slice(0, 8) + '…'
  }

  for (const node of nodes) {
    if (node.id === ROOT_NAME) { parentDiagnostics.root += 1; continue }
    if (node.parentField === null) parentDiagnostics.noParentRecord += 1
    else if (node.parentField === 'original-parent-text') parentDiagnostics.textOnlyParent += 1
    if (node.parentField === 'current-parent') parentDiagnostics.currentParent += 1
    if (node.parentUuid !== null && node.parentUuidMapped !== true) parentDiagnostics.uuidUnmappable += 1
    if (node.parentUuid !== null && node.parentUuidMappedBySpawn !== true) parentDiagnostics.uuidUnmappableSpawnOnly += 1
    if (node.resolvedBy === 'name-heuristic') parentDiagnostics.heuristicFallback += 1
    if (node.resolvedBy === 'spawn-record') parentDiagnostics.spawnRecord += 1
  }
  parentDiagnostics.rosterRows = roster.rows
  parentDiagnostics.t2MappedUuids = roster.uuidToAgent.size + uuidToAgent.size

  // Pass 3: depth via BFS from every attached root; nodes outside the forest
  // are reclassified as unattached cycles instead of silently dropped.
  const children = new Map()
  for (const node of nodes) {
    if (node.parent === null) continue
    const list = children.get(node.parent) ?? []
    list.push(node.id)
    children.set(node.parent, list)
  }
  for (const list of children.values()) list.sort()
  const attachedRoots = nodes.filter((node) => node.parent === null && node.resolvedBy !== 'unattached')
  const roots = attachedRoots.map((node) => node.id)
  const visited = new Set()
  const queue = []
  for (const node of attachedRoots) {
    node.depth = 0
    visited.add(node.id)
    queue.push(node.id)
  }
  while (queue.length > 0) {
    const current = queue.shift()
    const parent = byId.get(current)
    for (const childId of children.get(current) ?? []) {
      const child = byId.get(childId)
      if (visited.has(childId)) {
        child.resolvedBy = 'unattached'
        child.unattachedReason = 'cycle'
        child.parent = null
        child.depth = null
        unattached.cycle += 1
        unattached.total += 1
        continue
      }
      visited.add(childId)
      child.depth = parent.depth + 1
      queue.push(childId)
    }
  }
  for (const node of nodes) {
    if (node.depth !== null) continue
    if (node.resolvedBy === 'unattached') continue
    node.resolvedBy = 'unattached'
    node.unattachedReason = 'cycle'
    node.parent = null
    unattached.cycle += 1
    unattached.total += 1
  }

  // Stats (frozen B3-1 numbers; unattached/cycle keys only appear when non-zero).
  const perDepth = {}
  const perRole = {}
  const resolvedBy = {}
  const handover = { handedOff: 0, noHandoff: 0, incomplete: 0 }
  const verdicts = { clean: 0, violation: 0, pending: 0, unknown: 0, none: 0 }
  let maxDepth = 0
  for (const node of nodes) {
    if (node.depth !== null) {
      const key = String(node.depth)
      perDepth[key] = (perDepth[key] ?? 0) + 1
      if (node.depth > maxDepth) maxDepth = node.depth
    }
    perRole[node.role] = (perRole[node.role] ?? 0) + 1
    resolvedBy[node.resolvedBy ?? 'unattached'] = (resolvedBy[node.resolvedBy ?? 'unattached'] ?? 0) + 1
    if (node.handoverState === 'handed-off') handover.handedOff += 1
    else if (node.handoverState === 'no-handoff') handover.noHandoff += 1
    else handover.incomplete += 1
    if (node.verdict === null) verdicts.none += 1
    else verdicts[node.verdict] += 1
  }
  const accounting = archiveAccounting(archiveDir)
  const edges = []
  let recordedEdges = 0
  let heuristicEdges = 0
  for (const node of nodes) {
    if (node.parent === null || node.depth === null) continue
    const kind = node.resolvedBy === 'spawn-record' ? 'recorded' : 'heuristic'
    if (kind === 'recorded') recordedEdges += 1
    else heuristicEdges += 1
    edges.push({ from: node.parent, to: node.id, evidence: kind })
  }

  const totalNodeCount = nodes.length
  const rendered = nodes.slice(0, limit)
  const stats = {
    nodeCount: totalNodeCount,
    renderedCount: rendered.length,
    root: roots.includes(ROOT_NAME) ? ROOT_NAME : (roots[0] ?? null),
    roots,
    maxDepth,
    perDepth,
    resolvedBy,
    spawnRecordsUsed: uuidToAgent.size,
    perRole,
    roles: Object.keys(perRole).sort((left, right) => perRole[right] - perRole[left] || left.localeCompare(right)),
    handover,
    verdicts,
    edges: { recorded: recordedEdges, heuristic: heuristicEdges, total: edges.length },
    unattached,
    parentDiagnostics,
    archive: {
      dirs: dirs.length,
      fileCount: accounting.fileCount,
      mdCount: accounting.mdCount,
      bytes: accounting.bytes,
      maxMtime: isoSeconds(accounting.newestMtime),
    },
    sourceMtimeMax: accounting.newestMtime,
    truncated: totalNodeCount > rendered.length,
  }
  return {
    schemaVersion: TREE_SCHEMA_VERSION,
    generatedAt: new Date().toISOString(),
    sourceDir: archiveDir,
    sourceMtimeMax: accounting.newestMtime,
    stats,
    nodes: rendered,
    edges,
  }
}

/** Lowercase file extension helper. */
function extnameLower(fileName) {
  const index = fileName.lastIndexOf('.')
  return index < 0 ? '' : fileName.slice(index).toLowerCase()
}

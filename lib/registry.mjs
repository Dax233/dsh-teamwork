/**
 * teamwork project registry + plugin-data cache (registry.json / projects/<sha1>).
 *
 * Rules (PLAN v2 §1.10.2 / §1.11.3):
 *   registry.json = {schemaVersion:1, projects:[{dir, realpath, sha1, addedAt,
 *                    lastScanAt, nodeCount, sourceMtimeMax, lastScanMs}], lastDir,
 *                    sessionDirs:{[sessionId]: archiveDir}}
 *   projects/<sha1(realpath)>/tree.json  cached scan payload
 *   projects/<sha1(realpath)>/meta.json  {dir, realpath, archiveBytes, fileCount,
 *                                        mdCount, lastScanMs, sourceMtimeMax, etag}
 *
 * Corruption policy: a damaged registry is treated as an empty registry (never
 * crashes the plugin); the next successful /teamwork scan rebuilds it. The
 * archive directory is never written.
 *
 * COPIED-FROM: architecture spec §1.10.2/§1.11.3/§5.4 B3-3;
 *              architecture spec T42/T65/T66/T73/T78
 *              (cache-fingerprint knowledge from R3 §C.4.1 / R2 F08)
 * copy-date: 2026-11-19 (v2 B3)
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, realpathSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import {
  LOG_PREFIX, metaPath, nodeFullMaxBytes, nodeMaxBytes, pluginDataRoot,
  registryPath, scanLimit, sha1Hex, treePath,
} from './paths.mjs'
import { archiveRootSignature, scanArchive } from './tree-scan.mjs'

/** registry schema version. */
export const REGISTRY_SCHEMA_VERSION = 1

/** meta.json schema version. */
export const META_SCHEMA_VERSION = 1

/** Empty registry value. */
export function emptyRegistry() {
  return { schemaVersion: REGISTRY_SCHEMA_VERSION, projects: [], lastDir: null, sessionDirs: {} }
}

/** Absolute, normalized path without resolving symlinks (may not exist yet). */
export function absolutePath(dir) {
  return resolve(String(dir))
}

/**
 * Real path of an existing directory.
 * @param {string} dir directory path
 * @returns {string} realpath
 * @throws {NodeJS.ErrnoException} when the path is missing / not a directory
 */
export function realpathDir(dir) {
  const absolute = absolutePath(dir)
  const stat = statSync(absolute)
  if (!stat.isDirectory()) {
    const error = new Error('not a directory: ' + absolute)
    error.code = 'ENOTDIR'
    throw error
  }
  return realpathSync.native(absolute)
}

/** Normalize for case-insensitive Windows path comparison. */
export function normalizeForCompare(value) {
  return String(value).replace(/\\/gu, '/').replace(/\/+$/u, '').toLowerCase()
}

/** Atomic JSON write: sibling temp file then rename. */
export function writeJsonAtomic(targetPath, value) {
  mkdirSync(dirname(targetPath), { recursive: true })
  const tempPath = targetPath + '.tmp'
  writeFileSync(tempPath, JSON.stringify(value) + '\n', 'utf8')
  renameSync(tempPath, targetPath)
}

/** Read JSON, returning undefined for missing or corrupt files. */
export function readJsonSafe(targetPath) {
  try {
    if (!existsSync(targetPath)) return undefined
    return JSON.parse(readFileSync(targetPath, 'utf8'))
  } catch {
    return undefined
  }
}

/** Sanitize one registry project row for the public /api/registry response. */
export function publicProject(project) {
  return {
    dir: project.dir,
    realpath: project.realpath,
    sha1: project.sha1,
    addedAt: project.addedAt ?? null,
    lastScanAt: project.lastScanAt ?? null,
    nodeCount: typeof project.nodeCount === 'number' ? project.nodeCount : null,
  }
}

/** Stable etag over the public registry payload. */
export function registryEtag(registry) {
  const payload = (registry.projects ?? []).map(publicProject)
  return createHash('sha1').update(JSON.stringify(payload), 'utf8').digest('hex')
}

/** Keep only valid sessionId -> directory strings from a registry file. */
function normalizeSessionDirs(value) {
  const result = {}
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return result
  for (const [sessionId, dir] of Object.entries(value)) {
    if (typeof sessionId !== 'string' || sessionId.length === 0) continue
    if (typeof dir !== 'string' || dir.length === 0) continue
    result[sessionId] = dir
  }
  return result
}

/**
 * Create the lazy runtime shared by the /teamwork command and the HTTP routes.
 * Construction performs no filesystem access (apply-time zero side effects).
 * @param {{ dshHome: string, env?: Record<string, string | undefined>, logger?: object, scan?: Function }} options
 */
export function createTeamworkRuntime(options) {
  const dshHome = options.dshHome
  const env = options.env ?? {}
  const logger = options.logger
  const scan = typeof options.scan === 'function' ? options.scan : scanArchive
  const projectScans = new Map()
  const commandDirs = new Map()
  let registryCache

  function logWarn(message) {
    if (logger === undefined || logger === null || typeof logger.warn !== 'function') return
    try {
      logger.warn(LOG_PREFIX + ' ' + message)
    } catch {
      // logging never breaks the plugin
    }
  }

  function loadRegistry() {
    const path = registryPath(dshHome)
    let mtimeMs = -1
    try {
      mtimeMs = statSync(path).mtimeMs
    } catch {
      mtimeMs = -1
    }
    if (registryCache !== undefined && registryCache.mtimeMs === mtimeMs && mtimeMs >= 0) {
      return registryCache.value
    }
    const raw = readJsonSafe(path)
    let value = emptyRegistry()
    if (raw !== undefined && typeof raw === 'object' && Array.isArray(raw.projects)) {
      value = {
        schemaVersion: REGISTRY_SCHEMA_VERSION,
        projects: raw.projects.filter((row) => row !== null && typeof row === 'object'
          && typeof row.dir === 'string' && typeof row.realpath === 'string'),
        lastDir: typeof raw.lastDir === 'string' ? raw.lastDir : null,
        sessionDirs: normalizeSessionDirs(raw.sessionDirs),
      }
    } else if (existsSync(path)) {
      logWarn('registry.json 损坏或不可读，已按空表处理（下次 /teamwork 扫描会重建）：' + path)
    }
    registryCache = { mtimeMs, value }
    return value
  }

  function saveRegistry(registry) {
    const path = registryPath(dshHome)
    writeJsonAtomic(path, registry)
    let mtimeMs = -1
    try {
      mtimeMs = statSync(path).mtimeMs
    } catch {
      mtimeMs = -1
    }
    registryCache = { mtimeMs, value: registry }
    return registry
  }

  function upsertProject(entry) {
    const registry = loadRegistry()
    const key = normalizeForCompare(entry.realpath)
    const projects = registry.projects.slice()
    const index = projects.findIndex((row) => normalizeForCompare(row.realpath) === key)
    const previous = index >= 0 ? projects[index] : undefined
    const row = {
      dir: entry.dir,
      realpath: entry.realpath,
      sha1: entry.sha1,
      addedAt: previous !== undefined && typeof previous.addedAt === 'string' ? previous.addedAt : new Date().toISOString(),
      lastScanAt: new Date().toISOString(),
      nodeCount: entry.nodeCount,
      sourceMtimeMax: entry.sourceMtimeMax,
      lastScanMs: entry.lastScanMs,
    }
    if (index >= 0) projects[index] = row
    else projects.push(row)
    return saveRegistry({ schemaVersion: REGISTRY_SCHEMA_VERSION, projects, lastDir: entry.dir, sessionDirs: registry.sessionDirs ?? {} })
  }

  function findProject(dir) {
    if (typeof dir !== 'string' || dir.trim().length === 0) return undefined
    let realpath
    try {
      realpath = realpathDir(dir)
    } catch {
      return undefined
    }
    const key = normalizeForCompare(realpath)
    return loadRegistry().projects.find((row) => normalizeForCompare(row.realpath) === key)
  }

  function findProjectLenient(dir) {
    if (typeof dir !== 'string' || dir.trim().length === 0) return undefined
    const key = normalizeForCompare(absolutePath(dir))
    return loadRegistry().projects.find((row) => normalizeForCompare(row.dir) === key
      || normalizeForCompare(row.realpath) === key)
  }

  /**
   * Scan an archive and write the plugin-data cache + registry row lazily.
   * Serialized per realpath so a command and a route never scan concurrently.
   */
  async function scanAndCache(rawDir) {
    const realpath = realpathDir(rawDir)
    const key = normalizeForCompare(realpath)
    if (projectScans.has(key)) return projectScans.get(key)
    const promise = (async () => {
      const startedAt = Date.now()
      const tree = scan(realpath, { limit: scanLimit(env), env })
      const lastScanMs = Date.now() - startedAt
      const sha1 = sha1Hex(realpath)
      const treeText = JSON.stringify(tree)
      const etag = createHash('sha1').update(treeText, 'utf8').digest('hex')
      const meta = {
        schemaVersion: META_SCHEMA_VERSION,
        dir: absolutePath(rawDir),
        realpath,
        sha1,
        archiveBytes: tree.stats.archive.bytes,
        fileCount: tree.stats.archive.fileCount,
        mdCount: tree.stats.archive.mdCount,
        lastScanMs,
        sourceMtimeMax: tree.sourceMtimeMax,
        rootSignature: archiveRootSignature(realpath),
        etag,
      }
      writeJsonAtomic(treePath(dshHome, realpath), tree)
      writeJsonAtomic(metaPath(dshHome, realpath), meta)
      upsertProject({
        dir: meta.dir,
        realpath,
        sha1,
        nodeCount: tree.stats.nodeCount,
        sourceMtimeMax: tree.sourceMtimeMax,
        lastScanMs,
      })
      return { tree, meta, lastScanMs }
    })().finally(() => {
      projectScans.delete(key)
    })
    projectScans.set(key, promise)
    return promise
  }

  /** Read the cached tree; rescan when the cache is missing or the archive root changed. */
  async function readTree(rawDir) {
    let realpath
    try {
      realpath = realpathDir(rawDir)
    } catch (error) {
      // A registered project whose directory vanished answers 404; an unknown
      // directory stays 403 (never a 500, and never a directory read).
      const known = findProjectLenient(rawDir)
      const mapped = new Error(known === undefined
        ? 'archive directory is not registered: ' + rawDir
        : 'registered archive directory is missing: ' + rawDir)
      mapped.code = known === undefined ? 'UNREGISTERED_DIR' : 'PROJECT_NOT_FOUND'
      throw mapped
    }
    const project = loadRegistry().projects.find((row) => normalizeForCompare(row.realpath) === normalizeForCompare(realpath))
    if (project === undefined) {
      const error = new Error('archive directory is not registered: ' + rawDir)
      error.code = 'UNREGISTERED_DIR'
      throw error
    }
    const meta = readJsonSafe(metaPath(dshHome, realpath))
    let signature
    try {
      signature = archiveRootSignature(realpath)
    } catch {
      const error = new Error('registered archive directory is missing: ' + realpath)
      error.code = 'PROJECT_NOT_FOUND'
      throw error
    }
    const cachedSignature = meta !== undefined && typeof meta.rootSignature === 'number' ? meta.rootSignature : undefined
    if (meta === undefined || !existsSync(treePath(dshHome, realpath))
      || cachedSignature === undefined || Math.abs(Number(cachedSignature) - signature) > 0.5) {
      const scanned = await scanAndCache(realpath)
      return { tree: scanned.tree, meta: scanned.meta, etag: scanned.meta.etag, scanned: true }
    }
    const cachedTree = readJsonSafe(treePath(dshHome, realpath))
    if (cachedTree === undefined) {
      const scanned = await scanAndCache(realpath)
      return { tree: scanned.tree, meta: scanned.meta, etag: scanned.meta.etag, scanned: true }
    }
    const etag = typeof meta.etag === 'string' && meta.etag.length > 0 ? meta.etag : sha1Hex(JSON.stringify(cachedTree))
    return { tree: cachedTree, meta, etag, scanned: false }
  }

  return {
    dshHome,
    env,
    logger,
    loadRegistry,
    saveRegistry,
    upsertProject,
    findProject,
    findProjectLenient,
    scanAndCache,
    readTree,
    nodeMaxBytes: () => nodeMaxBytes(env),
    nodeFullMaxBytes: () => nodeFullMaxBytes(env),
    /** Persist a session -> archive binding; lastDir is the global fallback only. */
    markCommandDir(sessionId, dir) {
      if (typeof dir !== 'string' || dir.length === 0) return
      if (typeof sessionId === 'string' && sessionId.length > 0) {
        commandDirs.set(sessionId, dir)
        const registry = loadRegistry()
        const sessionDirs = { ...(registry.sessionDirs ?? {}), [sessionId]: dir }
        saveRegistry({
          schemaVersion: REGISTRY_SCHEMA_VERSION,
          projects: registry.projects,
          lastDir: dir,
          sessionDirs,
        })
      } else {
        const registry = loadRegistry()
        saveRegistry({ schemaVersion: REGISTRY_SCHEMA_VERSION, projects: registry.projects, lastDir: dir, sessionDirs: registry.sessionDirs ?? {} })
      }
    },
    lastDir() {
      const registry = loadRegistry()
      return typeof registry.lastDir === 'string' ? registry.lastDir : null
    },
    /** Per-session durable binding first; global lastDir is only the fallback. */
    dirForSession(sessionId) {
      if (typeof sessionId === 'string' && sessionId.length > 0) {
        if (commandDirs.has(sessionId)) return commandDirs.get(sessionId)
        const bound = loadRegistry().sessionDirs?.[sessionId]
        if (typeof bound === 'string' && bound.length > 0) return bound
      }
      return this.lastDir()
    },
    logWarn,
    pluginDataRoot: () => pluginDataRoot(dshHome),
    treePathOf: (dir) => treePath(dshHome, dir),
    metaPathOf: (dir) => metaPath(dshHome, dir),
  }
}

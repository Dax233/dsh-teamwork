/**
 * teamwork path resolution: DSH_HOME, plugin-data root, registry/tree cache
 * paths, archive scan limits and route mode.
 *
 * Rules (PLAN v2 §1.4 / §1.7 / §1.10.2):
 *   $DSH_HOME      = process.env.DSH_HOME ?? join(os.homedir(), '.dsh')
 *   data root      = $DSH_HOME/plugin-data/dsh-plugin-teamwork/
 *   registry       = <data>/registry.json
 *   project cache  = <data>/projects/<sha1(dir)>/{tree.json,meta.json}
 *   skill          = $DSH_HOME/skills/teamwork/SKILL.md
 *
 * COPIED-FROM: architecture spec §1.4, §1.7, §1.10.2
 *              architecture spec T42/T65/T67/T82
 *              architecture spec sibling boost plugin/lib/paths.mjs (structure knowledge only)
 * copy-date: 2026-11-19 (v2 B3)
 */
import { createHash } from 'node:crypto'
import { homedir } from 'node:os'
import { join } from 'node:path'

/** Log prefix reserved for this plugin (PLAN §1.4). */
export const LOG_PREFIX = '[teamwork]'

/** Plugin package name; also the managed-marker identity and plugin-data folder. */
export const PLUGIN_NAME = '@dsh-agy/dsh-plugin-teamwork'

/** Skill name; also its directory name and frontmatter name (PLAN §1.7). */
export const SKILL_NAME = 'teamwork'

/** pane-tab id / body slot key (PLAN §1.8). */
export const TAB_ID = '@dsh-agy/dsh-plugin-teamwork/tree'

/** pane-tab kind (PLAN §1.8). */
export const TAB_KIND = 'teamwork-tree'

/** Same-origin route prefix (PLAN §1.11.3). */
export const ROUTE_PREFIX = '/dsh-plugin-teamwork'

/** Resolve the DeepSeek Harness config root. */
export function resolveDshHome(env = process.env) {
  const explicit = env === undefined || env === null ? undefined : env.DSH_HOME
  if (typeof explicit === 'string' && explicit.trim().length > 0) return explicit.trim()
  return join(homedir(), '.dsh')
}

/** <dshHome>/plugin-data/dsh-plugin-teamwork */
export function pluginDataRoot(dshHome) {
  return join(dshHome, 'plugin-data', 'dsh-plugin-teamwork')
}

/** registry.json path. */
export function registryPath(dshHome) {
  return join(pluginDataRoot(dshHome), 'registry.json')
}

/** Project cache directory: projects/<sha1(dir)>. */
export function projectDir(dshHome, dir) {
  return join(pluginDataRoot(dshHome), 'projects', sha1Hex(String(dir)))
}

/** Cached tree.json path. */
export function treePath(dshHome, dir) {
  return join(projectDir(dshHome, dir), 'tree.json')
}

/** Cached meta.json path. */
export function metaPath(dshHome, dir) {
  return join(projectDir(dshHome, dir), 'meta.json')
}

/** Exact skill path this plugin installs. */
export function teamworkSkillPath(dshHome) {
  return join(dshHome, 'skills', SKILL_NAME, 'SKILL.md')
}

/** Lowercase SHA1 hex digest of a string. */
export function sha1Hex(text) {
  return createHash('sha1').update(String(text), 'utf8').digest('hex')
}

/** Read a positive integer environment override with a default. */
function intEnv(env, name, fallback) {
  const raw = env === undefined || env === null ? undefined : env[name]
  const parsed = typeof raw === 'string' && raw.trim().length > 0 ? Number(raw) : Number.NaN
  return Number.isFinite(parsed) && parsed > 0 ? Math.trunc(parsed) : fallback
}

/** Node cap for one scan (DSH_TEAMWORK_SCAN_LIMIT, default 400; PLAN §1.4 D11). */
export function scanLimit(env = process.env) {
  return intEnv(env, 'DSH_TEAMWORK_SCAN_LIMIT', 400)
}

/** Default per-file byte cap for /api/node (DSH_TEAMWORK_MAX_BYTES, default 65536). */
export function nodeMaxBytes(env = process.env) {
  return intEnv(env, 'DSH_TEAMWORK_MAX_BYTES', 65536)
}

/** Hard cap for /api/node?full=1 (DSH_TEAMWORK_FULL_MAX_BYTES, default 8 MiB; PLAN §1.10.2). */
export function nodeFullMaxBytes(env = process.env) {
  return intEnv(env, 'DSH_TEAMWORK_FULL_MAX_BYTES', 8 * 1024 * 1024)
}

/**
 * Data-channel mode. U07 default is the same-origin ctx.webServer route
 * ('same-origin'); 'port' is the pre-wired fallback switch (PLAN §9.1 R-03).
 */
export function routeMode(env = process.env) {
  return env !== undefined && env !== null && env.DSH_TEAMWORK_ROUTE_MODE === 'port' ? 'port' : 'same-origin'
}

/** Archive directory default for the CLI when --archive is omitted. */
export function defaultArchiveRoot(env = process.env) {
  const explicit = env === undefined || env === null ? undefined : env.TEAMWORK_ARCHIVE
  return typeof explicit === 'string' && explicit.trim().length > 0 ? explicit.trim() : undefined
}

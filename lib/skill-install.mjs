/**
 * teamwork idempotent self-installation of skills/teamwork/SKILL.md.
 *
 * ZTB26-003: provenance lives in a same-directory sidecar (.dsh-managed.json),
 * never inside SKILL.md. The installed SKILL.md is a byte-identical copy of the
 * bundled file, so the host's native skill injection cannot leak a management
 * comment into the model-visible body.
 *
 * Install states (all decided through the sidecar, with a legacy-marker
 * migration path for copies written by the previous installer):
 *   - target missing                          -> install SKILL.md + sidecar
 *   - exact bundled copy, no provenance       -> adopt (sidecar only)
 *   - sidecar-managed older body              -> upgrade SKILL.md + sidecar
 *   - legacy INSTALLED-BY marker line         -> migrate to clean body + sidecar
 *   - managed current body / same version     -> skip, never rewrite
 *   - any other existing file                 -> leave untouched + warn
 *   - read/write/parse failures               -> warn + report, never throw
 *
 * COPIED-FROM: architecture spec §1.7; the four install states
 *              follow the same decided behavior as the sibling boost installer.
 *              ZTB26-003 sidecar design: v2/sandbox/audit/S26B-ZERO-TRUST.md.
 * copy-date: 2026-11-21 (phase 2.6 / zero-tail fix)
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { LOG_PREFIX, PLUGIN_NAME, teamworkSkillPath } from './paths.mjs'

/** Same-directory provenance sidecar (never part of the model-visible body). */
export const SIDE_CAR_NAME = '.dsh-managed.json'

/** Cross-plugin consistent provenance identity (ZTC26-007). */
export const MANAGED_BY = 'dsh-plugin-teamwork'

/** Maximum retained history records in the sidecar. */
const HISTORY_LIMIT = 20

/**
 * Known historical frontmatter-stripped + trimmed body SHA256 digests from
 * earlier bundled releases so existing installations auto-upgrade cleanly
 * even when no sidecar provenance file is present.
 */
export const KNOWN_HISTORICAL_BODY_SHA256S = Object.freeze([
  '807a67f881e0a8cee8055331f66ee22d815c40b3328a3403b4af0d89e17ed001',
])

/** Remove the leading YAML frontmatter from a skill file (keeps the body verbatim). */
export function skillBodyOf(content) {
  const text = String(content === undefined || content === null ? '' : content).replace(/^\uFEFF/u, '')
  if (text.startsWith('---') === false) return text
  const closing = text.indexOf('\n---', 3)
  if (closing < 0) return text
  let body = text.slice(closing + 4)
  body = body.replace(/^(?:\r?\n)+/u, '')
  return body
}

/** Whole-file SHA256 (source provenance). */
export function sourceSha256Of(content) {
  return createHash('sha256').update(String(content), 'utf8').digest('hex')
}

/** Body facts: frontmatter-stripped + trim body (the host-injected body) + its hash/byte length. */
export function bodyFactsOf(content) {
  const body = skillBodyOf(content).trim()
  return {
    body,
    bodySha256: createHash('sha256').update(body, 'utf8').digest('hex'),
    bodyBytes: Buffer.byteLength(body, 'utf8'),
  }
}

/** Legacy prefix kept only so old installed copies can be recognised and migrated. */
export const MANAGED_MARKER_PREFIX = 'INSTALLED-BY: ' + PLUGIN_NAME + '@'

/** Temporary suffix of the atomic writes (same directory, renamed over the target). */
const TEMP_SUFFIX = '.tmp'

/** Path of the bundled skill inside the plugin package. */
function bundledSkillPath(pluginRoot) {
  return join(pluginRoot, 'skills', 'teamwork', 'SKILL.md')
}

/** Sidecar path that sits next to an installed SKILL.md. */
export function skillSidecarPath(skillPath) {
  return join(dirname(skillPath), SIDE_CAR_NAME)
}

/** Read the plugin version without importing package.json. */
export function readPluginVersion(pluginRoot) {
  const parsed = JSON.parse(readFileSync(join(pluginRoot, 'package.json'), 'utf8'))
  return typeof parsed.version === 'string' && parsed.version.length > 0 ? parsed.version : '0.0.0'
}

/** Normalize for identity comparison: identical means only trailing whitespace differs. */
export function normalizeSkillContent(value) {
  return String(value).replace(/[ \t\r\n]+$/u, '')
}

/** SHA256 of the normalized content. */
export function hashSkillContent(value) {
  return createHash('sha256').update(normalizeSkillContent(value), 'utf8').digest('hex')
}

/** Legacy safety net: drop old managed marker lines from any text. */
export function stripManagedMarkerLines(value) {
  return String(value)
    .split(/\r?\n/u)
    .filter((line) => !/^\s*<!--\s*INSTALLED-BY:/u.test(line))
    .join('\n')
}

/** Legacy hash shape recorded by the pre-sidecar installer. */
export function managedBodyHash(value) {
  return createHash('sha256').update(normalizeSkillContent(stripManagedMarkerLines(value)), 'utf8').digest('hex')
}

/** Parse a legacy managed marker from an installed file. */
export function parseManagedMarker(value) {
  const escaped = PLUGIN_NAME.replace(/[^A-Za-z0-9@/._-]/gu, '\\$&')
  const pattern = new RegExp('^\\s*<!--\\s*INSTALLED-BY:\\s*' + escaped + '@([^\\s]+)\\s+SHA256:([0-9a-f]{64})\\s*-->\\s*$', 'u')
  for (const line of String(value).split(/\r?\n/u)) {
    const match = pattern.exec(line)
    if (match !== null) return { version: match[1], hash: match[2] }
  }
  return undefined
}

/** Compatibility helper: the managed SKILL.md is now exactly the bundled body. */
export function renderManagedSkill(bundledContent) {
  return String(bundledContent)
}

/** Serialize the cross-plugin sidecar provenance record. */
export function renderManagedSidecar(options) {
  const version = String(options.version)
  const content = String(options.content)
  const body = bodyFactsOf(content)
  const record = {
    managedBy: MANAGED_BY,
    version,
    installedAt: typeof options.installedAt === 'string' && options.installedAt.length > 0 ? options.installedAt : new Date().toISOString(),
    bodySha256: body.bodySha256,
    bodyBytes: body.bodyBytes,
    sourceSha256: sourceSha256Of(content),
    history: Array.isArray(options.history) ? options.history.slice(-HISTORY_LIMIT) : [],
  }
  return JSON.stringify(record, null, 2) + '\n'
}

/** Read + validate a sidecar; legacy @dsh-agy scoped sha256 records are converted. */
export function readManagedSidecar(skillPath) {
  let parsed
  try {
    parsed = JSON.parse(readFileSync(skillSidecarPath(skillPath), 'utf8'))
  } catch {
    return undefined
  }
  if (parsed === null || typeof parsed !== 'object') return undefined
  if (typeof parsed.version !== 'string' || parsed.version.length === 0) return undefined
  const validHex = (value) => typeof value === 'string' && /^[0-9a-f]{64}$/u.test(value)
  if (parsed.managedBy === MANAGED_BY
    && validHex(parsed.bodySha256)
    && Number.isInteger(parsed.bodyBytes) && parsed.bodyBytes >= 0
    && validHex(parsed.sourceSha256)
    && typeof parsed.installedAt === 'string' && parsed.installedAt.length > 0) {
    return {
      managedBy: MANAGED_BY,
      version: parsed.version,
      installedAt: parsed.installedAt,
      bodySha256: parsed.bodySha256,
      bodyBytes: parsed.bodyBytes,
      sourceSha256: parsed.sourceSha256,
      history: Array.isArray(parsed.history) ? parsed.history.slice(-HISTORY_LIMIT) : [],
    }
  }
  // Pre-ZTC26-007 scoped record: {managedBy:'@dsh-agy/dsh-plugin-teamwork', version, sha256}.
  if (parsed.managedBy === PLUGIN_NAME && validHex(parsed.sha256)) {
    return { legacy: true, managedBy: parsed.managedBy, version: parsed.version, sha256: parsed.sha256, history: [] }
  }
  return undefined
}

/** Summary appended to history when replacing a managed copy. */
function historyEntryOf(sidecar, existingContent, reason) {
  if (sidecar === undefined || sidecar === null) return undefined
  const facts = bodyFactsOf(existingContent)
  return {
    version: sidecar.version,
    installedAt: typeof sidecar.installedAt === 'string' ? sidecar.installedAt : null,
    bodySha256: typeof sidecar.bodySha256 === 'string' ? sidecar.bodySha256 : facts.bodySha256,
    bodyBytes: Number.isInteger(sidecar.bodyBytes) ? sidecar.bodyBytes : facts.bodyBytes,
    sourceSha256: typeof sidecar.sourceSha256 === 'string' ? sidecar.sourceSha256 : sourceSha256Of(existingContent),
    reason,
  }
}

/** Atomic write of one text file. */
function writeTextAtomic(targetPath, value) {
  mkdirSync(dirname(targetPath), { recursive: true })
  const tempPath = targetPath + TEMP_SUFFIX
  writeFileSync(tempPath, value, 'utf8')
  try {
    renameSync(tempPath, targetPath)
  } catch (error) {
    try {
      rmSync(tempPath, { force: true })
    } catch {
      // Best effort cleanup; the original failure is the one that matters.
    }
    throw error
  }
}

function writeSkillAndSidecar(targetPath, content, version, history) {
  writeTextAtomic(targetPath, content)
  const sha256 = hashSkillContent(content)
  writeTextAtomic(skillSidecarPath(targetPath), renderManagedSidecar({ version, content, history }))
  return sha256
}

function errorMessage(error) {
  if (error instanceof Error) {
    const code = typeof error.code === 'string' ? ' (' + error.code + ')' : ''
    return error.message + code
  }
  try {
    return String(error)
  } catch {
    return '<unrenderable error>'
  }
}

function warn(logger, message) {
  if (logger === undefined || logger === null || typeof logger.warn !== 'function') return
  try {
    logger.warn(LOG_PREFIX + ' ' + message)
  } catch {
    // A logger failure must not break plugin activation.
  }
}

function failureResult(reason, targetPath, error, logger, message) {
  const detail = message === undefined ? errorMessage(error) : message
  warn(logger, '技能自安装失败（' + reason + '）：' + detail)
  return { installed: false, skipped: false, reason, warn: true, path: targetPath, message: detail }
}

/**
 * Read the bundled + installed skill facts without writing. Used by the
 * installer and exposed for a read-only verify surface.
 */
export function inspectSkillInstallation(options = {}) {
  const targetPath = teamworkSkillPath(options.dshHome)
  const bundledPath = bundledSkillPath(options.pluginRoot)
  let bundledContent
  try {
    bundledContent = readFileSync(bundledPath, 'utf8')
  } catch (error) {
    return { state: 'missing-bundled-skill', path: targetPath, bundledPath, error: errorMessage(error) }
  }
  let version
  try {
    version = readPluginVersion(options.pluginRoot)
  } catch (error) {
    return { state: 'missing-package-version', path: targetPath, bundledPath, error: errorMessage(error) }
  }
  let existing
  try {
    existing = existsSync(targetPath) ? readFileSync(targetPath, 'utf8') : undefined
  } catch (error) {
    return { state: 'read-failed', path: targetPath, bundledPath, error: errorMessage(error) }
  }
  const bundledHash = hashSkillContent(bundledContent)
  const sidecar = readManagedSidecar(targetPath)
  if (existing === undefined) return { state: 'missing', path: targetPath, bundledPath, bundledContent, version, bundledHash, sidecar }
  const existingHash = hashSkillContent(existing)
  const existingSourceHash = sourceSha256Of(existing)
  const bundledSourceHash = sourceSha256Of(bundledContent)
  const sidecarMatchesExisting = sidecar !== undefined && (sidecar.legacy === true ? sidecar.sha256 === existingHash : sidecar.sourceSha256 === existingSourceHash)
  const sidecarMatchesBundled = sidecar !== undefined && (sidecar.legacy === true ? sidecar.sha256 === bundledHash : sidecar.sourceSha256 === bundledSourceHash)
  if (existingHash === bundledHash) {
    if (sidecarMatchesBundled) {
      return { state: sidecar.version === version && sidecar.legacy !== true ? 'identical' : 'reprovenance', path: targetPath, bundledPath, bundledContent, version, bundledHash, existing, existingHash, sidecar }
    }
    const legacy = parseManagedMarker(existing)
    if (legacy !== undefined && legacy.hash === managedBodyHash(existing)) return { state: 'legacy-marker', path: targetPath, bundledPath, bundledContent, version, bundledHash, existing, existingHash, sidecar, legacy }
    return { state: 'adoptable', path: targetPath, bundledPath, bundledContent, version, bundledHash, existing, existingHash, sidecar }
  }
  if (sidecarMatchesExisting) {
    return { state: 'managed-outdated', path: targetPath, bundledPath, bundledContent, version, bundledHash, existing, existingHash, sidecar }
  }
  const legacy = parseManagedMarker(existing)
  if (legacy !== undefined && managedBodyHash(existing) === legacy.hash) {
    return { state: 'legacy-marker', path: targetPath, bundledPath, bundledContent, version, bundledHash, existing, existingHash, sidecar, legacy }
  }
  const known = new Set((options.knownHistoricalBodySha256s === undefined
    ? KNOWN_HISTORICAL_BODY_SHA256S
    : options.knownHistoricalBodySha256s).map((value) => String(value).toLowerCase()))
  const normalizedBody = skillBodyOf(existing).replace(/\r\n/gu, '\n').trim()
  const normalizedBodySha256 = createHash('sha256').update(normalizedBody, 'utf8').digest('hex')
  if (known.has(normalizedBodySha256)) {
    return { state: 'managed-outdated', path: targetPath, bundledPath, bundledContent, version, bundledHash, existing, existingHash, sidecar }
  }
  return { state: 'user-modified', path: targetPath, bundledPath, bundledContent, version, bundledHash, existing, existingHash, sidecar }
}

/**
 * Ensure $DSH_HOME/skills/teamwork/SKILL.md is the plugin-managed version.
 * Never throws: every filesystem or parse failure becomes a warn result.
 */
export function ensureSkillInstalled(options = {}) {
  const facts = inspectSkillInstallation(options)
  const logger = options.logger
  const targetPath = facts.path
  if (facts.state === 'missing-bundled-skill' || facts.state === 'missing-package-version' || facts.state === 'read-failed') {
    return { installed: false, skipped: false, reason: facts.state, warn: true, path: targetPath, message: facts.error }
  }
  try {
    if (facts.state === 'missing') {
      const sha256 = writeSkillAndSidecar(targetPath, facts.bundledContent, facts.version, [])
      return { installed: true, skipped: false, reason: 'installed', path: targetPath, bytes: Buffer.byteLength(facts.bundledContent, 'utf8'), sha256, sidecar: skillSidecarPath(targetPath) }
    }
    if (facts.state === 'identical') {
      return { installed: false, skipped: true, reason: 'identical', path: targetPath }
    }
    if (facts.state === 'reprovenance' || facts.state === 'adoptable') {
      const history = facts.sidecar !== undefined && facts.sidecar.legacy !== true ? facts.sidecar.history : []
      writeTextAtomic(targetPath, facts.bundledContent)
      writeTextAtomic(skillSidecarPath(targetPath), renderManagedSidecar({ version: facts.version, content: facts.bundledContent, history }))
      return { installed: true, skipped: false, reason: facts.state === 'reprovenance' ? 'reprovenanced' : 'adopted', path: targetPath, bytes: Buffer.byteLength(facts.bundledContent, 'utf8'), sha256: facts.bundledHash }
    }
    if (facts.state === 'managed-outdated' || facts.state === 'legacy-marker') {
      let history = []
      if (facts.state === 'managed-outdated' && facts.sidecar !== undefined) {
        const prior = historyEntryOf(facts.sidecar, facts.existing, 'upgraded')
        const base = facts.sidecar.legacy === true ? [] : facts.sidecar.history
        history = prior === undefined ? base : [...base, prior]
      }
      const sha256 = writeSkillAndSidecar(targetPath, facts.bundledContent, facts.version, history)
      return { installed: true, skipped: false, reason: facts.state === 'legacy-marker' ? 'migrated' : 'upgraded', path: targetPath, bytes: Buffer.byteLength(facts.bundledContent, 'utf8'), sha256 }
    }
    warn(logger, '检测到用户改写的技能文件，未覆盖：' + targetPath + '（U11；如需重装请先移走该文件）')
    return {
      installed: false,
      skipped: false,
      reason: 'user-modified',
      warn: true,
      path: targetPath,
      message: 'existing skill file was not written by this plugin or has been edited by the user',
    }
  } catch (error) {
    return failureResult('write-failed', targetPath, error, logger)
  }
}

/**
 * /teamwork gesture argument helpers (phase 2.6 re-wiring).
 *
 * The host slash command is gone: the native skill gesture delivers the user
 * line as an ordinary prompt, and lib/pre-step.mjs resolves the directory and
 * performs the plugin side effects in the same step. This module keeps the
 * deterministic argument grammar (explicit directory / relative chain / task
 * brief) importable for tests; it registers nothing and builds no chat text.
 *
 * COPIED-FROM: architecture spec §1.5.3/§1.7 (directory grammar);
 *              architecture spec §9/§10 (absolute/relative/
 *              bare-lastDir resolve; the v2.1 R5 ruling removes the host command)
 * copy-date: 2026-11-21 (phase 2.6)
 */
import { dirname, isAbsolute, resolve } from 'node:path'

/** The native skill / gesture name owned by this plugin. */
export const GESTURE_NAME = 'teamwork'

/** Strip one pair of matching quotes around a directory argument. */
export function normalizeDirArgument(rawInput) {
  const text = String(rawInput === undefined || rawInput === null ? '' : rawInput).trim()
  if (text.length >= 2) {
    const first = text[0]
    const last = text[text.length - 1]
    if ((first === '"' && last === '"') || (first === "'" && last === "'")) {
      return text.slice(1, -1).trim()
    }
  }
  return text
}

/** True when the argument looks like a filesystem path, not a task brief. */
export function looksLikePath(text) {
  if (typeof text !== 'string' || text.length === 0) return false
  if (text.includes('/') || text.includes('\\')) return true
  if (/^[A-Za-z]:/u.test(text)) return true
  if (text === '.' || text === '..' || text.startsWith('./') || text.startsWith('../') || text.startsWith('.\\') || text.startsWith('..\\')) return true
  if (text.startsWith('~')) return true
  return false
}

/** Resolve a relative argument through the v2.1 fallback chain. */
export function resolvePathCandidates(baseDir, argument, lastDir) {
  if (typeof argument !== 'string' || argument.length === 0) return []
  if (isAbsolute(argument)) return [resolve(argument)]
  const bases = []
  if (typeof baseDir === 'string' && baseDir.length > 0) bases.push(baseDir)
  try {
    bases.push(process.cwd())
  } catch {
    // no process cwd available
  }
  if (typeof lastDir === 'string' && lastDir.length > 0) {
    try {
      bases.push(dirname(lastDir))
    } catch {
      // ignore malformed lastDir
    }
  }
  const candidates = []
  for (const base of bases) {
    const candidate = resolve(base, argument)
    if (candidates.includes(candidate) === false) candidates.push(candidate)
  }
  return candidates
}

/** First candidate of resolvePathCandidates (legacy helper retained for tests). */
export function resolveArgumentPath(baseDir, argument, lastDir) {
  const candidates = resolvePathCandidates(baseDir, argument, lastDir)
  return candidates.length > 0 ? candidates[0] : resolve(argument)
}

/** Shorten one task brief for visible status copy. */
export function truncateBrief(text, limit = 40) {
  const value = typeof text === 'string' ? text : ''
  return value.length <= limit ? value : value.slice(0, limit) + '…'
}

/**
 * agent/pre-step gate + same-step side effects for the native /teamwork skill
 * gesture (phase 2.6 A wiring; U-VALIDATION U2/U13/U14).
 *
 * The native skill gesture delivers the user's line as an ordinary prompt and
 * the host injects the SKILL.md body itself. In the SAME waterfall step this
 * hook:
 *   1. recognises only real browser user messages (kind=user + rpcId,
 *      principal absent, session not a subagent, no parentSession);
 *   2. resolves the directory argument (explicit / session-cwd -> host-cwd ->
 *      lastDir-parent chain; non-path arguments are task briefs);
 *   3. synchronously writes plugin-data gesture state, then scans/registers the
 *      archive (never throws; failures become a visible notice);
 *   4. falls back to appending a non-user notice + the SKILL.md body only when
 *      skills.get('teamwork') is unavailable (Q4; never duplicates the native
 *      injection).
 *
 * Injections are context messages with a non-user source, never user bubbles and
 * never a synthetic user message.
 *
 * COPIED-FROM: architecture spec §7/§10 (gate predicate,
 *              pre-step same-step append, non-user sources, skill fallback);
 *              architecture spec §3.1 A-2/A-3
 * copy-date: 2026-11-21 (phase 2.6)
 */
import { randomUUID } from 'node:crypto'
import { mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { GESTURE_NAME, looksLikePath, normalizeDirArgument, resolvePathCandidates } from './commands.mjs'
import { pluginDataRoot, teamworkSkillPath } from './paths.mjs'
import { stripManagedMarkerLines } from './skill-install.mjs'

/** State file written synchronously when a real gesture is recognised. */
export function gestureStatePath(dshHome) {
  return join(pluginDataRoot(dshHome), 'gesture-state.json')
}

/** Extract one text body from a model-visible message. */
export function textOf(message) {
  if (message === null || message === undefined) return ''
  if (typeof message.text === 'string') return message.text
  const content = Array.isArray(message.content) ? message.content : []
  const parts = []
  for (const block of content) {
    if (block !== null && block !== undefined && typeof block.text === 'string') parts.push(block.text)
  }
  return parts.join('\n')
}

/** Strict /teamwork opener: first non-space token must be exactly /teamwork. */
export function gestureArgumentOf(text) {
  const value = typeof text === 'string' ? text : ''
  const match = /^\s*\/teamwork(?=$|[\s])/u.exec(value)
  if (match === null) return undefined
  return value.slice(match[0].length).trim()
}

/**
 * Gate predicate (U14): only real browser user messages qualify.
 * @param {object} message model-visible message from the pre-step decision
 * @param {object|undefined} header session header
 */
export function matchesGestureMessage(message, header) {
  if (message === null || message === undefined || message.role !== 'user') return false
  const source = message.source
  if (source === null || source === undefined || typeof source !== 'object') return false
  if (source.kind !== 'user') return false
  if (Object.prototype.hasOwnProperty.call(source, 'rpcId') === false) return false
  const rpcId = source.rpcId
  if (rpcId === null || rpcId === undefined || rpcId === '') return false
  if (source.principal !== undefined) return false
  if (header !== null && header !== undefined) {
    if (header.origin === 'subagent') return false
    if (header.parentSession !== undefined) return false
  }
  return gestureArgumentOf(textOf(message)) !== undefined
}

/** Session cwd from the Agent (header cwd, then live projection, then null). */
export function sessionCwdOf(agent) {
  if (agent === null || agent === undefined) return null
  try {
    const snapshot = typeof agent.session?.getSnapshot === 'function' ? agent.session.getSnapshot() : null
    if (snapshot !== null && snapshot !== undefined && typeof snapshot.workingDirectory === 'string' && snapshot.workingDirectory.length > 0) return snapshot.workingDirectory
  } catch {
    // fall through to the durable header
  }
  const cwd = agent.session?.header?.cwd
  return typeof cwd === 'string' && cwd.length > 0 ? cwd : null
}

function statOrNull(target) {
  try {
    return statSync(target)
  } catch {
    return null
  }
}

function existingDirOrEmpty(target) {
  if (typeof target !== 'string' || target.length === 0) return ''
  const stat = statOrNull(target)
  return stat !== null && stat.isDirectory() ? target : ''
}

/**
 * Resolve the gesture argument to a directory / task brief / live run / visible error.
 * Mirrors the v2.1 command grammar, but defaults to live mode when no archive
 * directory is configured and never produces chat text.
 */
export function resolveGestureTarget(options) {
  const rawArgument = String(options.rawArgument ?? '')
  const stripped = normalizeDirArgument(rawArgument)
  const lastDir = typeof options.lastDir === 'string' ? options.lastDir : ''
  const defaultDir = existingDirOrEmpty(options.defaultDir)
  if (stripped.length === 0) {
    const fromLast = existingDirOrEmpty(lastDir)
    if (fromLast.length > 0) return { kind: 'dir', dir: fromLast, brief: '', source: 'lastDir' }
    if (defaultDir.length > 0) return { kind: 'dir', dir: defaultDir, brief: '', source: 'defaultArchive' }
    return { kind: 'live', dir: null, brief: '', source: 'live' }
  }
  const candidates = resolvePathCandidates(options.sessionCwd, stripped, lastDir)
  let existingDir = ''
  let existingFile = ''
  for (const candidate of candidates) {
    const stat = statOrNull(candidate)
    if (stat === null) continue
    if (stat.isDirectory()) {
      existingDir = candidate
      break
    }
    if (existingFile.length === 0) existingFile = candidate
  }
  if (existingDir.length > 0) return { kind: 'dir', dir: existingDir, brief: '', source: 'argument' }
  if (existingFile.length > 0) return { kind: 'error', message: 'teamwork 归档路径不是目录：' + existingFile + '。请改传真实归档目录。' }
  if (looksLikePath(stripped)) {
    return {
      kind: 'error',
      message: 'teamwork 归档目录不存在（已尝试：' + candidates.join('；') + '）。相对路径按会话工作目录 → 宿主工作目录 → 最近归档父目录解析。',
    }
  }
  const fromLast = existingDirOrEmpty(lastDir)
  if (fromLast.length > 0) return { kind: 'brief', dir: fromLast, brief: rawArgument.trim(), source: 'lastDir' }
  if (defaultDir.length > 0) return { kind: 'brief', dir: defaultDir, brief: rawArgument.trim(), source: 'defaultArchive' }
  return { kind: 'live', dir: null, brief: rawArgument.trim(), source: 'live' }
}

function safeDirOf(options) {
  try {
    return options.dshHome
  } catch {
    return ''
  }
}

/** Synchronous, atomic state write; never throws. */
export function writeGestureState(options, record) {
  try {
    const dshHome = safeDirOf(options)
    if (typeof dshHome !== 'string' || dshHome.length === 0) return false
    const target = gestureStatePath(dshHome)
    mkdirSync(dirname(target), { recursive: true })
    const temp = target + '.tmp-' + process.pid + '-' + randomUUID()
    writeFileSync(temp, JSON.stringify(record, null, 2) + '\n', 'utf8')
    renameSync(temp, target)
    return true
  } catch {
    return false
  }
}

/** Strip the leading YAML frontmatter from a SKILL.md body. */
export function stripSkillFrontmatter(markdown) {
  const text = String(markdown ?? '').replace(/^\uFEFF/u, '')
  if (text.startsWith('---') === false) return text
  const end = text.indexOf('\n---', 3)
  return end < 0 ? text : text.slice(end + 4).replace(/^\r?\n/u, '')
}

/** Read the installed skill body, else the bundled body; '' when unavailable. */
export function readSkillBody(options) {
  const candidates = []
  try {
    const dshHome = safeDirOf(options)
    if (typeof dshHome === 'string' && dshHome.length > 0) candidates.push(teamworkSkillPath(dshHome))
  } catch {
    // ignore
  }
  if (typeof options.bundledSkillPath === 'string') candidates.push(options.bundledSkillPath)
  for (const candidate of candidates) {
    try {
      const body = stripManagedMarkerLines(stripSkillFrontmatter(readFileSync(candidate, 'utf8'))).trim()
      if (body.length > 0) return body
    } catch {
      // try the next candidate
    }
  }
  return ''
}

function contextMessage(source, text) {
  return {
    id: randomUUID(),
    role: 'user',
    content: [{ type: 'text', text }],
    source,
  }
}

export function makeNoticeMessage(text) {
  return contextMessage({ kind: GESTURE_NAME, form: 'notice', summary: 'teamwork gesture notice' }, String(text))
}

export function makeSkillFallbackMessage(body) {
  return contextMessage({ kind: GESTURE_NAME, form: 'instructions', summary: 'teamwork skill fallback' }, String(body))
}

function errorText(error) {
  if (error === null || error === undefined) return 'unknown error'
  if (error instanceof Error) return error.message
  return String(error)
}

/**
 * Create the agent/pre-step handler. The returned function never throws for
 * gesture work: unexpected failures degrade to a notice inside the same step.
 */
export function createPreStepHandler(options) {
  const seen = new Set()
  return async function preStepHandler(payload, next) {
    let decision
    try {
      decision = await next()
    } catch (error) {
      throw error
    }
    try {
      return await handleGestureDecision(payload, decision, options, seen)
    } catch (error) {
      if (options.logger !== undefined && options.logger !== null && typeof options.logger.warn === 'function') {
        try {
          options.logger.warn('[teamwork] pre-step gesture degraded: ' + errorText(error))
        } catch {
          // logging must never break the step
        }
      }
      return decision
    }
  }
}

/**
 * Testable core: inspect one pre-step decision and apply the gesture work when
 * it contains a real /teamwork user message. Returns the decision to hand back
 * to the agent loop (possibly with fallback context messages appended).
 */
export async function handleGestureDecision(payload, decision, options, seen = new Set()) {
  if (decision === null || decision === undefined || decision.kind !== 'enter' || Array.isArray(decision.messages) === false) return decision
  const agent = payload === null || payload === undefined ? undefined : payload.agent
  const header = agent === null || agent === undefined ? undefined : agent.session?.header
  let gesture = null
  for (const message of decision.messages) {
    if (matchesGestureMessage(message, header)) {
      gesture = message
      break
    }
  }
  if (gesture === null) return decision
  const sessionId = String(agent?.id ?? header?.id ?? '')
  const messageId = String(gesture.id ?? '')
  const key = sessionId + '\u0000' + (messageId.length > 0 ? messageId : textOf(gesture))
  if (seen.has(key)) return decision
  seen.add(key)

  const rawArgument = gestureArgumentOf(textOf(gesture)) ?? ''
  const runtime = options.runtime
  let lastDir = ''
  try {
    lastDir = typeof runtime?.lastDir === 'function' ? String(runtime.lastDir() ?? '') : ''
  } catch {
    lastDir = ''
  }
  const resolution = resolveGestureTarget({
    rawArgument,
    sessionCwd: sessionCwdOf(agent),
    lastDir,
    defaultDir: options.env?.TEAMWORK_ARCHIVE,
  })
  const baseRecord = {
    startedBy: 'skill-gesture',
    startedAt: new Date().toISOString(),
    sessionId,
    argument: rawArgument,
  }
  let notice = ''
  let scanned = null
  if (resolution.kind === 'dir' || resolution.kind === 'brief') {
    writeGestureState(options, { ...baseRecord, status: 'started', dir: resolution.dir, source: resolution.source, brief: resolution.brief || null })
    try {
      if (typeof runtime?.markCommandDir === 'function') runtime.markCommandDir(sessionId, resolution.dir)
      if (typeof runtime?.scanAndCache === 'function') scanned = await runtime.scanAndCache(resolution.dir)
    } catch (error) {
      notice = 'teamwork 归档扫描失败：' + errorText(error) + '。树面板可能为空，可稍后重试。'
      writeGestureState(options, { ...baseRecord, status: 'error', dir: resolution.dir, error: errorText(error) })
    }
    if (notice.length === 0) {
      const projectDir = scanned !== null && scanned !== undefined && scanned.meta !== undefined ? scanned.meta.dir : resolution.dir
      writeGestureState(options, { ...baseRecord, status: 'ready', dir: projectDir, source: resolution.source, brief: resolution.brief || null })
    }
  } else if (resolution.kind === 'live') {
    writeGestureState(options, { ...baseRecord, status: 'live', mode: 'live', dir: null, brief: resolution.brief || null })
  } else {
    notice = resolution.message
    writeGestureState(options, { ...baseRecord, status: 'error', error: resolution.message })
  }

  const appended = []
  if (notice.length > 0) appended.push(makeNoticeMessage(notice))

  // ZT26-001: the plugin listener is registered BEFORE the preset/tool-skill
  // listener, so Cordis waterfall makes this plugin the OUTER layer and
  // decision.messages after next() does NOT contain the host's later
  // skill-invocation. Never infer "native missing" from decision alone: ask the
  // scoped skills registry (the same call shape host + boost/swarm use) and only
  // fall back when it EXPLICITLY resolves to no definition. A lookup error or a
  // missing skills service is not proof of absence -> no injection (duplicate
  // bodies are worse than a degraded one).
  const nativeSkillInjected = decision.messages.some((message) => {
    const source = message === null || message === undefined ? undefined : message.source
    return source !== null && source !== undefined && source.kind === 'skill-invocation' && source.name === GESTURE_NAME
  })
  let skillState = 'unchecked'
  let lookupReason = ''
  try {
    const skills = typeof options.getSkills === 'function' ? options.getSkills() : undefined
    if (skills !== null && skills !== undefined && typeof skills.get === 'function') {
      const definition = await skills.get(GESTURE_NAME, {
        cwd: header !== null && header !== undefined ? header.cwd : undefined,
        signal: payload !== null && payload !== undefined ? payload.signal : undefined,
        scope: agent,
      })
      if (definition === null || definition === undefined) {
        skillState = 'missing'
        lookupReason = 'skills.get(teamwork) 未返回技能定义'
      } else if (typeof definition.content !== 'string' || definition.content.trim().length === 0) {
        skillState = 'empty'
        lookupReason = 'skills.get(teamwork) 返回的技能正文为空'
      } else {
        skillState = 'available'
      }
    } else {
      lookupReason = 'skills 服务不可用'
    }
  } catch (error) {
    lookupReason = '技能加载检查失败：' + errorText(error)
  }
  if (nativeSkillInjected === false && (skillState === 'missing' || skillState === 'empty')) {
    const body = readSkillBody(options)
    if (body.length > 0) {
      appended.push(makeNoticeMessage('teamwork 技能加载未成功（' + lookupReason + '）；已由插件在同步内兜底注入技能正文（Q4）。'))
      appended.push(makeSkillFallbackMessage(body))
    }
  }
  if (appended.length === 0) return decision
  return { ...decision, messages: [...decision.messages, ...appended] }
}

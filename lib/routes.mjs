/**
 * teamwork same-origin data routes: ctx.webServer.register({kind:'prefix',
 * path:'/dsh-plugin-teamwork'}), WebResource (GET/HEAD only, Fetch Request ->
 * Response). Contract: PLAN v2 §1.11.3; R-03 probe (B0) requires the plugin to
 * validate Host/Origin and the registered dir realpath itself.
 *
 * Routes:
 *   GET /dsh-plugin-teamwork/ensure?sessionId=       -> {ok,dir,routeMode,lastDir}
 *   GET /dsh-plugin-teamwork/api/registry            -> projects/lastDir/etag
 *   GET /dsh-plugin-teamwork/api/tree?dir=&etag=      -> tree.json payload / unchanged
 *   GET /dsh-plugin-teamwork/api/node?dir=&node=&file=&maxBytes=&full= -> file body
 *   GET /dsh-plugin-teamwork/api/health              -> service probe
 *
 * COPIED-FROM: architecture spec §1.11.3/§5.4 B3-3;
 *              architecture spec §4 (R-03 auth semantics);
 *              architecture spec T41/T42/T66/T67/T71/T74
 * copy-date: 2026-11-19 (v2 B3)
 */
import { NodeFileError, readNodeFile } from './node-files.mjs'
import { ROUTE_PREFIX, routeMode } from './paths.mjs'
import { publicProject, registryEtag } from './registry.mjs'

/** Maximum bytes echoed in a JSON error message for a hostile dir value. */
const MAX_ECHO = 200

/**
 * Session id shape used by the ensure route. Aligned with the swarm plugin's
 * paths helper (PLAN §1.5.2): a wide id gate that accepts real DSH session ids
 * such as "session-<uuid>", bare uuid and plain ids, while still rejecting path
 * separators / traversal characters. 8..128 chars total.
 */
const SESSION_ID_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{7,127}$/u

/** JSON response with the contract headers (no-store, utf-8, no absolute paths in errors). */
function jsonResponse(request, data, status = 200, extraHeaders = {}) {
  const headers = {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    ...extraHeaders,
  }
  const body = request.method === 'HEAD' ? null : JSON.stringify(data)
  return new Response(body, { status, headers })
}

/** Error envelope: {"schemaVersion":1,"error":{"code","message"}}. */
function errorResponse(request, status, code, message, extra = {}) {
  return jsonResponse(request, { schemaVersion: 1, error: { code, message } }, status, extra)
}

/** Echo a request value safely (bounded, control chars stripped). */
function echo(value) {
  return String(value ?? '').replace(/[\u0000-\u001f]/gu, ' ').slice(0, MAX_ECHO)
}

/** Parse an integer query parameter with bounds. */
function intParam(url, name, fallback) {
  const raw = url.searchParams.get(name)
  if (raw === null || raw.trim().length === 0) return fallback
  const parsed = Number(raw)
  if (!Number.isFinite(parsed) || parsed < 0) return fallback
  return Math.trunc(parsed)
}

/** True when a Host header value is a loopback authority (DNS-rebinding gate). */
export function isLoopbackHost(hostHeader) {
  if (typeof hostHeader !== 'string' || hostHeader.length === 0) return false
  const lower = hostHeader.toLowerCase()
  let hostname = lower
  if (lower.startsWith('[')) {
    const close = lower.indexOf(']')
    if (close < 0) return false
    hostname = lower.slice(0, close + 1)
  } else {
    const colon = lower.indexOf(':')
    hostname = colon < 0 ? lower : lower.slice(0, colon)
  }
  if (hostname === 'localhost' || hostname === '[::1]' || hostname === '::1') return true
  return /^127\.\d+\.\d+\.\d+$/u.test(hostname)
}

/**
 * Validate Host/Origin for one route request (R-03: the framework does not).
 * - missing Host is accepted for in-process readResource calls;
 * - Host must be a loopback authority over HTTP;
 * - a present Origin must be same-authority (cross-site GET returns 403).
 * @returns {Response | undefined} 403 response when rejected
 */
export function checkLocalRequest(request) {
  const host = request.headers.get('host')
  if (host !== null && host.length > 0 && !isLoopbackHost(host)) {
    return errorResponse(request, 403, 'bad-host', 'request Host is not loopback: ' + echo(host))
  }
  const origin = request.headers.get('origin')
  if (origin !== null && origin.length > 0 && origin !== 'null') {
    let parsed
    try {
      parsed = new URL(origin)
    } catch {
      return errorResponse(request, 403, 'bad-origin', 'request Origin is not a valid URL')
    }
    const hostname = parsed.hostname.toLowerCase()
    const originAuthority = hostname + (parsed.port ? ':' + parsed.port : '')
    const hostAuthority = String(host ?? '').toLowerCase()
    const sameAuthority = hostAuthority.length > 0
      && (originAuthority === hostAuthority
        || originAuthority === hostAuthority.replace(/:\d+$/u, '')
        || hostAuthority === hostname)
    if (!sameAuthority) {
      return errorResponse(request, 403, 'bad-origin', 'cross-site Origin rejected: ' + echo(origin))
    }
  }
  return undefined
}

/** Public route payload for one ensure request. */
function ensurePayload(runtime, sessionId) {
  const registry = runtime.loadRegistry()
  const lastDir = typeof registry.lastDir === 'string' ? registry.lastDir : null
  const dir = runtime.dirForSession(sessionId)
  return {
    ok: true,
    schemaVersion: 1,
    sessionId,
    dir,
    routeMode: routeMode(runtime.env),
    lastDir,
  }
}

/**
 * Create the WebResource handler for the teamwork prefix route.
 * @param {ReturnType<import('./registry.mjs').createTeamworkRuntime>} runtime lazy host runtime
 * @returns {(request: Request) => Promise<Response>} resource
 */
export function createTeamworkResource(runtime) {
  return async function teamworkResource(request) {
    const method = request.method.toUpperCase()
    if (method !== 'GET' && method !== 'HEAD') {
      return jsonResponse(request, { schemaVersion: 1, error: { code: 'method-not-allowed', message: 'only GET/HEAD' } }, 405, {
        allow: 'GET, HEAD',
      })
    }
    const rejection = checkLocalRequest(request)
    if (rejection !== undefined) return rejection
    let url
    try {
      url = new URL(request.url, 'http://placeholder.invalid')
    } catch {
      return errorResponse(request, 400, 'bad-request', 'request URL is not parseable')
    }
    const pathname = url.pathname
    if (pathname !== ROUTE_PREFIX && !pathname.startsWith(ROUTE_PREFIX + '/')) {
      return errorResponse(request, 404, 'not-found', 'unknown teamwork route')
    }
    const suffix = pathname.slice(ROUTE_PREFIX.length) || '/'
    try {
      if (suffix === '/ensure') {
        const sessionId = url.searchParams.get('sessionId') ?? ''
        if (!SESSION_ID_RE.test(sessionId)) {
          return jsonResponse(request, {
            ok: false,
            schemaVersion: 1,
            error: { code: 'bad-session', message: 'sessionId missing or malformed' },
          }, 400)
        }
        return jsonResponse(request, ensurePayload(runtime, sessionId))
      }
      if (suffix === '/api/health') {
        return jsonResponse(request, {
          service: 'dsh-plugin-teamwork',
          schemaVersion: 1,
          ok: true,
          routeMode: routeMode(runtime.env),
        })
      }
      if (suffix === '/api/registry') {
        const registry = runtime.loadRegistry()
        return jsonResponse(request, {
          schemaVersion: 1,
          etag: registryEtag(registry),
          lastDir: registry.lastDir ?? null,
          projects: (registry.projects ?? []).map(publicProject),
        })
      }
      if (suffix === '/api/tree') {
        const dir = url.searchParams.get('dir') ?? ''
        if (dir.trim().length === 0) {
          return errorResponse(request, 400, 'bad-dir', 'dir query parameter is required')
        }
        let result
        try {
          result = await runtime.readTree(dir)
        } catch (error) {
          if (error !== null && typeof error === 'object' && error.code === 'UNREGISTERED_DIR') {
            return errorResponse(request, 403, 'unregistered-dir', 'dir is not a registered teamwork archive: ' + echo(dir))
          }
          if (error !== null && typeof error === 'object' && error.code === 'PROJECT_NOT_FOUND') {
            return errorResponse(request, 404, 'project-not-found', 'registered archive directory is missing: ' + echo(dir))
          }
          return errorResponse(request, 500, 'scan-failed', 'archive scan failed: ' + echo(errorMessage(error)))
        }
        const requestedEtag = url.searchParams.get('etag')
        if (requestedEtag !== null && requestedEtag.length > 0 && requestedEtag === result.etag) {
          return jsonResponse(request, { schemaVersion: 1, unchanged: true, etag: result.etag })
        }
        return jsonResponse(request, {
          schemaVersion: 1,
          generatedAt: result.tree.generatedAt ?? null,
          sourceDir: result.tree.sourceDir ?? null,
          etag: result.etag,
          stats: result.tree.stats,
          nodes: result.tree.nodes,
          edges: result.tree.edges,
        })
      }
      if (suffix === '/api/node') {
        const dir = url.searchParams.get('dir') ?? ''
        const nodeName = url.searchParams.get('node') ?? ''
        const fileName = url.searchParams.get('file') ?? ''
        if (dir.trim().length === 0 || nodeName.trim().length === 0 || fileName.trim().length === 0) {
          return errorResponse(request, 400, 'bad-request', 'dir, node and file query parameters are required')
        }
        const project = runtime.findProjectLenient(dir)
        if (project === undefined) {
          return errorResponse(request, 403, 'unregistered-dir', 'dir is not a registered teamwork archive: ' + echo(dir))
        }
        const maxBytes = intParam(url, 'maxBytes', runtime.nodeMaxBytes())
        const full = url.searchParams.get('full') === '1' || url.searchParams.get('full') === 'true'
        try {
          const payload = readNodeFile({
            archiveDir: project.realpath,
            dirForDisplay: project.dir,
            node: nodeName,
            file: fileName,
            maxBytes,
            full,
            hardMaxBytes: runtime.nodeFullMaxBytes(),
          })
          return jsonResponse(request, payload)
        } catch (error) {
          if (error instanceof NodeFileError) {
            const status = error.code === 'path-escape' || error.code === 'bad-request'
              ? 400
              : error.code === 'binary-unsupported'
                ? 415
                : error.code === 'too-large'
                  ? 413
                  : 404
            return errorResponse(request, status, error.code, error.message)
          }
          return errorResponse(request, 500, 'read-failed', 'node file read failed: ' + echo(errorMessage(error)))
        }
      }
      return errorResponse(request, 404, 'not-found', 'unknown teamwork route')
    } catch (error) {
      return errorResponse(request, 500, 'internal-error', 'teamwork route failed: ' + echo(errorMessage(error)))
    }
  }
}

/** Render an unknown thrown value without a stack trace. */
function errorMessage(error) {
  if (error instanceof Error) {
    const code = typeof error.code === 'string' ? ' (code ' + error.code + ')' : ''
    return error.message + code
  }
  try {
    return String(error)
  } catch {
    return 'unrenderable error'
  }
}

/**
 * Register the prefix route on the host webServer (apply-time register only).
 * @param {{ webServer: { register: Function }, effect?: Function }} ctx host context
 * @param {object} runtime teamwork runtime
 * @returns {void}
 */
export function registerTeamworkRoutes(ctx, runtime) {
  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: ROUTE_PREFIX,
    resource: createTeamworkResource(runtime),
  }), 'dsh-plugin-teamwork: same-origin GET routes')
}

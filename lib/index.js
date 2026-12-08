/**
 * dsh-plugin-teamwork host entry (ESM), phase 2.6 A wiring.
 *
 * apply() only:
 *   1. idempotently installs the bundled teamwork SKILL.md (must exist before any
 *      session; the native skill gesture is the only host-side entry now),
 *   2. registers one agent/pre-step handler for the /teamwork gesture gate
 *      (same-step directory resolution + scan + registry + Q4 skill fallback),
 *   3. registers the same-origin GET routes under /dsh-plugin-teamwork/.
 * No host slash command is registered (R5 ruling: the skills gesture replaces
 * it; a same-name command would intercept the menu line). No archive scan, no
 * session read, no timer, no child process at apply time.
 *
 * COPIED-FROM: architecture spec §10 (delete commands,
 *              install skill at apply, pre-step same-step, non-user sources);
 *              architecture spec §3.1 A-5;
 *              architecture spec §1.2/§1.5.3/§1.7
 * copy-date: 2026-11-21 (phase 2.6)
 */
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { LOG_PREFIX, resolveDshHome } from './paths.mjs'
import { createPreStepHandler } from './pre-step.mjs'
import { createTeamworkRuntime } from './registry.mjs'
import { registerTeamworkRoutes } from './routes.mjs'
import { ensureSkillInstalled } from './skill-install.mjs'

/** Cordis plugin identity for the host row. */
export const name = 'teamwork'

/** The only required host service: the same-origin route server. */
export const inject = ['webServer']

/** Plugin package root: this entry lives in <root>/lib/index.js. */
const PLUGIN_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

/** Build the runtime used by gesture + routes (no filesystem access yet). */
export function createRuntime(ctx) {
  return createTeamworkRuntime({
    dshHome: resolveDshHome(process.env),
    env: process.env,
    logger: ctx === undefined || ctx === null ? undefined : ctx.logger,
  })
}

/**
 * Register the pre-step gesture gate, the data routes and install the bundled
 * skill. Returns nothing; every registration is effect-scoped.
 */
export function apply(ctx) {
  const logger = ctx === undefined || ctx === null ? undefined : ctx.logger
  const runtime = createRuntime(ctx)
  let initial
  try {
    initial = ensureSkillInstalled({ dshHome: runtime.dshHome, pluginRoot: PLUGIN_ROOT, logger })
  } catch (error) {
    initial = {
      installed: false,
      skipped: false,
      reason: 'install-exception',
      warn: true,
      message: error instanceof Error ? error.message : String(error),
    }
  }
  if (initial !== undefined && initial.warn === true
    && logger !== undefined && logger !== null && typeof logger.warn === 'function') {
    try {
      logger.warn(LOG_PREFIX + ' 技能自安装未完成：' + initial.reason
        + (initial.message === undefined ? '' : '（' + initial.message + '）'))
    } catch {
      // Logging must never fail activation.
    }
  }
  reflectSkillResult(ctx, initial)

  // Optional skills service (Q4 fallback checks discovery); absence is fine.
  let skillsService
  try {
    if (ctx !== undefined && ctx !== null && typeof ctx.inject === 'function') {
      ctx.inject(['skills'], (scope) => {
        try {
          skillsService = typeof scope.get === 'function' ? scope.get('skills') : undefined
        } catch {
          skillsService = undefined
        }
      })
    }
  } catch {
    skillsService = undefined
  }

  const handler = createPreStepHandler({
    runtime,
    dshHome: runtime.dshHome,
    env: process.env,
    getSkills: () => {
      try {
        const live = typeof ctx.get === 'function' ? ctx.get('skills') : undefined
        return live !== undefined ? live : skillsService
      } catch {
        return skillsService
      }
    },
    bundledSkillPath: join(PLUGIN_ROOT, 'skills', 'teamwork', 'SKILL.md'),
    logger,
  })
  if (ctx !== undefined && ctx !== null && typeof ctx.on === 'function') {
    ctx.effect(() => ctx.on('agent/pre-step', handler), 'dsh-plugin-teamwork: agent/pre-step gesture gate')
  }

  registerTeamworkRoutes(ctx, runtime)
}

/** Keep the install outcome observable for diagnostics without a hard dependency. */
function reflectSkillResult(ctx, result) {
  if (ctx === undefined || ctx === null || ctx.reflect === undefined || result === undefined) return
  try {
    ctx.reflect.provide('dshPluginTeamworkSkillInstall', result)
  } catch {
    // Provide is best effort; diagnostics never block activation.
  }
}

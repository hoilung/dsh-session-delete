/**
 * Host half of the "Delete session" bundle.
 *
 * Exposes one Typert Remote service, `sessionDelete`, that removes a session
 * from the workspace list. By default this is non-physical: only the durable
 * workspace registry is updated and all stored data is kept. When the request
 * sets `physical: true` (the confirmation dialog's opt-in checkbox), the
 * session's own on-disk data is also removed:
 *   - `~/.dsh/sessions/<project>/<encoded-session-id>/` (its JSONL log folder)
 *   - `~/.dsh/storages/session_projcache/sessions/<encoded-session-id>.json`
 *
 * The Client half (client.js) contributes a localized "删除会话 / Remove session"
 * row to the workspace session menu, separated by a hairline, and calls this
 * service after confirmation.
 */
import { readdir, rm, stat } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { homedir } from 'node:os'
import { TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol'

/** Marker key the Typert Gateway reads to discover source-mode Remote methods. */
const REMOTE_METHODS = '@deepseek-ai/dsh-typert-protocol/remote-methods'

/**
 * Encode a SessionId into its filesystem segment name, matching
 * `encodeSegment` in dsh-session-persistence-jsonl/src/format.ts:
 * `[A-Za-z0-9._-]` stays verbatim except `~`; every other UTF-16 code unit
 * becomes `~XXXX` (uppercase hex, 4 digits).
 */
function encodeSegment(raw) {
  if (raw.length === 0) throw new Error('cannot encode an empty path segment')
  if (raw === '.') return '~002E'
  if (raw === '..') return '~002E~002E'
  let out = ''
  for (let i = 0; i < raw.length; i++) {
    const code = raw.charCodeAt(i)
    const ch = String.fromCharCode(code)
    if (ch !== '~' && /^[A-Za-z0-9._-]$/.test(ch)) out += ch
    else out += '~' + code.toString(16).toUpperCase().padStart(4, '0')
  }
  return out
}

/** DSH home directory, mirroring the runtime's default resolution. */
function dshHome() {
  if (process.env.DSH_HOME) return process.env.DSH_HOME
  return join(homedir(), '.dsh')
}

/** Resolve after `promise` settles or `ms` elapses, whichever comes first. */
function bounded(promise, ms) {
  return new Promise((resolve) => {
    let settled = false
    const finish = () => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      resolve()
    }
    const timer = setTimeout(finish, ms)
    Promise.resolve(promise).then(finish, finish)
  })
}

async function exists(path) {
  try { await stat(path); return true } catch { return false }
}

export class SessionDelete extends TypertRemoteService {
  static inject = ['workspaceRegistry', 'agents', 'sessionPersistence']

  constructor(ctx) {
    super(ctx, 'sessionDelete', { namespace: 'sessionDelete' })
  }

  /**
   * Remove one session from every workspace list; optionally erase its on-disk data.
   * @param {object} request - `{ sessionId, physical?: boolean }`.
   * @returns {Promise<{ ok: boolean; sessionId: string; removed: string[]; deleted?: string[]; error?: string }>}
   */
  async delete(request) {
    const sessionId = String(request?.sessionId ?? '')
    const physical = request?.physical === true
    if (!sessionId) return { ok: false, sessionId, removed: [], error: 'missing sessionId' }

    const removed = []
    const deleted = []
    try {
      // --- Step 1: detach from the durable workspace registry (always, fast). ---
      const registry = this.ctx.workspaceRegistry
      try { await registry.unpinSession(sessionId) } catch { /* not pinned */ }
      try { await registry.unarchiveSession(sessionId) } catch { /* not archived */ }
      for (const workspace of registry.list()) {
        try {
          const before = workspace.sessionIds ? [...workspace.sessionIds] : []
          if (before.includes(sessionId)) {
            await workspace.detachSession(sessionId)
            removed.push(workspace.id)
          }
        } catch { /* not attached here or already detached */ }
      }

      if (!physical) return { ok: true, sessionId, removed }

      // --- Step 2 (opt-in): erase the session's own on-disk data. ---
      // Capture the persistence location before anything else; it names the exact session folder.
      let snapshot
      try { snapshot = await this.ctx.sessionPersistence?.stat?.(sessionId) } catch { /* fall back to scanning */ }

      // Best-effort stop of running work, bounded so the dialog cannot hang.
      try { await bounded(this.ctx.parallel('workspace/session-stop', { sessionId }), 2500) } catch { /* best effort */ }
      const agent = this.ctx.agents?.get?.(sessionId)
      if (agent) {
        try { if (agent.status === 'running') agent.cancel({ kind: 'disposed' }) } catch { /* already stopped */ }
        try { await bounded(agent.whenIdle?.(), 1500) } catch { /* never block deletion on a stuck agent */ }
      }

      // Collect every session-id directory under the configured sessions root (covers moved sessions).
      const root = join(dshHome(), 'sessions')
      const segment = encodeSegment(sessionId)
      const targets = new Set()
      if (snapshot?.location?.path) targets.add(dirname(snapshot.location.path))
      try {
        const entries = await readdir(root, { withFileTypes: true })
        for (const entry of entries) {
          if (entry.isDirectory()) targets.add(join(root, entry.name, segment))
        }
      } catch { /* sessions root may not exist */ }

      const failures = []
      for (const target of targets) {
        try {
          const had = await exists(target)
          await rm(target, { recursive: true, force: true, maxRetries: 3, retryDelay: 150 })
          if (had) deleted.push(target)
        } catch (error) {
          failures.push(`${target}: ${error instanceof Error ? error.message : String(error)}`)
        }
      }

      // Remove the session's projection cache file as part of its on-disk content.
      const cacheFile = join(dshHome(), 'storages', 'session_projcache', 'sessions', `${segment}.json`)
      try {
        const had = await exists(cacheFile)
        await rm(cacheFile, { force: true, maxRetries: 3, retryDelay: 150 })
        if (had) deleted.push(cacheFile)
      } catch (error) {
        failures.push(`${cacheFile}: ${error instanceof Error ? error.message : String(error)}`)
      }

      if (failures.length > 0) {
        return { ok: false, sessionId, removed, deleted, error: failures.join('; ') }
      }

      // Refresh any session-list subscribers after physical removal.
      try { this.ctx.emit('api-session/removed', sessionId) } catch { /* best effort */ }

      return { ok: true, sessionId, removed, deleted }
    } catch (error) {
      return { ok: false, sessionId, removed, deleted, error: error instanceof Error ? error.message : String(error) }
    }
  }
}

// Source-mode Remote marker: exposes `delete` as endpoint `sessionDelete/delete`.
Object.defineProperty(SessionDelete.prototype, REMOTE_METHODS, {
  configurable: true,
  value: Object.freeze({
    version: 1,
    methods: Object.freeze([
      Object.freeze({
        method: 'delete',
        invocation: Object.freeze({ kind: 'direct' }),
      }),
    ]),
  }),
})

export default SessionDelete
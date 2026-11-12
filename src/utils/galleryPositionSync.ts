import { profileHeaders } from './viewerProfile'
import {
  clearListPosition,
  ListPosition,
  readListPosition,
  syncsListPosition,
  saveListPosition,
} from './galleryListCache'

interface SavedPosition {
  revision: number
  position: Omit<ListPosition, 'updatedAt'> | null
  updatedAt: number
}
interface Session {
  used: number
  busy: number
  revision?: number
  blocked: boolean
  pending?: ListPosition | null
  timer?: ReturnType<typeof setTimeout>
  queue: Promise<void>
}
const sessions = new Map<string, Session>()
function pruneSessions(protectedKey?: string) {
  const now = Date.now()
  for (const [key, state] of sessions) {
    if (
      key === protectedKey ||
      state.busy ||
      state.timer ||
      state.pending !== undefined
    )
      continue
    if (sessions.size > 64 || now - state.used > 3600000) sessions.delete(key)
  }
}
function session(key: string) {
  const state = sessions.get(key) || {
    used: Date.now(),
    busy: 0,
    blocked: false,
    queue: Promise.resolve(),
  }
  state.used = Date.now()
  sessions.delete(key)
  sessions.set(key, state)
  pruneSessions(key)
  return state
}
async function request(key: string): Promise<SavedPosition> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 10000)
  let response: Response
  try {
    response = await fetch(
      `/ehentaiview/api/list-position?key=${encodeURIComponent(key)}`,
      {
        cache: 'no-store',
        signal: controller.signal,
        headers: profileHeaders(),
      }
    )
  } finally {
    clearTimeout(timer)
  }
  if (!response.ok) throw new Error('Position unavailable')
  const value = await response.json()
  if (value.error || !Number.isSafeInteger(value.revision))
    throw new Error('Invalid position')
  return value
}
export async function restoreSharedPosition(key: string) {
  if (!syncsListPosition(key)) return readListPosition(key)
  const state = session(key)
  state.busy++
  try {
    if (state.timer) {
      clearTimeout(state.timer)
      state.timer = undefined
    }
    flushSharedPosition(key)
    await state.queue
    try {
      const saved = await request(key)
      state.revision = saved.revision
      state.pending = undefined
      state.blocked = false
      if (saved.position)
        saveListPosition(key, { ...saved.position, updatedAt: Date.now() })
      else if (saved.revision > 0) clearListPosition(key)
    } catch (_) {
      /* Offline browsing retains the local anchor. */
    }
    return readListPosition(key)
  } finally {
    state.busy--
    pruneSessions()
  }
}
export function flushSharedPosition(key: string) {
  if (!syncsListPosition(key)) return
  const state = session(key)
  if (state.timer) {
    clearTimeout(state.timer)
    state.timer = undefined
  }
  if (
    state.pending === undefined ||
    state.blocked ||
    state.revision === undefined
  )
    return
  const position = state.pending
  state.pending = undefined
  state.busy++
  state.queue = state.queue
    .then(async () => {
      if (state.blocked) return
      try {
        const controller = new AbortController()
        const timer = setTimeout(() => controller.abort(), 10000)
        const response = await fetch('/ehentaiview/api/list-position', {
          signal: controller.signal,
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', ...profileHeaders() },
          keepalive: true,
          body: JSON.stringify({
            key,
            position,
            expectedRevision: state.revision,
          }),
        }).finally(() => clearTimeout(timer))
        if (response.status === 409) {
          state.blocked = true
          state.pending = undefined
          window.dispatchEvent(new CustomEvent('gallery-position-conflict'))
          return
        }
        if (!response.ok) throw new Error('Save failed')
        const saved = await response.json()
        state.revision = saved.revision
      } catch (_) {
        if (state.pending === undefined) state.pending = position
      }
    })
    .finally(() => {
      state.busy--
      pruneSessions()
    })
}
export function scheduleSharedPosition(key: string, position: ListPosition) {
  if (!syncsListPosition(key)) return
  const state = session(key)
  state.pending = position
  if (!state.timer)
    state.timer = setTimeout(() => flushSharedPosition(key), 2000)
}
export async function resetSharedPosition(key: string) {
  clearListPosition(key)
  if (!syncsListPosition(key)) return
  const state = session(key)
  state.busy++
  try {
    if (state.timer) clearTimeout(state.timer)
    state.timer = undefined
    state.pending = undefined
    await state.queue
    // An explicit return-to-top may intentionally replace a newer remote anchor.
    const saved = await request(key)
    state.revision = saved.revision
    state.blocked = false
    state.pending = null
    flushSharedPosition(key)
    await state.queue
    if (state.blocked || state.pending !== undefined)
      throw new Error('Reset failed')
  } finally {
    state.busy--
    pruneSessions()
  }
}

if (typeof window !== 'undefined')
  window.addEventListener('gallery-auth-changed', () => {
    for (const state of sessions.values()) {
      if (state.timer) clearTimeout(state.timer)
      state.pending = undefined
      state.blocked = true
    }
    sessions.clear()
  })

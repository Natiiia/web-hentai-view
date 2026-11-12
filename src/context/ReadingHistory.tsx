import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useMemo,
  useState,
} from 'react'
import { Alert, Box, Button } from '@mui/material'
import CircularProgress from '@/components/GlassSpinner'
import { useRouter } from 'next/router'
import { IndexListItemPorps } from '@/interface/gallery'
import { profileId, profileStorageKey } from '@/utils/viewerProfile'
function compactRecord(record: IndexListItemPorps): IndexListItemPorps {
  const result: Record<string, unknown> = {}
  for (const key of [
    'gid',
    'token',
    'title',
    'title_jpn',
    'category',
    'thumb',
    'uploader',
    'filecount',
    'filesize',
    'rating',
    'language',
    'url',
    'path',
    'rating_count',
    'favcount',
    'favoritelink',
  ])
    result[key] = String(record[key as keyof IndexListItemPorps] || '').slice(
      0,
      ['title', 'title_jpn', 'thumb', 'url'].includes(key) ? 2048 : 256
    )
  result.posted = Number(record.posted) || 0
  result.tags = Array.isArray(record.tags)
    ? record.tags.slice(0, 20).map((tag) => ({
        tagName: String(tag.tagName || '').slice(0, 160),
        namespace: String(tag.namespace || '').slice(0, 80),
        watched: !!tag.watched,
      }))
    : []
  return result as unknown as IndexListItemPorps
}
interface Progress {
  page: number
  revision: number
  updatedAt: number
}
interface Snapshot {
  history: IndexListItemPorps[]
  progress: Record<string, Progress>
}
interface Value {
  history: IndexListItemPorps[]
  ready: boolean
  error: string
  remember: (record: IndexListItemPorps) => void
  retry: () => void
}
interface ProgressValue {
  getPage: (key: string) => number | undefined
  subscribe: (key: string, listener: () => void) => () => void
  setPage: (key: string, page: number) => void
}
const ProgressContext = createContext<ProgressValue | null>(null)
const ActionsContext = createContext<
  ((record: IndexListItemPorps) => void) | null
>(null)
export function useRememberGallery() {
  const action = useContext(ActionsContext)
  if (!action) throw new Error('Reading history provider missing')
  return action
}
export function useBookProgress(key: string) {
  const store = useContext(ProgressContext)
  if (!store) throw new Error('Reading history provider missing')
  const [value, setValue] = useState(() => ({ key, page: store.getPage(key) }))
  useEffect(() => {
    const refresh = () =>
      setValue((previous) => {
        const page = store.getPage(key)
        return previous.key === key && previous.page === page
          ? previous
          : { key, page }
      })
    const unsubscribe = store.subscribe(key, refresh)
    refresh()
    return unsubscribe
  }, [key, store])
  const setPage = useCallback(
    (page: number) => store.setPage(key, page),
    [key, store]
  )
  return [value.key === key ? value.page : store.getPage(key), setPage] as const
}
const Context = createContext<Value | null>(null)
export function useReadingHistory() {
  const value = useContext(Context)
  if (!value) throw new Error('Reading history provider missing')
  return value
}
export const ReadingHistoryProvider: React.FC = ({ children }) => {
  const router = useRouter()
  const id = useRef(profileId()).current
  const [snapshot, setSnapshot] = useState<Snapshot>({
    history: [],
    progress: {},
  })
  const state = useRef(snapshot)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const pendingPages = useRef(new Map<string, number>())
  const pendingVisits = useRef(new Map<string, IndexListItemPorps>())
  const queue = useRef(Promise.resolve())
  const timer = useRef<ReturnType<typeof setTimeout>>()
  const listeners = useRef(new Map<string, Set<() => void>>())
  const publish = useCallback((value: Snapshot) => {
    const previous = state.current
    state.current = value
    setSnapshot(value)
    listeners.current.forEach((subscribers, key) => {
      if (previous.progress[key]?.page !== value.progress[key]?.page)
        subscribers.forEach((notify) => notify())
    })
  }, [])
  const updateProgress = useCallback((key: string, value: Progress) => {
    const previous = state.current.progress[key]?.page
    state.current.progress[key] = value
    if (previous !== value.page)
      listeners.current.get(key)?.forEach((notify) => notify())
  }, [])
  const request = useCallback(
    async (path: string, body?: unknown, method = 'POST') => {
      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), 12000)
      try {
        const response = await fetch(
          '/ehentaiview/api/reading-history' + path,
          {
            method: body === undefined ? 'GET' : method,
            headers: {
              'Content-Type': 'application/json',
              'X-Viewer-Profile': id,
            },
            cache: 'no-store',
            keepalive: body !== undefined && path !== '/import',
            signal: controller.signal,
            ...(body === undefined ? {} : { body: JSON.stringify(body) }),
          }
        )
        const data = await response.json()
        if (!response.ok || data.error) {
          if (data.code === 'PROFILE_REQUIRED')
            window.dispatchEvent(new Event('viewer-profile-required'))
          throw Object.assign(new Error(data.message || '阅读记录同步失败'), {
            status: response.status,
            current: data.current,
          })
        }
        return data
      } finally {
        clearTimeout(timeout)
      }
    },
    [id]
  )
  const flush = useCallback(() => {
    if (timer.current) {
      clearTimeout(timer.current)
      timer.current = undefined
    }
    queue.current = queue.current
      .then(async () => {
        let failed = false
        const visits = [...pendingVisits.current.values()]
        pendingVisits.current.clear()
        for (const record of visits) {
          try {
            await request('/visit', { record })
          } catch (_) {
            if (!pendingVisits.current.has(String(record.gid)))
              pendingVisits.current.set(String(record.gid), record)
            failed = true
          }
        }
        const pages = [...pendingPages.current.entries()]
        pendingPages.current.clear()
        for (const [key, page] of pages) {
          try {
            const saved: Progress = await request(
              '/progress',
              {
                key,
                page,
                expectedRevision: state.current.progress[key]?.revision || 0,
              },
              'PUT'
            )
            const newerPage = pendingPages.current.get(key)
            updateProgress(key, { ...saved, page: newerPage ?? saved.page })
          } catch (failure) {
            const conflict = failure as { status?: number; current?: Progress }
            if (conflict.status === 409 && conflict.current) {
              pendingPages.current.delete(key)
              updateProgress(key, conflict.current)
            } else if (!pendingPages.current.has(key))
              pendingPages.current.set(key, page)
            failed = true
          }
        }
        setError(failed ? '阅读记录尚未同步，请点击重试' : '')
      })
      .catch(() => setError('阅读记录尚未同步，请点击重试'))
    return queue.current
  }, [updateProgress, request])
  const load = useCallback(async () => {
    setError('')
    try {
      await flush()
      const migrationKey = `reading-history-migrated:${id}`
      let migrated = false
      try {
        migrated = localStorage.getItem(migrationKey) === '1'
      } catch (_) {}
      if (!migrated) {
        let history: IndexListItemPorps[] = []
        let pages: Record<string, number> = {}
        try {
          history = JSON.parse(
            localStorage.getItem(profileStorageKey('galleryHistory')) || '[]'
          )
          pages = JSON.parse(
            localStorage.getItem(
              profileStorageKey('comic_read_page_histories')
            ) || '{}'
          )
        } catch (_) {}
        history = Array.isArray(history)
          ? history
              .filter(
                (record) =>
                  record &&
                  /^\d+$/.test(String(record.gid)) &&
                  /^[a-z0-9]{6,80}$/i.test(record.token)
              )
              .slice(0, 500)
              .map(compactRecord)
          : []
        const progress = Object.entries(pages || {})
          .filter(
            ([key, page]) =>
              /^\/\d+\/[a-z0-9]{6,80}\/read$/i.test(key) &&
              Number.isSafeInteger(page) &&
              page >= 0 &&
              page <= 1000000
          )
          .slice(0, 5000)
        for (let offset = 0; offset < history.length; offset += 2)
          await request('/import', {
            history: history.slice(offset, offset + 2),
            progress: {},
          })
        for (let offset = 0; offset < progress.length; offset += 50)
          await request('/import', {
            history: [],
            progress: Object.fromEntries(progress.slice(offset, offset + 50)),
          })
        try {
          localStorage.setItem(migrationKey, '1')
          localStorage.removeItem(profileStorageKey('galleryHistory'))
          localStorage.removeItem(
            profileStorageKey('comic_read_page_histories')
          )
        } catch (_) {}
      }
      const saved: Snapshot = await request('')
      // Include any new local actions made while the refresh request was in flight.
      const progress = { ...saved.progress }
      pendingPages.current.forEach((page, key) => {
        progress[key] = {
          ...(progress[key] || { revision: 0, updatedAt: 0 }),
          page,
        }
      })
      const visits = [...pendingVisits.current.values()].reverse()
      const ids = new Set(visits.map((record) => String(record.gid)))
      publish({
        history: [
          ...visits,
          ...saved.history.filter((record) => !ids.has(String(record.gid))),
        ],
        progress,
      })
      setReady(true)
    } catch (_) {
      setError('无法读取服务器阅读记录，请重试')
    }
  }, [flush, id, publish, request])
  useEffect(() => {
    void load()
    const onHide = () => {
      if (document.visibilityState === 'hidden') void flush()
    }
    const onFocus = () => {
      void load()
    }
    const onLeave = () => {
      void flush()
    }
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('pagehide', onLeave)
    window.addEventListener('focus', onFocus)
    router.events.on('routeChangeStart', onLeave)
    return () => {
      void flush()
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('pagehide', onLeave)
      window.removeEventListener('focus', onFocus)
      router.events.off('routeChangeStart', onLeave)
    }
  }, [flush, load, router.events])
  const remember = useCallback(
    (record: IndexListItemPorps) => {
      record = compactRecord(record)
      pendingVisits.current.set(String(record.gid), record)
      publish({
        ...state.current,
        history: [
          record,
          ...state.current.history.filter(
            (item) => String(item.gid) !== String(record.gid)
          ),
        ].slice(0, 500),
      })
      void flush()
    },
    [flush, publish]
  )
  const setPage = useCallback(
    (key: string, page: number) => {
      if (
        !Number.isSafeInteger(page) ||
        page < 0 ||
        state.current.progress[key]?.page === page
      )
        return
      pendingPages.current.set(key, page)
      updateProgress(key, {
        ...(state.current.progress[key] || { revision: 0, updatedAt: 0 }),
        page,
      })
      if (!timer.current)
        timer.current = setTimeout(() => {
          void flush()
        }, 2000)
    },
    [flush, updateProgress]
  )
  const progressStore = useMemo<ProgressValue>(
    () => ({
      getPage: (key) => state.current.progress[key]?.page,
      setPage,
      subscribe: (key, listener) => {
        const subscribers = listeners.current.get(key) || new Set<() => void>()
        subscribers.add(listener)
        listeners.current.set(key, subscribers)
        return () => {
          subscribers.delete(listener)
          if (!subscribers.size) listeners.current.delete(key)
        }
      },
    }),
    [setPage]
  )
  const retry = useCallback(() => {
    void load()
  }, [load])
  const contextValue = useMemo(
    () => ({ history: snapshot.history, ready, error, remember, retry }),
    [snapshot.history, ready, error, remember, retry]
  )
  const bypass = [
    '/settings/cookies',
    '/settings/profiles',
    '/signin',
  ].includes(router.pathname)
  return (
    <ActionsContext.Provider value={remember}>
      <ProgressContext.Provider value={progressStore}>
        <Context.Provider value={contextValue}>
          {ready || bypass ? (
            <>
              {error && (
                <Alert
                  severity="warning"
                  action={<Button onClick={() => void load()}>重试</Button>}
                >
                  {error}
                </Alert>
              )}
              {children}
            </>
          ) : (
            <Box
              sx={{
                minHeight: '60vh',
                display: 'grid',
                placeItems: 'center',
                p: 3,
              }}
            >
              {error ? (
                <Alert
                  severity="error"
                  action={<Button onClick={() => void load()}>重试</Button>}
                >
                  {error}
                  <Button href="/ehentaiview/settings/profiles">
                    使用者设置
                  </Button>
                </Alert>
              ) : (
                <CircularProgress size={28} />
              )}
            </Box>
          )}
        </Context.Provider>
      </ProgressContext.Provider>
    </ActionsContext.Provider>
  )
}

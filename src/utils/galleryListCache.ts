import { axios } from '@/apis'
import type { GalleriesPage, IndexListItemPorps } from '@/interface/gallery'

export const GALLERY_ROW_HEIGHT = 112
const DATABASE = 'ehentai-gallery-lists-v1'
const MAX_SAVED_LISTS = 6
const MAX_MEMORY_PAGES = 12
const MAX_AGE = 7 * 24 * 60 * 60 * 1000

export interface ListPosition {
  gid: string
  cursor?: string | null
  index: number
  offset: number
  updatedAt: number
}

interface PageRange {
  start: number
  end: number
  persisted: boolean
  pending?: Promise<void>
}

export interface ListEntry {
  key: string
  pages: GalleriesPage[]
  records: (IndexListItemPorps | undefined)[]
  ids: Map<string, number>
  cursors: Map<string, string | null>
  ranges: PageRange[]
  residentPages: Map<number, PageRange>
  window: { start: number; end: number }
  listeners: Set<() => void>
  hydrated: boolean
  hydrating?: Promise<void>
  loading: boolean
  requestVersion?: number
  error?: string
  windowError?: string
  generation: number
  writeQueue: Promise<void>
}

const memory = new Map<string, ListEntry>()
const positions = new Map<string, ListPosition>()
function prunePositions() {
  const now = Date.now()
  for (const [key, value] of positions)
    if (now - value.updatedAt > MAX_AGE) positions.delete(key)
  while (positions.size > 64) positions.delete(positions.keys().next().value)
}
let database: Promise<IDBDatabase | null> | undefined
let generation = 0

function openDatabase(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !window.indexedDB)
    return Promise.resolve(null)
  if (!database) {
    database = new Promise((resolve) => {
      let settled = false
      const finish = (db: IDBDatabase | null) => {
        if (settled) {
          db?.close()
          return
        }
        settled = true
        clearTimeout(timer)
        resolve(db)
      }
      const timer = setTimeout(() => finish(null), 3000)
      try {
        const request = window.indexedDB.open(DATABASE, 2)
        request.onupgradeneeded = (event) => {
          const db = request.result
          if (event.oldVersion < 1) {
            db.createObjectStore('lists', { keyPath: 'key' })
            const pages = db.createObjectStore('pages', { keyPath: 'id' })
            pages.createIndex('listKey', 'listKey')
          }
          const pages = request.transaction!.objectStore('pages')
          if (!pages.indexNames.contains('resumeKey'))
            pages.createIndex('resumeKey', 'resumeKey')
        }
        request.onsuccess = () => finish(request.result)
        request.onerror = () => finish(null)
        request.onblocked = () => finish(null)
      } catch (_) {
        finish(null)
      }
    })
  }
  return database
}

export function getListEntry(key: string): ListEntry {
  const existing = memory.get(key)
  if (existing) {
    memory.delete(key)
    memory.set(key, existing)
    return existing
  }
  const entry: ListEntry = {
    key,
    pages: [],
    records: [],
    ids: new Map(),
    ranges: [],
    residentPages: new Map(),
    window: { start: 0, end: 16 },
    cursors: new Map(),
    listeners: new Set(),
    hydrated: false,
    loading: false,
    generation,
    writeQueue: Promise.resolve(),
  }
  memory.set(key, entry)
  // Keep inactive lists on disk rather than accumulating every visited list in RAM.
  for (const [oldKey, old] of memory) {
    if (memory.size <= 3) break
    if (oldKey !== key && !old.listeners.size && !old.loading)
      memory.delete(oldKey)
  }
  return entry
}

export function notifyList(entry: ListEntry) {
  entry.listeners.forEach((listener) => listener())
}

function appendRecords(entry: ListEntry, page: GalleriesPage) {
  const index = entry.pages.length
  const start = entry.records.length
  entry.pages.push(page)
  for (const record of page.list) {
    const id = String(record.gid)
    if (!entry.ids.has(id)) {
      entry.ids.set(id, entry.records.length)
      entry.records.push(record)
      entry.cursors.set(id, page._listCursor || null)
    }
  }
  const range = { start, end: entry.records.length, persisted: false }
  entry.ranges.push(range)
  entry.residentPages.set(index, range)
}

function trimResidentPages(entry: ListEntry) {
  for (const [index, range] of entry.residentPages) {
    if (entry.residentPages.size <= MAX_MEMORY_PAGES) break
    if (range.start < entry.window.end && range.end > entry.window.start)
      continue
    for (let row = range.start; row < range.end; row++) {
      const record = entry.records[row]
      if (record) entry.cursors.delete(String(record.gid))
      delete entry.records[row]
    }
    entry.residentPages.delete(index)
  }
}

async function persistPage(
  entry: ListEntry,
  index: number,
  page: GalleriesPage,
  range: PageRange
) {
  if (entry.generation !== generation || entry.ranges[index] !== range) return
  const saved = await writePage(entry.key, index, page)
  if (entry.generation !== generation || entry.ranges[index] !== range) return
  range.persisted = saved
  // Pagination only needs the descriptor; row objects live in the bounded working set.
  entry.pages[index] = { ...page, list: [] }
  trimResidentPages(entry)
}

async function readPage(
  key: string,
  index: number
): Promise<GalleriesPage | null> {
  const db = await openDatabase()
  if (!db) return null
  return new Promise((resolve) => {
    try {
      const tx = db.transaction('pages', 'readonly')
      const request = tx.objectStore('pages').get(`${key}:${index}`)
      tx.oncomplete = () =>
        resolve(
          Array.isArray(request.result?.page?.list) ? request.result.page : null
        )
      tx.onerror = () => resolve(null)
      tx.onabort = () => resolve(null)
    } catch (_) {
      resolve(null)
    }
  })
}

export async function loadListWindow(
  entry: ListEntry,
  start: number,
  end: number
) {
  entry.window = { start, end }
  const previousError = entry.windowError
  entry.windowError = undefined
  // Locate overlapping page ranges without scanning all previously visited pages.
  let low = 0,
    high = entry.ranges.length
  while (low < high) {
    const middle = (low + high) >>> 1
    if (entry.ranges[middle].end <= start) low = middle + 1
    else high = middle
  }
  const requests: Promise<void>[] = []
  for (let index = low; index < entry.ranges.length; index++) {
    const range = entry.ranges[index]
    if (range.start >= end) break
    if (entry.residentPages.has(index)) {
      entry.residentPages.delete(index)
      entry.residentPages.set(index, range)
      continue
    }
    if (!range.pending) {
      range.pending = (async () => {
        await entry.writeQueue
        let page = await readPage(entry.key, index)
        const url = (
          entry.pages[index] as GalleriesPage & { _reloadUrl?: string }
        )?._reloadUrl
        if (!page && url) {
          try {
            const { data } = await axios.get<GalleriesPage>(url, {
              timeout: 45000,
            })
            if (!data.error && Array.isArray(data.list))
              page = { ...data, _listCursor: entry.pages[index]._listCursor }
          } catch (_) {
            /* Leave the retry action available. */
          }
        }
        if (entry.generation !== generation || entry.ranges[index] !== range)
          return
        if (!page) {
          entry.windowError = '列表缓存读取失败，请点击重试或返回顶部'
          notifyList(entry)
          return
        }
        for (const record of page.list) {
          const row = entry.ids.get(String(record.gid))
          if (row !== undefined && row >= range.start && row < range.end) {
            entry.records[row] = record
            entry.cursors.set(String(record.gid), page._listCursor || null)
          }
        }
        let missing = false
        for (let row = range.start; row < range.end; row++)
          if (!entry.records[row]) missing = true
        if (missing) {
          for (let row = range.start; row < range.end; row++) {
            const record = entry.records[row]
            if (record) entry.cursors.delete(String(record.gid))
            delete entry.records[row]
          }
          entry.windowError = '此分页内容已变化，请重试或返回顶部刷新列表'
          notifyList(entry)
          return
        }
        entry.residentPages.set(index, range)
        trimResidentPages(entry)
        notifyList(entry)
      })().finally(() => {
        range.pending = undefined
      })
    }
    requests.push(range.pending)
  }
  trimResidentPages(entry)
  await Promise.all(requests)
  if (previousError) notifyList(entry)
}

export function resetListEntry(entry: ListEntry) {
  entry.pages = []
  entry.records = []
  entry.ids.clear()
  entry.cursors.clear()
  entry.ranges = []
  entry.residentPages.clear()
  entry.window = { start: 0, end: 16 }
  entry.windowError = undefined
}

async function readPages(
  key: string,
  position?: ListPosition
): Promise<GalleriesPage[]> {
  const db = await openDatabase()
  if (!db) return []
  return new Promise((resolve) => {
    try {
      const transaction = db.transaction(['lists', 'pages'], 'readonly')
      const rows: { index: number; page: GalleriesPage }[] = []
      const pages = transaction.objectStore('pages')
      const meta = transaction.objectStore('lists').get(key)
      meta.onsuccess = () => {
        if (!meta.result || Date.now() - meta.result.updatedAt > MAX_AGE) return
        const anchor = position?.cursor
          ? pages.index('resumeKey').get([key, position.cursor])
          : pages.get(`${key}:0`)
        anchor.onsuccess = () => {
          if (!anchor.result) return
          const start = Math.max(0, anchor.result.index - 2)
          for (let index = start; index < start + 8; index++) {
            const request = pages.get(`${key}:${index}`)
            request.onsuccess = () => {
              if (Array.isArray(request.result?.page?.list))
                rows.push(request.result)
            }
          }
        }
      }
      transaction.oncomplete = () => {
        rows.sort((a, b) => a.index - b.index)
        const contiguous: GalleriesPage[] = []
        for (const row of rows) {
          if (row.index !== rows[0].index + contiguous.length) break
          contiguous.push(row.page)
        }
        resolve(contiguous)
      }
      transaction.onerror = () => resolve([])
      transaction.onabort = () => resolve([])
    } catch (_) {
      resolve([])
    }
  })
}

export function hydrateList(
  entry: ListEntry,
  position?: ListPosition
): Promise<void> {
  if (entry.hydrated) {
    const index = position && entry.ids.get(position.gid)
    return index === undefined
      ? Promise.resolve()
      : loadListWindow(entry, index, index + 1)
  }
  if (!entry.hydrating) {
    entry.hydrating = (async () => {
      // An unavailable browser store must not prevent ordinary browsing.
      let pages = await Promise.race([
        readPages(entry.key, position),
        new Promise<GalleriesPage[]>((resolve) =>
          setTimeout(() => resolve([]), 3500)
        ),
      ])
      if (entry.generation !== generation) return
      if (!position && pages[0]?._listCursor) pages = []
      pages.forEach((page) => appendRecords(entry, page))
      const ranges = entry.ranges.slice()
      if (pages.length)
        entry.writeQueue = entry.writeQueue
          .then(async () => {
            for (let index = 0; index < pages.length; index++)
              await persistPage(entry, index, pages[index], ranges[index])
          })
          .catch(() => {})
      entry.hydrated = true
      notifyList(entry)
    })()
  }
  return entry.hydrating
}

async function writePage(key: string, index: number, page: GalleriesPage) {
  const db = await openDatabase()
  if (!db) return false
  return new Promise<boolean>((resolve) => {
    try {
      const transaction = db.transaction(['lists', 'pages'], 'readwrite')
      const lists = transaction.objectStore('lists')
      const pages = transaction.objectStore('pages')
      pages.put({
        id: `${key}:${index}`,
        listKey: key,
        index,
        page,
        resumeKey: [key, page._listCursor || ''],
      })
      lists.put({ key, updatedAt: Date.now() })
      if (index === 0) {
        // A new first page replaces any expired snapshot rather than mixing old cursors.
        const old = pages.index('listKey').openKeyCursor(IDBKeyRange.only(key))
        old.onsuccess = () => {
          if (old.result) {
            if (old.result.primaryKey !== `${key}:0`)
              pages.delete(old.result.primaryKey)
            old.result.continue()
          }
        }
        const request = lists.getAll()
        request.onsuccess = () => {
          const others = request.result
            .filter((item) => item.key !== key)
            .sort((a, b) => b.updatedAt - a.updatedAt)
          others.forEach((item, offset) => {
            if (
              offset < MAX_SAVED_LISTS - 1 &&
              Date.now() - item.updatedAt <= MAX_AGE
            )
              return
            lists.delete(item.key)
            const cursor = pages
              .index('listKey')
              .openKeyCursor(IDBKeyRange.only(item.key))
            cursor.onsuccess = () => {
              if (cursor.result) {
                pages.delete(cursor.result.primaryKey)
                cursor.result.continue()
              }
            }
          })
        }
      }
      transaction.oncomplete = () => resolve(true)
      transaction.onerror = () => resolve(false)
      transaction.onabort = () => resolve(false)
    } catch (_) {
      resolve(false)
    }
  })
}

export function addListPage(entry: ListEntry, page: GalleriesPage) {
  if (entry.generation !== generation) return
  const index = entry.pages.length
  appendRecords(entry, page)
  const range = entry.ranges[index]
  // Persist only the newly fetched page, never serialize the full list on scroll.
  entry.writeQueue = entry.writeQueue
    .then(() =>
      entry.generation === generation
        ? persistPage(entry, index, page, range)
        : undefined
    )
    .catch(() => {})
}

let transientPositionKey: string | undefined

export function syncsListPosition(key: string): boolean {
  try {
    return ['watched', 'popular', 'favorites', 'downloads'].includes(
      JSON.parse(key).mode
    )
  } catch (_) {
    return false
  }
}

// Only one active search/tag query keeps an in-memory anchor. No browser storage.
export function activateListPosition(key: string) {
  if (typeof window === 'undefined') return
  try {
    if (JSON.parse(key).mode !== 'index') return
    if (transientPositionKey && transientPositionKey !== key)
      clearListPosition(transientPositionKey)
    transientPositionKey = key
    sessionStorage.removeItem(`gallery-position:${key}`)
  } catch (_) {}
}

export function remembersListPosition(key: string): boolean {
  try {
    return ['index', 'watched', 'popular', 'favorites', 'downloads'].includes(
      JSON.parse(key).mode
    )
  } catch (_) {
    return false
  }
}

export function readListPosition(key: string): ListPosition | undefined {
  if (!remembersListPosition(key)) {
    clearListPosition(key)
    return undefined
  }
  activateListPosition(key)
  prunePositions()
  const cached = positions.get(key)
  if (cached) {
    positions.delete(key)
    positions.set(key, cached)
    return cached
  }
  if (!syncsListPosition(key)) return undefined
  try {
    const value = sessionStorage.getItem(`gallery-position:${key}`)
    const position: ListPosition | undefined = value
      ? JSON.parse(value)
      : undefined
    if (
      position &&
      Number.isSafeInteger(position.index) &&
      position.index >= 0 &&
      typeof position.gid === 'string' &&
      Number.isFinite(position.offset) &&
      Date.now() - position.updatedAt <= MAX_AGE
    ) {
      positions.set(key, position)
      prunePositions()
      return position
    }
  } catch (_) {}
}

export function clearListPosition(key: string) {
  positions.delete(key)
  try {
    sessionStorage.removeItem(`gallery-position:${key}`)
  } catch (_) {}
}

export function saveListPosition(key: string, position: ListPosition) {
  if (!remembersListPosition(key)) return
  if (!syncsListPosition(key) && transientPositionKey !== key) return
  positions.delete(key)
  positions.set(key, position)
  prunePositions()
  if (!syncsListPosition(key)) return
  try {
    sessionStorage.setItem(`gallery-position:${key}`, JSON.stringify(position))
  } catch (_) {}
}

export function clearGalleryLists() {
  generation++
  memory.clear()
  positions.clear()
  transientPositionKey = undefined
  try {
    for (let index = sessionStorage.length - 1; index >= 0; index--) {
      const key = sessionStorage.key(index)
      if (key?.startsWith('gallery-position:')) sessionStorage.removeItem(key)
    }
  } catch (_) {}
  return openDatabase().then((db) => {
    if (!db) return
    try {
      const transaction = db.transaction(['lists', 'pages'], 'readwrite')
      transaction.objectStore('lists').clear()
      transaction.objectStore('pages').clear()
      return new Promise<void>((resolve) => {
        transaction.oncomplete = () => resolve()
        transaction.onabort = () => resolve()
        transaction.onerror = () => resolve()
      })
    } catch (_) {}
  })
}

export function releaseList(entry: ListEntry) {
  if (entry.listeners.size || entry.loading || entry.records.length <= 1000)
    return
  resetListEntry(entry)
  entry.hydrated = false
  entry.hydrating = undefined
}

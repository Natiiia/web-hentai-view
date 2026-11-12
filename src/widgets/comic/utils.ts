import { DetailPageListItemProps } from '@/interface/gallery'
import { axios } from '@/apis'
import { mutate } from 'swr'
export const pageSize = 20

export interface ComicListDataSourceProps {
  total: number
  pages: Record<number, (DetailPageListItemProps | undefined)[]>
  current: number
}

interface ComicPageData {
  total: number
  list: (DetailPageListItemProps | undefined)[]
}

export function getComicPage(
  data: ComicListDataSourceProps | undefined,
  index: number
) {
  if (!data || index < 0 || index >= data.total) return undefined
  return data.pages[Math.floor(index / pageSize)]?.[index % pageSize]
}

const pageDataCache = new Map<string, ComicPageData>()

const MAX_CACHED_PAGES = 80
function cachedPage(url: string) {
  const value = pageDataCache.get(url)
  if (value) {
    pageDataCache.delete(url)
    pageDataCache.set(url, value)
  }
  return value
}
async function fetchPage(url: string): Promise<ComicPageData> {
  const response = await axios.get<
    ComicPageData & { error: boolean; message: string }
  >(url, { timeout: 20000 })
  if (response.data.error) throw new Error(response.data.message)
  if (!Array.isArray(response.data.list)) throw new Error('无效的分页数据')
  pageDataCache.set(url, response.data)
  while (pageDataCache.size > MAX_CACHED_PAGES)
    pageDataCache.delete(pageDataCache.keys().next().value)
  return response.data
}

const pageRequests = new Map<string, Promise<ComicPageData>>()
export function getPageWithRetry(url: string): Promise<ComicPageData> {
  const saved = cachedPage(url)
  if (saved) return Promise.resolve(saved)
  const pending = pageRequests.get(url)
  if (pending) return pending
  const request = fetchPage(url).finally(() => pageRequests.delete(url))
  pageRequests.set(url, request)
  return request
}

export function mergeData(
  previous: ComicListDataSourceProps['pages'],
  incoming: (DetailPageListItemProps | undefined)[],
  batch: number,
  total: number,
  previousTotal: number
) {
  const pages = { ...previous }
  if (total < previousTotal) {
    for (const key of Object.keys(pages)) {
      const chunk = Number(key)
      if (chunk * pageSize >= total) delete pages[chunk]
      else if ((chunk + 1) * pageSize > total)
        pages[chunk] = pages[chunk].slice(0, total % pageSize)
    }
  }
  const copied = new Set<number>()
  // Copy only affected 20-page chunks; already discovered page data keeps priority.
  for (let offset = 0; offset < incoming.length; offset++) {
    const index = batch * pageSize + offset
    if (index >= total) break
    const chunk = Math.floor(index / pageSize)
    const slot = index % pageSize
    if (pages[chunk]?.[slot] || !incoming[offset]) continue
    if (!copied.has(chunk)) {
      pages[chunk] = pages[chunk]?.slice() || []
      copied.add(chunk)
    }
    pages[chunk][slot] = incoming[offset]
  }
  return pages
}

export function computedAspectratioHeight(aspectratio: number) {
  return Math.min(window.innerWidth, 1280) / aspectratio
}

const aspectUpdates = new Map<string, Map<number, number>>()
let aspectFrame = 0
export function scheduleAspectRatio(key: string, index: number, ratio: number) {
  const changes = aspectUpdates.get(key) || new Map<number, number>()
  changes.set(index, ratio)
  aspectUpdates.set(key, changes)
  if (aspectFrame) return
  aspectFrame = requestAnimationFrame(() => {
    aspectFrame = 0
    const batch = [...aspectUpdates]
    aspectUpdates.clear()
    for (const [bookKey, updates] of batch)
      mutate(
        bookKey,
        (current: ComicListDataSourceProps) => {
          if (!current) return current
          let pages: ComicListDataSourceProps['pages'] | undefined
          const copied = new Set<number>()
          updates.forEach((aspectratio, index) => {
            const item = getComicPage(current, index)
            if (!item || item.aspectratio === aspectratio) return
            if (!pages) pages = { ...current.pages }
            const chunk = Math.floor(index / pageSize)
            if (!copied.has(chunk)) {
              pages[chunk] = pages[chunk].slice()
              copied.add(chunk)
            }
            pages[chunk][index % pageSize] = { ...item, aspectratio }
          })
          return pages ? { ...current, pages } : current
        },
        false
      )
  })
}

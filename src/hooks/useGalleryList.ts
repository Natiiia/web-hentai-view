import { requestListPage } from '@/utils/listPageRequests'
import { GalleriesPage } from '@/interface/gallery'
import { useCallback, useEffect, useMemo, useReducer } from 'react'
import { GalleryFilters, useGalleryFilters } from '@/context/GalleryFilters'
import {
  restoreSharedPosition,
  resetSharedPosition,
} from '@/utils/galleryPositionSync'
import {
  activateListPosition,
  saveListPosition,
  readListPosition,
} from '@/utils/galleryListCache'
import { getGalleryPageKey } from './galleryPagination'
import {
  addListPage,
  loadListWindow,
  resetListEntry,
  getListEntry,
  hydrateList,
  notifyList,
  releaseList,
} from '@/utils/galleryListCache'

export interface UseGalleryListOptions {
  f_search?: string
  mode: 'index' | 'popular' | 'favorites' | 'watched'
  favcat?: string
  filterRevision?: number
}

export default function useGalleryList(options: UseGalleryListOptions) {
  const {
    settings,
    ready: filtersReady,
    error: filterError,
    refresh,
    accept,
  } = useGalleryFilters()
  const [positionState, setPositionState] = useReducer(
    (_: string, value: string) => value,
    ''
  )
  const [initializedKey, setInitializedKey] = useReducer(
    (_: string, value: string) => value,
    ''
  )
  const [restoreAttempt, retryRestore] = useReducer(
    (value: number) => value + 1,
    0
  )
  const filterRevision = settings.revision
  const { mode, f_search = '', favcat = 'all' } = options
  const listKey = JSON.stringify({
    version: 3,
    accountId: settings.accountId,
    filters: {
      minRating: settings.minRating,
      maxRating: settings.maxRating,
      categories: settings.categories,
    },
    mode,
    ...(mode === 'favorites' ? { sort: 'favorited-desc-v1' } : {}),
    f_search,
    favcat,
    profileId: settings.profileId,
  })
  const entry = useMemo(() => getListEntry(listKey), [listKey])
  const [, render] = useReducer((value: number) => value + 1, 0)

  const loadMore = useCallback(async () => {
    if (!filtersReady || !entry.hydrated || entry.loading) return
    const offset = entry.pages.length
    const url = getGalleryPageKey(
      { mode, f_search, favcat, filterRevision },
      offset,
      offset ? entry.pages[offset - 1] : null
    )
    if (!url) return
    const requestVersion = entry.requestVersion
    entry.loading = true
    entry.error = undefined
    notifyList(entry)
    try {
      const response = await requestListPage(url, listKey)
      if (entry.requestVersion !== requestVersion) return
      if (response.data.error) throw new Error(response.data.message)
      if (!Array.isArray(response.data.list))
        throw new Error('Invalid gallery response')
      response.data._listCursor = new URL(url, 'http://local').searchParams.get(
        'next'
      )
      ;(response.data as GalleriesPage & { _reloadUrl?: string })._reloadUrl =
        url
      addListPage(entry, response.data)
    } catch (error) {
      if (entry.requestVersion !== requestVersion) return
      const response = (
        error as {
          response?: { data?: { code?: string; settings?: GalleryFilters } }
        }
      ).response?.data
      if (response?.code === 'FILTER_CHANGED' && response.settings)
        accept(response.settings)
      else entry.error = error instanceof Error ? error.message : String(error)
    } finally {
      if (entry.requestVersion === requestVersion) {
        entry.loading = false
        notifyList(entry)
        void entry.writeQueue.finally(() => releaseList(entry))
      }
    }
  }, [
    entry,
    mode,
    f_search,
    favcat,
    filterRevision,
    filtersReady,
    accept,
    listKey,
  ])

  useEffect(() => {
    let active = true
    const listener = () => {
      if (active) render()
    }
    entry.listeners.add(listener)
    if (filtersReady)
      void (async () => {
        activateListPosition(listKey)
        const hint = readListPosition(listKey)
        const hydration = hydrateList(entry, hint)
        const base = getGalleryPageKey(
          { mode, f_search, favcat, filterRevision },
          0,
          null
        )!
        const warmParams = new URL(base, 'http://local')
        if (hint?.cursor) warmParams.searchParams.set('next', hint.cursor)
        const warmUrl = warmParams.pathname + warmParams.search
        // One speculative page only; the remote anchor still controls what is shown.
        const warm = !entry.pages.length
          ? requestListPage(warmUrl, listKey).catch(() => null)
          : null
        const position = await restoreSharedPosition(listKey)
        if (!active) return
        await hydration
        if (!position && entry.pages[0]?._listCursor) resetListEntry(entry)
        else await hydrateList(entry, position)
        let missing = false
        entry.error = undefined
        if (!active) return
        if (
          position &&
          !entry.records.some((item) => String(item?.gid) === position.gid)
        ) {
          try {
            const base = getGalleryPageKey(
              { mode, f_search, favcat, filterRevision },
              0,
              null
            )!
            const params = new URL(base, 'http://local')
            if (position.cursor)
              params.searchParams.set('next', position.cursor)
            const url = params.pathname + params.search
            const prepared = warmUrl === url && warm ? await warm : null
            const response = prepared || (await requestListPage(url, listKey))
            if (response.data.error || !Array.isArray(response.data.list))
              throw new Error('Could not restore list')
            if (!active) return
            resetListEntry(entry)
            response.data._listCursor = position.cursor || null
            ;(
              response.data as GalleriesPage & { _reloadUrl?: string }
            )._reloadUrl = params.pathname + params.search
            addListPage(entry, response.data)
            const found = entry.records.findIndex(
              (item) => String(item?.gid) === position.gid
            )
            saveListPosition(listKey, {
              ...position,
              index: found >= 0 ? found : 0,
            })
            missing = found < 0
          } catch (_) {
            if (active) {
              entry.error = '定位加载失败，请点击重试或返回顶部'
              setPositionState('failed')
              setInitializedKey(listKey)
              notifyList(entry)
            }
            return
          }
        }
        if (active) {
          setPositionState(missing ? 'missing' : listKey)
          setInitializedKey(listKey)
          if (!entry.pages.length && !entry.error) {
            const prepared = warmUrl === base && warm ? await warm : null
            if (!active) return
            if (
              prepared &&
              !prepared.data.error &&
              Array.isArray(prepared.data.list)
            ) {
              prepared.data._listCursor = null
              ;(
                prepared.data as GalleriesPage & { _reloadUrl?: string }
              )._reloadUrl = base
              addListPage(entry, prepared.data)
            } else await loadMore()
          }
          notifyList(entry)
        }
      })()

    return () => {
      active = false
      entry.listeners.delete(listener)
      void entry.writeQueue.finally(() => releaseList(entry))
    }
  }, [
    entry,
    loadMore,
    filtersReady,
    listKey,
    mode,
    f_search,
    favcat,
    filterRevision,
    restoreAttempt,
  ])

  const restartFromTop = useCallback(async () => {
    await resetSharedPosition(listKey)
    entry.requestVersion = (entry.requestVersion || 0) + 1
    resetListEntry(entry)
    entry.error = undefined
    entry.loading = false
    setPositionState(listKey)
    setInitializedKey(listKey)
    notifyList(entry)
    await loadMore()
    if (entry.error) throw new Error(entry.error)
  }, [entry, listKey, loadMore, mode])
  const ready = filtersReady
    ? initializedKey === listKey &&
      entry.hydrated &&
      (positionState === listKey ||
        positionState === 'missing' ||
        positionState === 'failed') &&
      (!!entry.pages.length || !!entry.error)
    : !!filterError
  const ensureWindow = useCallback(
    (start: number, end: number) => loadListWindow(entry, start, end),
    [entry]
  )
  const retryWindow = useCallback(
    () => loadListWindow(entry, entry.window.start, entry.window.end),
    [entry]
  )
  const lastPage = entry.pages[entry.pages.length - 1]
  return {
    listKey,
    resumed: !!entry.pages[0]?._listCursor,
    restoreAllowed: positionState !== 'failed',
    positionMessage:
      positionState === 'missing'
        ? '原位置的内容已变化，已定位到附近列表'
        : undefined,
    restartFromTop,
    cursorFor: (gid: string) => entry.cursors.get(gid) || null,
    dataSource: entry.records,
    ensureWindow,
    ready,
    isEmpty:
      ready &&
      filtersReady &&
      !entry.loading &&
      !entry.error &&
      entry.records.length === 0 &&
      !lastPage?.next,
    isLoadingInitialData: !ready,
    isLoadingMore: filtersReady
      ? !entry.hydrated || entry.loading
      : !filterError,
    needsContinue: !!lastPage?.needsContinue,
    isReachingEnd: !!lastPage && (mode === 'popular' || !lastPage.next),
    error:
      filterError && !filtersReady
        ? filterError.message
        : entry.error || entry.windowError,
    retry:
      positionState === 'failed'
        ? retryRestore
        : entry.windowError
        ? retryWindow
        : filtersReady
        ? loadMore
        : refresh,
    loadMore,
  }
}

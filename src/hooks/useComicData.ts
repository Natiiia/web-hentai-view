import { useRouter } from 'next/router'
import { EVENT_LOAD_MORE_PAGE } from '@/constant'
import {
  ComicListDataSourceProps,
  getPageWithRetry,
  getComicPage,
  mergeData,
  pageSize,
} from '@/widgets/comic/utils'
import { useCallback, useEffect, useRef, useState } from 'react'
import { cache, mutate } from 'swr'
import useEventManager from './useEventListenerEnhance'
import useSharedState from './useSharedState'
import { useBookResource } from '@/utils/bookResourceCache'

interface UseCommicDataOptions {
  onlyInitData: boolean
}
export default function useComicData(
  comicUrl: string,
  opts?: UseCommicDataOptions
) {
  const onlyInitData = opts?.onlyInitData || false
  const local = useRouter().query.local === '1'
  const comicPagesKey = `${comicUrl}${local ? '/local' : ''}/read`
  useBookResource(comicUrl, comicPagesKey)
  const loadMorePage$ = useEventManager(EVENT_LOAD_MORE_PAGE)
  const res = useSharedState<ComicListDataSourceProps>(comicPagesKey, {
    current: 0,
    pages: {},
    total: 0,
  })
  const dataRef = useRef(res.data)
  dataRef.current = res.data
  const batches = useRef(new Set<number>())
  const failures = useRef(new Set<number>())
  const [loadError, setLoadError] = useState('')
  const scope = useRef(comicPagesKey)
  scope.current = comicPagesKey
  if (!cache.has(comicPagesKey)) cache.set(comicPagesKey, res.data)
  useEffect(() => {
    scope.current = comicPagesKey
    batches.current.clear()
    failures.current.clear()
    setLoadError('')
  }, [comicPagesKey])
  const loadBatch = useCallback(
    async (pageIndex: number) => {
      const current = dataRef.current
      if (
        pageIndex < 0 ||
        (current?.total && pageIndex * pageSize >= current.total)
      )
        return
      if (batches.current.has(pageIndex) || failures.current.has(pageIndex))
        return
      if (getComicPage(current, pageIndex * pageSize)) return
      batches.current.add(pageIndex)
      try {
        const page = await getPageWithRetry(
          `/ehentaiview/api/gallery${comicUrl}/${pageIndex}${
            local ? '?local=1' : ''
          }`
        )
        if (scope.current !== comicPagesKey) return
        const list = page.list.map((item) =>
          item ? { ...item, aspectratio: item.aspectratio || 210 / 297 } : item
        )
        await mutate(
          comicPagesKey,
          (previous: ComicListDataSourceProps) => ({
            ...previous,
            total: page.total,
            pages: mergeData(
              previous?.pages || {},
              list,
              pageIndex,
              page.total,
              previous?.total || 0
            ),
          }),
          false
        )
        failures.current.delete(pageIndex)
        if (!failures.current.size) setLoadError('')
      } catch (_) {
        if (scope.current !== comicPagesKey) return
        failures.current.add(pageIndex)
        setLoadError('阅读分页加载失败，请点击重试')
      } finally {
        if (scope.current === comicPagesKey) batches.current.delete(pageIndex)
      }
    },
    [comicUrl, comicPagesKey, local]
  )
  useEffect(() => {
    if (onlyInitData && !res.data?.total) void loadBatch(0)
  }, [onlyInitData, res.data?.total, loadBatch])
  useEffect(() => {
    if (onlyInitData) return
    return loadMorePage$.subscribe((pageIndex: number) => {
      void loadBatch(pageIndex)
    })
  }, [onlyInitData, loadMorePage$, loadBatch])
  useEffect(
    () => () => {
      scope.current = ''
    },
    [comicPagesKey]
  )
  const retry = useCallback(() => {
    const pages = [...failures.current]
    failures.current.clear()
    setLoadError('')
    pages.forEach((page) => {
      void loadBatch(page)
    })
  }, [loadBatch])
  return { ...res, loadError, retry }
}

import { usePageActive } from '@/context/PageActivity'
import { useCallback, useEffect, useRef, useState } from 'react'
import { axios } from '@/apis'
import { useGalleryFilters } from '@/context/GalleryFilters'
import type { ImageDownloadJob } from '@/interface/download'
import { ListPosition, saveListPosition } from '@/utils/galleryListCache'
import {
  flushSharedPosition,
  resetSharedPosition,
  restoreSharedPosition,
  scheduleSharedPosition,
} from '@/utils/galleryPositionSync'

export default function useDownloadPosition(jobs?: ImageDownloadJob[]) {
  const pageActive = usePageActive()
  const { settings, ready } = useGalleryFilters()
  const key = JSON.stringify({
    version: 3,
    accountId: settings.accountId,
    profileId: settings.profileId,
    mode: 'downloads',
  })
  const root = useRef<HTMLDivElement>(null)
  const target = useRef<ListPosition | null>(null)
  const [initialized, setInitialized] = useState('')
  const [offset, setOffset] = useState(0)
  const [positionError, setPositionError] = useState('')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (!ready) return
    let active = true
    target.current = null
    setInitialized('')
    setPositionError('')
    void (async () => {
      try {
        const saved = await restoreSharedPosition(key)
        let page = 0
        if (saved?.cursor) {
          const { data } = await axios.get(
            '/ehentaiview/api/downloads/locate',
            { params: { id: saved.cursor }, timeout: 10000 }
          )
          if (data.error) throw new Error('下载定位读取失败')
          if (!active) return
          if (data.found) {
            page = data.offset
            target.current = saved
          }
        }
        if (active) {
          setOffset(page)
          setInitialized(key)
        }
      } catch (_) {
        if (active) setPositionError('下载定位读取失败，请重试')
      }
    })()
    return () => {
      active = false
      flushSharedPosition(key)
    }
  }, [ready, key, attempt])
  useEffect(() => {
    if (!pageActive || initialized !== key || !jobs) return
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        const saved = target.current
        if (!saved || !root.current) return
        const row = root.current.querySelector<HTMLElement>(
          `[data-download-id="${saved.cursor}"]`
        )
        if (!row) return
        target.current = null
        const scroller = root.current.closest<HTMLElement>(
          '[data-gallery-scroll]'
        )
        const delta =
          row.getBoundingClientRect().top -
          (scroller?.getBoundingClientRect().top || 0) -
          saved.offset
        if (scroller) scroller.scrollTop += delta
        else window.scrollBy({ top: delta, behavior: 'auto' })
      })
    })
    return () => cancelAnimationFrame(frame)
  }, [pageActive, initialized, key, jobs])
  useEffect(() => {
    const flush = () => flushSharedPosition(key)
    const visibility = () => {
      if (document.visibilityState === 'hidden') flush()
    }
    window.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      window.removeEventListener('pagehide', flush)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [key])
  const remember = useCallback(
    (job: ImageDownloadJob) => {
      if (initialized !== key || !root.current) return
      const row = root.current.querySelector<HTMLElement>(
        `[data-download-id="${job.id}"]`
      )
      if (!row) return
      const scroller = root.current.closest<HTMLElement>(
        '[data-gallery-scroll]'
      )
      const position = {
        gid: String(job.gid),
        cursor: job.id,
        index:
          offset +
          Math.max(0, jobs?.findIndex((item) => item.id === job.id) ?? 0),
        offset: Math.max(
          -880,
          Math.min(
            880,
            row.getBoundingClientRect().top -
              (scroller?.getBoundingClientRect().top || 0)
          )
        ),
        updatedAt: Date.now(),
      }
      saveListPosition(key, position)
      scheduleSharedPosition(key, position)
      flushSharedPosition(key)
    },
    [initialized, key, offset, jobs]
  )
  const goTop = useCallback(async () => {
    try {
      await resetSharedPosition(key)
      target.current = null
      setOffset(0)
      const scroller = root.current?.closest<HTMLElement>(
        '[data-gallery-scroll]'
      )
      if (scroller) scroller.scrollTo({ top: 0 })
      else window.scrollTo({ top: 0 })
      setPositionError('')
    } catch (_) {
      setPositionError('清除下载定位失败，请重试')
    }
  }, [key])
  return {
    root,
    offset,
    setOffset,
    remember,
    goTop,
    positionReady: initialized === key,
    positionError,
    retryPosition: () => setAttempt((value) => value + 1),
  }
}

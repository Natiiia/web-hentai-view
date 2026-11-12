import { usePageActive } from '@/context/PageActivity'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  flushSharedPosition,
  scheduleSharedPosition,
} from '@/utils/galleryPositionSync'
import { useRouter } from 'next/router'
import type { IndexListItemPorps } from '@/interface/gallery'
import {
  GALLERY_ROW_HEIGHT,
  clearListPosition,
  readListPosition,
  remembersListPosition,
  saveListPosition,
} from '@/utils/galleryListCache'

const OVERSCAN = 7

export default function useGalleryViewport(
  key: string,
  records: (IndexListItemPorps | undefined)[],
  ready: boolean,
  cursorFor: (gid: string) => string | null,
  restartFromTop: () => Promise<void>
) {
  const active = usePageActive()
  const activeRef = useRef(active)
  activeRef.current = active
  const router = useRouter()
  const rememberPosition = remembersListPosition(key)
  const rootRef = useRef<HTMLDivElement>(null)
  const recordsKeyRef = useRef(key)
  recordsKeyRef.current = key
  const recordsRef = useRef(records)
  recordsRef.current = records
  const [range, setRange] = useState({ start: 0, end: 16 })
  const [restored, setRestored] = useState(false)
  const restoredRef = useRef(false)
  const leaving = useRef(false)
  const cursorRef = useRef(cursorFor)
  cursorRef.current = cursorFor
  const restartRef = useRef(restartFromTop)
  restartRef.current = restartFromTop
  const [syncMessage, setSyncMessage] = useState('')

  useEffect(() => {
    restoredRef.current = false
    leaving.current = false
    setRestored(false)
    setRange({ start: 0, end: 16 })
  }, [key])

  const metrics = useCallback(() => {
    const root = rootRef.current
    const scroller = root?.closest<HTMLElement>('[data-gallery-scroll]') || null
    const scroll = scroller ? scroller.scrollTop : window.scrollY
    const inset = scroller
      ? 0
      : Math.max(
          0,
          document.querySelector('header')?.getBoundingClientRect().bottom || 0
        )
    const top = root
      ? root.getBoundingClientRect().top -
        (scroller?.getBoundingClientRect().top || 0) +
        scroll
      : 0
    return {
      scroller,
      scroll,
      inset,
      top,
      height: scroller?.clientHeight || window.innerHeight,
    }
  }, [])
  const scrollTo = useCallback(
    (top: number) => {
      const { scroller } = metrics()
      const style = scroller ? scroller.style : document.documentElement.style
      const behavior = style.scrollBehavior
      style.scrollBehavior = 'auto'
      if (scroller) scroller.scrollTo({ top })
      else window.scrollTo(0, top)
      style.scrollBehavior = behavior
    },
    [metrics]
  )

  const updateRange = useCallback(() => {
    const root = rootRef.current
    if (!root || !activeRef.current) return
    const { top, scroll, height } = metrics()
    const start = Math.max(
      0,
      Math.floor((scroll - top) / GALLERY_ROW_HEIGHT) - OVERSCAN
    )
    const end = Math.min(
      recordsRef.current.length,
      Math.ceil((scroll + height - top) / GALLERY_ROW_HEIGHT) + OVERSCAN
    )
    setRange((old) =>
      old.start === start && old.end === end
        ? old
        : { start, end: Math.max(start, end) }
    )
  }, [metrics])

  const savePosition = useCallback(
    (gid: string) => {
      const root = rootRef.current
      const rows = recordsRef.current
      if (
        !rememberPosition ||
        recordsKeyRef.current !== key ||
        !root ||
        !rows.length ||
        !restoredRef.current ||
        leaving.current
      )
        return
      const { top, scroll, inset } = metrics()
      const index = rows.findIndex((row) => String(row?.gid) === gid)
      if (index < 0) return
      const position = {
        gid: String(rows[index]!.gid),
        cursor: cursorRef.current(String(rows[index]!.gid)),
        index,
        offset: Math.max(
          -880,
          Math.min(880, top + index * GALLERY_ROW_HEIGHT - scroll - inset)
        ),
        updatedAt: Date.now(),
      }
      saveListPosition(key, position)
      scheduleSharedPosition(key, position)
    },
    [key, metrics, rememberPosition]
  )

  useEffect(() => {
    if (!active || !ready || restoredRef.current) return
    let secondFrame = 0
    const firstFrame = requestAnimationFrame(() => {
      secondFrame = requestAnimationFrame(() => {
        const root = rootRef.current
        const rows = recordsRef.current
        const position = rememberPosition ? readListPosition(key) : undefined
        if (position && root && rows.length) {
          const found = rows.findIndex(
            (item) => String(item?.gid) === position.gid
          )
          const index =
            found >= 0 ? found : Math.min(position.index, rows.length - 1)
          const { top, inset, height } = metrics()
          const offset = Math.max(
            -GALLERY_ROW_HEIGHT + 1,
            Math.min(position.offset, Math.max(0, height - GALLERY_ROW_HEIGHT))
          )
          // Fixed row and thumbnail dimensions keep image loading from shifting the anchor.
          const target = Math.max(
            0,
            top + index * GALLERY_ROW_HEIGHT - inset - offset
          )
          scrollTo(target)
        } else if (root) {
          const { top, inset } = metrics()
          scrollTo(Math.max(0, top - inset))
        }
        restoredRef.current = true
        leaving.current = false
        updateRange()
        setRestored(true)
      })
    })
    return () => {
      cancelAnimationFrame(firstFrame)
      cancelAnimationFrame(secondFrame)
    }
  }, [active, ready, key, metrics, scrollTo, updateRange, rememberPosition])

  useEffect(() => {
    if (!active) return
    leaving.current = false
    let frame = 0
    const previousRestoration = window.history.scrollRestoration
    window.history.scrollRestoration = 'manual'
    const onScroll = () => {
      if (!frame)
        frame = requestAnimationFrame(() => {
          frame = 0
          updateRange()
        })
    }
    const onLeave = () => {
      if (rememberPosition) flushSharedPosition(key)
      leaving.current = true
    }
    const onCancel = () => {
      leaving.current = false
    }
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        flushSharedPosition(key)
      }
    }
    const scrollTarget =
      rootRef.current?.closest<HTMLElement>('[data-gallery-scroll]') || window
    scrollTarget.addEventListener('scroll', onScroll, { passive: true })
    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(onScroll)
        : null
    if (scrollTarget instanceof HTMLElement) observer?.observe(scrollTarget)
    window.addEventListener('resize', onScroll, { passive: true })
    const onHide = () => {
      flushSharedPosition(key)
    }
    const onConflict = () =>
      setSyncMessage('其他设备已更新定位，本页暂停同步；重新打开列表可继续同步')
    if (rememberPosition) {
      window.addEventListener('gallery-position-conflict', onConflict)
      window.addEventListener('pagehide', onHide)
      document.addEventListener('visibilitychange', onVisibility)
    }
    router.events.on('routeChangeStart', onLeave)
    router.events.on('routeChangeError', onCancel)
    return () => {
      cancelAnimationFrame(frame)
      scrollTarget.removeEventListener('scroll', onScroll)
      observer?.disconnect()
      window.removeEventListener('resize', onScroll)
      window.removeEventListener('gallery-position-conflict', onConflict)
      window.removeEventListener('pagehide', onHide)
      document.removeEventListener('visibilitychange', onVisibility)
      router.events.off('routeChangeStart', onLeave)
      router.events.off('routeChangeError', onCancel)
      window.history.scrollRestoration = previousRestoration
    }
  }, [active, key, router.events, updateRange, rememberPosition])

  useEffect(() => {
    if (restoredRef.current) updateRange()
  }, [records.length, updateRange])

  const returnToTop = useCallback(() => {
    leaving.current = true
    restoredRef.current = false
    clearListPosition(key)
    scrollTo(0)
    void restartRef
      .current()
      .then(() => {
        setSyncMessage('')
        restoredRef.current = true
        leaving.current = false
        updateRange()
        setRestored(true)
      })
      .catch(() => {
        setSyncMessage(
          rememberPosition
            ? '服务器定位清除或首页加载失败，请点击返回顶部重试'
            : '首页加载失败，请点击返回顶部重试'
        )
        restoredRef.current = true
        leaving.current = false
        updateRange()
      })
  }, [key, scrollTo, updateRange, rememberPosition])

  const saveBeforeOpen = useCallback(
    (gid: string) => {
      if (!rememberPosition) return
      savePosition(gid)
      flushSharedPosition(key)
    },
    [key, savePosition, rememberPosition]
  )

  return {
    returnToTop,
    syncMessage,
    rootRef,
    restored,
    start: Math.min(range.start, records.length),
    end: Math.min(range.end, records.length),
    saveBeforeOpen,
  }
}

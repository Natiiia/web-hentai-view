import { usePageActive } from '@/context/PageActivity'
import { useEffect, useRef, useState } from 'react'
export const THUMBNAIL_ROW_HEIGHT = 212
export default function useThumbnailViewport(count: number) {
  const active = usePageActive()
  const rootRef = useRef<HTMLDivElement>(null)
  const [viewport, setViewport] = useState({ columns: 3, start: 0, end: 5 })
  useEffect(() => {
    const root = rootRef.current
    if (!root || !active) return
    const target =
      root.closest<HTMLElement>(
        '[data-detail-scroll], [data-gallery-scroll]'
      ) || window
    let frame = 0
    const measure = () => {
      const columns = Math.max(
        3,
        Math.min(6, Math.floor(root.clientWidth / 130))
      )
      const top =
        root.getBoundingClientRect().top -
        (target instanceof HTMLElement ? target.getBoundingClientRect().top : 0)
      const height =
        target instanceof HTMLElement ? target.clientHeight : window.innerHeight
      const rows = Math.ceil(count / columns)
      const start = Math.min(
        rows,
        Math.max(0, Math.floor(-top / THUMBNAIL_ROW_HEIGHT) - 2)
      )
      const end = Math.max(
        start,
        Math.min(rows, Math.ceil((height - top) / THUMBNAIL_ROW_HEIGHT) + 2)
      )
      setViewport((old) =>
        old.columns === columns && old.start === start && old.end === end
          ? old
          : { columns, start, end }
      )
    }
    const schedule = () => {
      if (!frame)
        frame = requestAnimationFrame(() => {
          frame = 0
          measure()
        })
    }
    target.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule, { passive: true })
    const observer =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(schedule)
    observer?.observe(root)
    if (root.parentElement) observer?.observe(root.parentElement)
    measure()
    return () => {
      cancelAnimationFrame(frame)
      observer?.disconnect()
      target.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
    }
  }, [count, active])
  return { rootRef, ...viewport }
}

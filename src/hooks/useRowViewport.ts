import { useEffect, useRef, useState } from 'react'

// Fixed-height rows share the page's existing scroll container and scroll position.
export default function useRowViewport(count: number, rowHeight: number) {
  const rootRef = useRef<HTMLDivElement>(null)
  const [range, setRange] = useState({ start: 0, end: 16 })
  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const scroller = root.closest<HTMLElement>('[data-gallery-scroll]')
    const target = scroller || window
    let frame = 0
    const measure = () => {
      const top =
        root.getBoundingClientRect().top -
        (scroller?.getBoundingClientRect().top || 0)
      const height = scroller?.clientHeight || window.innerHeight
      const start = Math.min(
        count,
        Math.max(0, Math.floor(-top / rowHeight) - 7)
      )
      const end = Math.min(
        count,
        Math.max(start, Math.ceil((height - top) / rowHeight) + 7)
      )
      setRange((old) =>
        old.start === start && old.end === end ? old : { start, end }
      )
    }
    const schedule = () => {
      if (frame) return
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
    if (scroller) observer?.observe(scroller)
    measure()
    return () => {
      cancelAnimationFrame(frame)
      target.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      observer?.disconnect()
    }
  }, [count, rowHeight])
  return {
    rootRef,
    start: Math.min(range.start, count),
    end: Math.min(range.end, count),
  }
}

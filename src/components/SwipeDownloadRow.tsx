import useEInk from '@/hooks/useEInk'
import React, { useEffect, useRef } from 'react'
import { Box, ButtonBase, Typography, useMediaQuery } from '@mui/material'
import { Trash2 } from './StrokeIcons'
const WIDTH = 76
export default function SwipeDownloadRow({ id, open, onOpen, onDelete, disabled, children }: {
  id: string; open: boolean; onOpen: (id: string | null) => void; onDelete: () => void; disabled?: boolean; children: React.ReactNode
}) {
  const surface = useRef<HTMLDivElement>(null)
  const gesture = useRef({ x: 0, y: 0, start: 0, offset: 0, axis: '', moved: false, active: false })
  const ink = useEInk()
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  const reduced = ink || reducedMotion
  const settle = (value: boolean) => {
    if (!surface.current) return
    surface.current.style.transition = reduced ? 'none' : 'transform 180ms ease-out'
    surface.current.style.transform = `translateX(${value ? -WIDTH : 0}px)`
  }
  useEffect(() => { if (!gesture.current.active) settle(open) }, [open, reduced])
  return <Box data-download-id={id} sx={{ position: 'relative', overflow: 'hidden', borderBottom: '1px solid', borderColor: 'divider' }}>
    <ButtonBase disabled={disabled || !open} tabIndex={open ? 0 : -1} aria-hidden={!open} aria-label="删除下载" onClick={onDelete}
      sx={theme => ({ position: 'absolute', inset: '0 0 0 auto', width: WIDTH, display: 'flex', flexDirection: 'column', gap: 1, color: theme.palette.mode === 'dark' ? '#D6D6D6' : '#505050', backgroundColor: theme.eInk ? '#D0D0D0' : theme.palette.mode === 'dark' ? '#363636' : '#D8D8D8' })}>
      <Trash2 sx={{ fontSize: 23 }} /><Typography sx={{ fontSize: 13 }}>删除</Typography>
    </ButtonBase>
    <Box ref={surface} tabIndex={0} role="group" aria-label="下载项目，向左滑动或按左方向键显示删除" onKeyDown={event => {
      if (event.key === 'ArrowLeft') { event.preventDefault(); onOpen(id) }
      if (event.key === 'ArrowRight' || event.key === 'Escape') { event.preventDefault(); onOpen(null) }
    }}
      onPointerDown={event => {
        if (!event.isPrimary || event.button !== 0) return
        const node = surface.current!
        const matrix = getComputedStyle(node).transform
        const x = matrix === 'none' ? 0 : new DOMMatrixReadOnly(matrix).m41
        node.style.transition = 'none'; node.style.transform = `translateX(${x}px)`
        gesture.current = { x: event.clientX, y: event.clientY, start: x, offset: x, axis: '', moved: false, active: true }
      }}
      onPointerMove={event => {
        const g = gesture.current
        if (!g.active) return
        const dx = event.clientX - g.x, dy = event.clientY - g.y
        if (!g.axis && Math.max(Math.abs(dx), Math.abs(dy)) > 8) {
          g.axis = Math.abs(dx) > Math.abs(dy) * 1.2 ? 'x' : 'y'
          if (g.axis === 'x') { surface.current?.setPointerCapture(event.pointerId); if (!open) onOpen(null) }
        }
        if (g.axis !== 'x') return
        g.moved = true
        g.offset = Math.max(-WIDTH, Math.min(0, g.start + dx))
        if (!ink) surface.current!.style.transform = `translateX(${g.offset}px)`
      }}
      onPointerUp={event => {
        const g = gesture.current
        if (!g.active) return
        g.active = false
        const next = g.axis === 'x' ? g.offset <= -48 : open
        settle(next); if (g.axis === 'x') onOpen(next ? id : null)
        if (surface.current?.hasPointerCapture(event.pointerId)) surface.current.releasePointerCapture(event.pointerId)
      }}
      onPointerCancel={() => { gesture.current.active = false; settle(open) }}
      onClickCapture={event => {
        if (gesture.current.moved) { event.preventDefault(); event.stopPropagation(); gesture.current.moved = false; return }
        if (open) { event.preventDefault(); event.stopPropagation(); onOpen(null) }
      }}
      sx={theme => ({ position: 'relative', backgroundColor: theme.eInk ? '#F0F0F0' : theme.palette.mode === 'dark' ? '#171717' : '#ECECEC', touchAction: 'pan-y', '&:focus-visible': { outline: '2px solid', outlineColor: 'text.secondary', outlineOffset: -2 }, '& .download-cover': { border: 0, padding: 0, background: 'transparent', flexShrink: 0, cursor: 'pointer' }, '& .download-content': { touchAction: 'pan-y' } })}>
      {children}
    </Box>
  </Box>
}

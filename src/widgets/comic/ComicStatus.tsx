import React, { useEffect, useState } from 'react'
import { Box } from '@mui/material'
import { glassSurface } from '@/components/mobileGlass'
import { EVENT_TOGGLE_CONTROLS } from '@/constant'
import useEventManager from '@/hooks/useEventListenerEnhance'
export default function ComicStatus({ total, current }: { total: number; current: number }) {
  const [controlsOpen, setControlsOpen] = useState(false)
  const toggle = useEventManager(EVENT_TOGGLE_CONTROLS)
  useEffect(() => toggle.subscribe(() => setControlsOpen(value => !value)), [toggle])
  if (controlsOpen) return null
  return <Box sx={theme => ({
    ...glassSurface(theme), position: 'fixed', zIndex: 2, pointerEvents: 'none',
    right: 'max(12px, env(safe-area-inset-right, 0px))',
    bottom: 'calc(env(safe-area-inset-bottom, 0px) + 12px)',
    height: 30, minWidth: 64, px: '12px', boxSizing: 'border-box',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    borderRadius: '16px', fontSize: 14, fontVariantNumeric: 'tabular-nums',
    bgcolor: theme.eInk ? '#D0D0D0' : theme.palette.mode === 'dark' ? 'rgba(48,48,48,.8)' : 'rgba(216,216,216,.8)',
    color: 'text.primary',
  })}>{current + 1} / {total}</Box>
}

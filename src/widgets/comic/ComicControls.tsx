import { EVENT_JUMP_PAGE, EVENT_TOGGLE_CONTROLS } from '@/constant'
import useEventManager from '@/hooks/useEventListenerEnhance'
import { Box, IconButton, Slider, Typography } from '@mui/material'
import { Back } from '@/components/StrokeIcons'
import { bubbleButton, glassSurface, BUBBLE_RADIUS } from '@/components/mobileGlass'
import { useRouter } from 'next/router'
import React, { useEffect, useState } from 'react'
import { useComicConfigState } from './ComicConfig'

export default function ComicControls({ total, current }: { total: number; current: number }) {
  const router = useRouter()
  const [currentPage, setCurrentPage] = useState(current)
  const [open, setOpen] = useState(false)
  const [config, setConfig] = useComicConfigState()
  const jump = useEventManager(EVENT_JUMP_PAGE)
  const toggle = useEventManager(EVENT_TOGGLE_CONTROLS)
  useEffect(() => { setCurrentPage(current) }, [current])
  useEffect(() => toggle.subscribe(() => setOpen(value => !value)), [toggle])
  const commit = (_event: unknown, value: number | number[]) => {
    const page = Number(value)
    jump.emit(page)
    void router.replace({
      pathname: router.pathname,
      query: { ...router.query, current: page },
    }, undefined, { shallow: true, scroll: false })
  }
  if (!open) return null
  return <>
    <IconButton aria-label="返回" onClick={() => router.back()} sx={theme => ({
      ...bubbleButton(theme), position: 'fixed', zIndex: 2,
      top: 'calc(env(safe-area-inset-top, 0px) + 10px)',
      left: 'max(12px, env(safe-area-inset-left, 0px))',
    })}><Back /></IconButton>
    <IconButton aria-label="自适应图片" aria-pressed={config.imgFit}
      onClick={() => setConfig(previous => ({ ...previous, imgFit: !previous.imgFit }))}
      sx={theme => ({
        ...bubbleButton(theme), position: 'fixed', zIndex: 2,
        top: 'calc(env(safe-area-inset-top, 0px) + 10px)',
        right: 'max(12px, env(safe-area-inset-right, 0px))',
        fontSize: 17, fontWeight: 500,
        color: config.imgFit ? theme.palette.primary.main : theme.palette.text.secondary,
        ...(config.imgFit ? { backgroundColor: theme.palette.action.selected, borderColor: theme.palette.text.secondary } : {}),
      })}>A</IconButton>
    <Box component="footer" sx={theme => ({
      ...glassSurface(theme), position: 'fixed', zIndex: 2,
      bottom: 'calc(env(safe-area-inset-bottom, 0px) + 12px)',
      left: 'max(12px, env(safe-area-inset-left, 0px))',
      right: 'max(12px, env(safe-area-inset-right, 0px))',
      borderRadius: BUBBLE_RADIUS, padding: '8px 20px',
    })}>
      <Slider min={0} max={Math.max(1, total - 1)} disabled={total <= 1}
        value={currentPage} valueLabelDisplay="auto" valueLabelFormat={value => value + 1}
        aria-label="阅读页码"
        onChange={(_, value) => setCurrentPage(Number(value))}
        onChangeCommitted={commit} />
      <Typography align="center">{currentPage + 1}/{total}</Typography>
    </Box>
  </>
}

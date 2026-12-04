import { EVENT_JUMP_PAGE, EVENT_TOGGLE_CONTROLS } from '@/constant'
import useEventManager from '@/hooks/useEventListenerEnhance'
import { Box, IconButton, Slider, Typography } from '@mui/material'
import { Back, ChevronRightRounded, Scan, SquareChevronUp } from '@/components/StrokeIcons'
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
    const page = Math.max(0, Math.min(total - 1, Number(value)))
    setCurrentPage(page)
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
    <IconButton aria-label={`当前：${config.mode === 'adaptive' ? '自适应' : config.mode === 'normal' ? '普通' : '顶格自适应'}，点击切换阅读模式`}
      onClick={() => setConfig(previous => ({ ...previous, mode: previous.mode === 'adaptive' ? 'normal' : previous.mode === 'normal' ? 'top' : 'adaptive' }))}
      sx={theme => ({
        ...bubbleButton(theme), position: 'fixed', zIndex: 2,
        top: 'calc(env(safe-area-inset-top, 0px) + 10px)',
        right: 'max(12px, env(safe-area-inset-right, 0px))',
        fontSize: 17, fontWeight: 500,
        color: config.imgFit ? theme.palette.primary.main : theme.palette.text.secondary,
        ...(config.imgFit ? { backgroundColor: theme.palette.action.selected, borderColor: theme.palette.text.secondary } : {}),
      })}>{config.mode === 'adaptive' ? 'A' : config.mode === 'normal' ? <Scan /> : <SquareChevronUp />}</IconButton>
    <Box component="footer" sx={theme => ({
      ...glassSurface(theme), position: 'fixed', zIndex: 2,
      bottom: 'calc(env(safe-area-inset-bottom, 0px) + 12px)',
      left: 'max(12px, env(safe-area-inset-left, 0px))',
      right: 'max(12px, env(safe-area-inset-right, 0px))',
      borderRadius: BUBBLE_RADIUS, padding: '12px 20px 10px',
      maxWidth: 680, marginInline: 'auto',
    })}>
      <Slider sx={theme => ({
        height: 6, py: '16px', color: theme.palette.text.secondary,
        '& .MuiSlider-rail': { opacity: 1, bgcolor: theme.eInk ? '#B0B0B0' : theme.palette.mode === 'dark' ? '#444444' : '#D8D8D8' },
        '& .MuiSlider-track': { border: 0, bgcolor: theme.palette.text.disabled },
        '& .MuiSlider-thumb': { width: 36, height: 24, borderRadius: 16, bgcolor: theme.eInk ? '#FFFFFF' : theme.palette.mode === 'dark' ? '#E6E6E6' : '#FAFAFA', border: '1px solid', borderColor: 'divider', boxShadow: theme.eInk || theme.monochrome ? 'none' : '0 3px 10px rgba(0,0,0,.12)', '&:hover, &.Mui-focusVisible, &.Mui-active': { boxShadow: 'none' }, '&::before': { boxShadow: 'none' } },
      })} min={0} max={Math.max(1, total - 1)} disabled={total <= 1}
        value={currentPage} valueLabelDisplay="auto" valueLabelFormat={value => value + 1}
        aria-label="阅读页码"
        onChange={(_, value) => setCurrentPage(Number(value))}
        onChangeCommitted={commit} />
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
        <IconButton aria-label="上一页" disabled={currentPage <= 0} onClick={() => commit(null, currentPage - 1)} sx={{ width: 46, height: 40, borderRadius: '20px', '&.Mui-disabled': { bgcolor: 'action.hover' } }}><Back sx={{ fontSize: 20 }} /></IconButton>
        <Typography align="center" sx={{ fontSize: 16, fontVariantNumeric: 'tabular-nums' }}>{currentPage + 1} / {total}</Typography>
        <IconButton aria-label="下一页" disabled={currentPage >= total - 1} onClick={() => commit(null, currentPage + 1)} sx={{ width: 46, height: 40, borderRadius: '20px', '&.Mui-disabled': { bgcolor: 'action.hover' } }}><ChevronRightRounded sx={{ fontSize: 20 }} /></IconButton>
      </Box>
    </Box>
  </>
}

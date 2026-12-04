import useEInk from '@/hooks/useEInk'
import { usePageActive } from '@/context/PageActivity'
import React, { useMemo, useRef, useState } from 'react'
import { Fade, Menu, useMediaQuery } from '@mui/material'
import { alpha } from '@mui/material/styles'
import {
  glassSurface,
  bubbleEase,
  BUBBLE_SIZE,
  BUBBLE_RADIUS,
  BUBBLE_ITEM_RADIUS,
  bubbleMotion,
} from './mobileGlass'

export default function GlassMenu({
  anchorEl,
  onClose,
  keyboard = false,
  id,
  labelledBy,
  children,
  width = 212,
}: {
  anchorEl: HTMLElement | null
  onClose: () => void
  keyboard?: boolean
  id: string
  labelledBy: string
  children: React.ReactNode
  width?: number
}) {
  const active = usePageActive()
  React.useEffect(() => { if (!active && anchorEl) onClose() }, [active, anchorEl, onClose])
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  const lastPosition = useRef({ top: 12, left: 12 })
  const position = useMemo(() => {
    if (!anchorEl) return lastPosition.current
    const source =
      anchorEl.closest<HTMLElement>('[data-bubble-primary]') || anchorEl
    const rect = source.getBoundingClientRect()
    return {
      top: Math.max(12, rect.top),
      left: Math.min(window.innerWidth - 12, rect.right),
    }
  }, [anchorEl])
  React.useEffect(() => {
    if (anchorEl) lastPosition.current = position
  }, [anchorEl, position])

  React.useEffect(() => {
    const primary = anchorEl?.closest<HTMLElement>('[data-bubble-primary]')
    primary?.setAttribute('data-menu-open', '')
    return () => primary?.removeAttribute('data-menu-open')
  }, [anchorEl])
  const [keyboardExit, setKeyboard] = useState(false)
  React.useEffect(() => {
    if (anchorEl) setKeyboard(false)
  }, [anchorEl])
  const ink = useEInk()
  const instant = ink || keyboard || keyboardExit
  const enter = instant
    ? 0
    : reducedMotion
    ? bubbleMotion.reduced
    : bubbleMotion.enter
  const exit = instant
    ? 0
    : reducedMotion
    ? bubbleMotion.reduced
    : bubbleMotion.exit
  // Never scale backdrop-filter: Safari can smear the sampled page into a strip.
  const closedTransform = instant || reducedMotion ? 'none' : 'translateX(12px)'
  const transition = (duration: number) =>
    `opacity ${duration}ms ${bubbleEase}, transform ${duration}ms ${bubbleEase}`
  return (
    <Menu
      id={id}
      anchorEl={
        anchorEl?.closest<HTMLElement>('[data-bubble-primary]') || anchorEl
      }
      anchorReference="anchorPosition"
      anchorPosition={position}
      marginThreshold={0}
      open={active && Boolean(anchorEl)}
      onClose={(_, reason) => {
        if (reason === 'escapeKeyDown') setKeyboard(true)
        onClose()
      }}
      BackdropProps={{ invisible: true }}
      anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
      transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      TransitionComponent={Fade}
      transitionDuration={{
        enter,
        exit,
      }}
      TransitionProps={{
        onEnter: (node) => {
          node.style.transformOrigin = '100% 0'
          node.style.transform = closedTransform
          node.style.transition = transition(enter)
          void node.offsetHeight
        },
        onEntering: (node) => {
          node.style.transition = transition(enter)
          node.style.transform = 'none'
        },
        onExit: (node) => {
          node.style.transition = transition(exit)
          node.style.transform = closedTransform
        },
      }}
      MenuListProps={{
        'aria-labelledby': labelledBy,
        onKeyDown: () => setKeyboard(true),
        dense: true,
        sx: { p: '8px' },
      }}
      PaperProps={{
        elevation: 0,
        sx: (theme) => ({
          ...glassSurface(theme),
          mt: 0,
          width,
          maxWidth: 'calc(100vw - 24px)',
          maxHeight: `calc(100vh - ${position.top + 12}px)`,
          '@supports (height: 100dvh)': {
            maxHeight: `calc(100dvh - ${position.top + 12}px)`,
          },
          borderRadius: BUBBLE_RADIUS,
          transformOrigin: '100% 0 !important',
          '& .MuiMenuItem-root': {
            minHeight: BUBBLE_SIZE,
            px: '12px',
            py: '6px',
            borderRadius: BUBBLE_ITEM_RADIUS,
            color: alpha(theme.palette.text.primary, 0.9),
            touchAction: 'manipulation',
            '&:hover': { backgroundColor: 'transparent' },
            '&:active': { backgroundColor: theme.palette.action.selected },
            '&.Mui-focusVisible': {
              backgroundColor: theme.palette.action.focus,
            },
            '&.Mui-selected, &.Mui-selected:hover': {
              color: theme.palette.primary.main,
              backgroundColor: alpha(theme.palette.primary.main, 0.1),
            },
            '@media (hover: hover) and (pointer: fine)': {
              '&:hover': { backgroundColor: theme.palette.action.hover },
            },
          },
          '& .MuiListItemIcon-root': {
            minWidth: 32,
            color: 'inherit',
            '& svg': { fontSize: 20 },
          },
          '& .MuiListItemText-primary': {
            fontSize: 13,
            fontWeight: 500,
            letterSpacing: '0.005em',
            lineHeight: '20px',
          },
        }),
      }}
    >
      {children}
    </Menu>
  )
}

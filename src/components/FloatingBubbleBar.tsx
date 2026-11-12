import { usePageActive } from '@/context/PageActivity'
import { useBubbleChrome } from '@/context/BubbleChrome'
import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { Box, IconButton } from '@mui/material'
import { MoreHorizRounded as MoreHorizRounded } from '@/components/StrokeIcons'
import { useRouter } from 'next/router'
import {
  bubbleButton,
  bubbleVisibility,
  glassSurface,
  BUBBLE_SIZE,
  BUBBLE_RADIUS,
  bubbleEase,
} from './mobileGlass'

const useBrowserLayoutEffect =
  typeof window === 'undefined' ? useEffect : useLayoutEffect

// Scroll values stay in the listener; React updates only when the chrome changes state.
export default function FloatingBubbleBar({
  children,
  locked = false,
}: {
  children: React.ReactNode
  locked?: boolean
}) {
  const active = usePageActive()
  const activity = useRef(active)
  activity.current = active
  const router = useRouter()
  const { collapsed, setCollapsed } = useBubbleChrome()
  const [keyboard, setKeyboard] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const collapsedValue = useRef(collapsed)
  const resetScroll = useRef<() => void>(() => {})
  const focusFrame = useRef(0)
  const changeCollapsed = useCallback((value: boolean) => {
    if (collapsedValue.current === value) return
    collapsedValue.current = value
    setCollapsed(value)
  }, [setCollapsed])
  useEffect(() => () => cancelAnimationFrame(focusFrame.current), [])
  const full = useRef<HTMLDivElement>(null)
  const [surfaceWidth, setSurfaceWidth] = useState(BUBBLE_SIZE)
  const [secondary, setSecondary] = useState<Array<{ left: number; width: number; radius: string }>>([])
  useBrowserLayoutEffect(() => {
    const element = full.current
    if (!element) return
    const nodes = Array.from(element.querySelectorAll<HTMLElement>('[data-bubble-secondary]'))
    const measure = () => {
      const next = nodes.map(node => {
        return { left: node.offsetLeft, width: node.offsetWidth, radius: getComputedStyle(node).borderRadius }
      })
      setSecondary(old => JSON.stringify(old) === JSON.stringify(next) ? old : next)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    nodes.forEach(node => observer.observe(node))
    return () => observer.disconnect()
  }, [router.asPath])
  useBrowserLayoutEffect(() => {
    const primary = full.current?.querySelector<HTMLElement>(
      '[data-bubble-primary]'
    )
    if (!primary) return
    const measure = () =>
      setSurfaceWidth(Math.max(BUBBLE_SIZE, primary.offsetWidth))
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(primary)
    const readMenu = () => setMenuOpen(primary.hasAttribute('data-menu-open'))
    readMenu()
    const menuObserver = new MutationObserver(readMenu)
    menuObserver.observe(primary, { attributes: true, attributeFilter: ['data-menu-open'] })
    return () => { observer.disconnect(); menuObserver.disconnect() }
  }, [router.pathname])
  useEffect(() => {
    if (collapsed) full.current?.setAttribute('inert', '')
    else full.current?.removeAttribute('inert')
  }, [collapsed])
  useEffect(() => {
    changeCollapsed(false)
    let last = Math.max(0, window.scrollY)
    let direction = 0
    let distance = 0
    let frame = 0
    resetScroll.current = () => {
      last = Math.max(0, window.scrollY)
      direction = 0
      distance = 0
    }
    const update = () => {
      frame = 0
      if (!activity.current) { last = Math.max(0, window.scrollY); distance = 0; return }
      const y = Math.max(
        0,
        Math.min(
          window.scrollY,
          Math.max(
            0,
            document.documentElement.scrollHeight - window.innerHeight
          )
        )
      )
      const delta = y - last
      last = y
      const focused = document.activeElement
      if (
        locked ||
        focused?.matches('input, textarea, [contenteditable="true"]') ||
        document.querySelector('.MuiModal-root:not([aria-hidden="true"])')
      ) {
        distance = 0
        return
      }
      if (y <= 8) {
        changeCollapsed(false)
        distance = 0
        return
      }
      if (Math.abs(delta) < 1) return
      const next = delta > 0 ? 1 : -1
      if (next !== direction) {
        direction = next
        distance = 0
      }
      distance += Math.abs(delta)
      if (next === 1 && distance >= 12 && !collapsedValue.current) {
        setKeyboard(false)
        changeCollapsed(true)
      }
      if (next === -1 && distance >= 56 && collapsedValue.current) {
        setKeyboard(false)
        changeCollapsed(false)
      }
    }
    const scroll = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    window.addEventListener('scroll', scroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', scroll)
      cancelAnimationFrame(frame)
      resetScroll.current = () => {}
    }
  }, [router.asPath, locked, changeCollapsed])
  return (
    <Box
      component="header"
      sx={(theme) => ({
        position: 'fixed',
        top: 'calc(env(safe-area-inset-top, 0px) + 10px)',
        left: 'max(12px, env(safe-area-inset-left, 0px))',
        right: 'max(12px, env(safe-area-inset-right, 0px))',
        zIndex: theme.zIndex.appBar,
        pointerEvents: 'none',
      })}
    >
      <Box
        aria-hidden
        sx={(theme) => ({
          ...glassSurface(theme),
          position: 'absolute',
          right: 0,
          top: 0,
          width: collapsed ? BUBBLE_SIZE : surfaceWidth,
          height: BUBBLE_SIZE,
          boxSizing: 'border-box',
          borderRadius: BUBBLE_RADIUS,
          opacity: locked || menuOpen ? 0 : 1,
          transition: keyboard
            ? 'none'
            : `width 240ms ${bubbleEase}, opacity 180ms ${bubbleEase}`,
          pointerEvents: 'none',
          '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
        })}
      />
      {secondary.map((surface, index) => (
        <Box key={index} aria-hidden sx={theme => ({
          ...glassSurface(theme), position: 'absolute', top: 0,
          left: surface.left, width: surface.width, height: BUBBLE_SIZE,
          borderRadius: surface.radius, boxSizing: 'border-box',
          visibility: collapsed ? 'hidden' : 'visible', pointerEvents: 'none',
        })} />
      ))}
      <Box
        ref={full}
        aria-hidden={collapsed || undefined}
        sx={{
          position: 'relative',
          zIndex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'flex-end',
          gap: '8px',
          pointerEvents: 'none',
          '& > *': { pointerEvents: collapsed ? 'none' : 'auto' },
          ...bubbleVisibility(!collapsed, keyboard, 'translateX(12px)'),
          '& [data-bubble-primary][data-menu-open]': { visibility: 'hidden' },
          '& [data-bubble-primary], & [data-bubble-secondary]': {
            backgroundColor: 'transparent',
            backgroundImage: 'none',
            backdropFilter: 'none',
            WebkitBackdropFilter: 'none',
            boxShadow: 'none',
            borderColor: 'transparent',
          },
        }}
      >
        {children}
      </Box>
      <IconButton
        aria-label="展开操作"
        aria-expanded={!collapsed}
        aria-hidden={!collapsed || undefined}
        tabIndex={collapsed ? 0 : -1}
        onClick={(event) => {
          setKeyboard(event.detail === 0)
          changeCollapsed(false)
          resetScroll.current()
          if (event.detail === 0)
            focusFrame.current = requestAnimationFrame(() =>
              full.current
                ?.querySelector<HTMLElement>('button, input, a')
                ?.focus()
            )
        }}
        sx={(theme) => ({
          ...bubbleButton(theme),
          position: 'absolute',
          right: 0,
          top: 0,
          ...bubbleVisibility(collapsed, keyboard, 'translateX(-12px)'),
          backgroundColor: 'transparent',
          backgroundImage: 'none',
          backdropFilter: 'none',
          WebkitBackdropFilter: 'none',
          borderColor: 'transparent',
          boxShadow: 'none',
          '&:hover': { backgroundColor: 'transparent' },
          pointerEvents: collapsed ? 'auto' : 'none',
        })}
      >
        <MoreHorizRounded />
      </IconButton>
    </Box>
  )
}

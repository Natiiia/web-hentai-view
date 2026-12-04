import useEInk from '@/hooks/useEInk'
import React from 'react'
import { Fade, useMediaQuery } from '@mui/material'
import { bubbleEase, bubbleMotion } from './mobileGlass'

// Fade clones its child: no wrapper or layout/size change, and no backdrop scaling.
export default function BubbleReveal({
  children,
  visible = true,
  vertical = false,
}: {
  children: React.ReactElement
  visible?: boolean
  vertical?: boolean
}) {
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)')
  const ink = useEInk()
  const enter = ink ? 0 : reduced ? bubbleMotion.reduced : bubbleMotion.enter
  const exit = ink ? 0 : reduced ? bubbleMotion.reduced : bubbleMotion.exit
  const hidden = ink || reduced
    ? 'none'
    : vertical
    ? 'translateY(8px)'
    : 'translateX(12px)'
  const transition = (duration: number) =>
    `opacity ${duration}ms ${bubbleEase}, transform ${duration}ms ${bubbleEase}`
  return (
    <Fade
      in={visible}
      appear
      mountOnEnter
      unmountOnExit
      timeout={{ enter, exit }}
      onEnter={(node) => {
        node.style.transform = hidden
        node.style.transition = transition(enter)
        void node.offsetHeight
      }}
      onEntering={(node) => {
        node.style.transition = transition(enter)
        node.style.transform = 'none'
      }}
      onExit={(node) => {
        node.style.transition = transition(exit)
        node.style.transform = hidden
      }}
    >
      {children}
    </Fade>
  )
}

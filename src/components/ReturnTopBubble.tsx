import { useBubbleChrome } from '@/context/BubbleChrome'
import React from 'react'
import { IconButton } from '@mui/material'
import { Top as VerticalAlignTopRounded } from '@/components/StrokeIcons'
import BubbleReveal from './BubbleReveal'
import { bubbleButton } from './mobileGlass'
export default function ReturnTopBubble({
  onClick,
  visible = true,
}: {
  onClick: () => void
  visible?: boolean
}) {
  const { collapsed } = useBubbleChrome()
  return (
    <BubbleReveal visible={visible && !collapsed} vertical>
      <IconButton
        aria-label="返回顶部"
        aria-hidden={(!visible || collapsed) || undefined}
        tabIndex={visible && !collapsed ? 0 : -1}
        onClick={onClick}
        sx={(theme) => ({
          ...bubbleButton(theme),
          position: 'fixed',
          right: 'max(12px, env(safe-area-inset-right, 0px))',
          bottom: 'calc(16px + env(safe-area-inset-bottom, 0px))',
          zIndex: theme.zIndex.appBar - 1,
        })}
      >
        <VerticalAlignTopRounded />
      </IconButton>
    </BubbleReveal>
  )
}

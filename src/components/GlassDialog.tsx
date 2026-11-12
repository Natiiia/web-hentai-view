import { usePageActive } from '@/context/PageActivity'
import React, { forwardRef } from 'react'
import { Box, Dialog, DialogProps } from '@mui/material'
import BubbleReveal from './BubbleReveal'
import { bubbleMotion } from './mobileGlass'

// Keep the backdrop-filter surface stationary on entry. Animate content only.
const GlassDialog = forwardRef<HTMLDivElement, DialogProps>(
  ({ children, ...props }, ref) => {
    const active = usePageActive()
    return (
    <Dialog
      {...props}
      ref={ref}
      open={props.open && active}
      transitionDuration={{ enter: 0, exit: bubbleMotion.exit }}
    >
      <BubbleReveal vertical visible={props.open}>
        <Box sx={{
          display: 'flex',
          flexDirection: 'column',
          minHeight: 0,
          overflow: 'hidden',
          ...(props.fullScreen ? { flex: 1 } : {}),
        }}>
          {children}
        </Box>
      </BubbleReveal>
    </Dialog>
    )
  }
)
GlassDialog.displayName = 'GlassDialog'
export default GlassDialog

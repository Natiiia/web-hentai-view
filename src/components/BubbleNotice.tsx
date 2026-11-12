import React from 'react'
import { Box } from '@mui/material'
import { Check, Close } from './StrokeIcons'
import { glassSurface, BUBBLE_SIZE } from './mobileGlass'
export default function BubbleNotice({ success }: { success: boolean }) {
  const Icon = success ? Check : Close
  return <Box role="status" aria-live="polite" aria-label={success ? '同步成功' : '同步失败'}
    sx={theme => ({ ...glassSurface(theme), marginRight: 'auto', flexShrink: 0,
      width: BUBBLE_SIZE, height: BUBBLE_SIZE, borderRadius: '50%', boxSizing: 'border-box',
      display: 'grid', placeItems: 'center',
      '& .MuiSvgIcon-root': { color: (success ? '#348951' : '#CC4949') + ' !important', fontSize: 22 },
    })}><Icon /></Box>
}

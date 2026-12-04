import React from 'react'
import { Box, CircularProgress, CircularProgressProps } from '@mui/material'

// Determinate progress retains its numeric representation.
export default function GlassSpinner(props: CircularProgressProps) {
  if (props.variant === 'determinate') return <CircularProgress {...props} />
  const { size = 40, color = 'primary', sx, ...rest } = props
  return (
    <Box
      {...rest}
      component="span"
      role="progressbar"
      aria-label={props['aria-label'] || '加载中'}
      sx={{
        display: 'inline-flex', width: size, height: size, flexShrink: 0,
        color: (theme) => theme.eInk ? theme.palette.text.primary : theme.monochrome ? (theme.palette.mode === 'dark' ? '#EEEEEE' : '#848484') : color === 'inherit' ? 'inherit' : color + '.main',
        '@keyframes glass-loading': { '0%, 100%': { opacity: 1 }, '75%': { opacity: 0.18 } },
        '& line': { animation: theme => theme.eInk ? 'none' : 'glass-loading 1s linear infinite' },
        '@media (prefers-reduced-motion: reduce)': { '& line': { animation: 'none', opacity: 0.55 } },
        ...sx,
      }}
    >
      <svg viewBox="0 0 24 24" width="100%" height="100%" aria-hidden="true">
        {Array.from({ length: 8 }, (_, i) => (
          <line key={i} x1="12" y1="3" x2="12" y2="6.5"
            transform={'rotate(' + i * 45 + ' 12 12)'}
            stroke="currentColor" strokeWidth="2" strokeLinecap="round"
            style={{ animationDelay: (-1 + i / 8) + 's' }} />
        ))}
      </svg>
    </Box>
  )
}

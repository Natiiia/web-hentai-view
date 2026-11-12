import React from 'react'
import { Button } from '@mui/material'
export default function ChineseFilterButton({
  selected,
  onChange,
  compact = false,
}: {
  compact?: boolean
  selected: boolean
  onChange: (selected: boolean) => void
}) {
  return (
    <Button
      type="button"
      data-bubble-choice="chinese"
      aria-pressed={selected}
      aria-label="中文筛选"
      onClick={() => onChange(!selected)}
      sx={{
        minHeight: 36,
        minWidth: compact ? 36 : 88,
        px: compact ? 0 : 1.5,
        borderRadius: compact ? '50%' : '8px',
        fontSize: compact ? 17 : 12,
        fontWeight: 600,
        textTransform: 'none',
        boxShadow: 'none',
        bgcolor: compact
          ? selected
            ? 'action.selected'
            : 'transparent'
          : selected
          ? 'primary.main'
          : 'action.hover',
        color: compact
          ? selected
            ? 'primary.main'
            : 'text.secondary'
          : selected
          ? 'primary.contrastText'
          : 'text.secondary',
        '&:hover': {
          bgcolor: compact
            ? 'action.hover'
            : selected
            ? 'primary.dark'
            : 'action.selected',
        },
      }}
    >
      {compact ? 'C' : 'Chinese'}
    </Button>
  )
}

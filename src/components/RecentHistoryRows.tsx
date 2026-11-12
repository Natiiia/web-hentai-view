import React from 'react'
import { Box, ButtonBase, IconButton, Typography } from '@mui/material'
import { Close, History } from './StrokeIcons'
import { detailSurface } from './mobileGlass'
export default function RecentHistoryRows({ values, kind, disabled = false, onSelect, onRemove }: {
  values: string[]; kind: 'tag' | 'search'; disabled?: boolean; onSelect: (value: string) => void; onRemove: (value: string) => void
}) {
  if (!values.length) return null
  return <Box component="ul" sx={theme => ({ ...detailSurface(theme), m: 0, p: 0, listStyle: 'none', overflow: 'hidden' })}>
    {values.map(value => {
      const colon = kind === 'tag' ? value.indexOf(':') : -1
      const namespace = colon > 0 ? value.slice(0, colon) : ''
      const name = colon > 0 ? value.slice(colon + 1) : value
      return <Box component="li" key={value} sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 52px', alignItems: 'stretch', minHeight: 72, '& + li': { borderTop: '1px solid', borderColor: 'divider' } }}>
        <ButtonBase disabled={disabled} onClick={() => onSelect(value)} sx={{ width: '100%', minWidth: 0, minHeight: 72, display: 'flex', alignItems: 'center', justifyContent: 'flex-start', gap: 1.25, textAlign: 'left', px: 1.75, py: 2, color: 'text.primary', '&:active': { backgroundColor: 'action.hover' } }}>
          {kind === 'search' && <History sx={{ fontSize: 20, flexShrink: 0, color: 'text.disabled' }} />}
          {namespace && <><Typography component="span" title={namespace} sx={{ fontSize: 13, lineHeight: '20px', color: 'text.disabled', maxWidth: '35%', flexShrink: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{namespace}</Typography><Typography component="span" aria-hidden sx={{ color: 'text.disabled', fontSize: 13, lineHeight: '20px', flexShrink: 0 }}>/</Typography></>}
          <Typography component="span" sx={{ minWidth: 0, fontSize: 13, lineHeight: '20px', fontWeight: kind === 'tag' ? 500 : 400, overflowWrap: 'anywhere' }}>{name}</Typography>
        </ButtonBase>
        <IconButton disabled={disabled} aria-label={`删除${kind === 'tag' ? '标签' : '检索'}记录 ${value}`} onClick={() => onRemove(value)} sx={{ width: 44, height: 44, p: 0, alignSelf: 'center', justifySelf: 'start', color: 'text.disabled', '& svg': { display: 'block', fontSize: 19 } }}><Close /></IconButton>
      </Box>
    })}
  </Box>
}

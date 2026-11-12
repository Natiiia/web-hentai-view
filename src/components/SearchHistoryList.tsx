import React from 'react'
import { Alert, Box, Typography } from '@mui/material'
import RecentHistoryRows from './RecentHistoryRows'
interface Props { searches: string[]; ready: boolean; error: string; onSearch: (query: string) => void; onRemove: (query: string) => void }
export default function SearchHistoryList({ searches, ready, error, onSearch, onRemove }: Props) {
  return <Box sx={{ px: 1.5, pb: 2 }}>
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, minHeight: 48, px: .5, mb: 1 }}>
      <Typography sx={{ fontSize: 12, lineHeight: '18px', color: 'text.disabled' }}>最近检索（最多 100 条）</Typography>
      {ready && <Typography sx={{ fontSize: 12, color: 'text.disabled', flexShrink: 0 }}>{searches.length} 条</Typography>}
    </Box>
    {error && <Alert severity="error" sx={{ mb: 1 }}>{error}</Alert>}
    {!ready && <Typography sx={{ p: 2, fontSize: 13, color: 'text.secondary' }}>正在读取检索记录…</Typography>}
    {ready && !searches.length && <Typography sx={{ p: 2, fontSize: 13, color: 'text.secondary' }}>暂无检索记录</Typography>}
    <RecentHistoryRows values={searches} kind="search" onSelect={onSearch} onRemove={onRemove} />
  </Box>
}

import React from 'react'
import { Box, ListSubheader, MenuItem, Typography } from '@mui/material'
import { useTranslation } from 'next-i18next'
import { FavoritesInfoProps } from '@/interface/favorites'
import GlassMenu from './GlassMenu'
export default function FavoriteCategoryDrawer({
  anchorEl,
  onClose,
  items,
  onSelect,
  selectedIndex,
  keyboard = false,
  triggerId = 'favorite-category-trigger',
}: {
  anchorEl: HTMLElement | null
  onClose: () => void
  items: FavoritesInfoProps[]
  onSelect: (item: FavoritesInfoProps) => void
  selectedIndex?: string | number
  triggerId?: string
  keyboard?: boolean
}) {
  const [t] = useTranslation()
  return (
    <GlassMenu
      id={`${triggerId}-menu`}
      labelledBy={triggerId}
      anchorEl={anchorEl}
      keyboard={keyboard}
      onClose={onClose}
      width={212}
    >
      <ListSubheader
        disableSticky
        sx={{
          backgroundColor: 'transparent',
          color: 'text.primary',
          px: '12px',
          py: '8px',
          fontSize: 16,
          fontWeight: 500,
          lineHeight: '24px',
          letterSpacing: '-0.015em',
        }}
      >
        {t('Favorites')}
      </ListSubheader>
      {items.map((item) => (
        <MenuItem
          key={item.index}
          selected={selectedIndex !== undefined && String(item.index) === String(selectedIndex)}
          aria-current={selectedIndex !== undefined && String(item.index) === String(selectedIndex) ? 'true' : undefined}
          onClick={() => {
            onSelect(item)
            onClose()
          }}
        >
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 2,
              minWidth: 0,
              width: '100%',
            }}
          >
            <Typography
              noWrap
              sx={{ flex: 1, minWidth: 0, fontSize: 14, fontWeight: 500 }}
            >
              {item.favName}
            </Typography>
            {item.count != null && <Typography
              sx={{
                flexShrink: 0,
                fontSize: 12,
                color: 'text.secondary',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {item.count}
            </Typography>}
          </Box>
        </MenuItem>
      ))}
    </GlassMenu>
  )
}

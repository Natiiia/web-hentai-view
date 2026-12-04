import { ThemeMode as ThemeModeValue, useThemeState, useCurrentThemeMode } from '@/theme'
import { Box, ButtonBase, Collapse, Typography, useMediaQuery } from '@mui/material'
import { Sun, Moon, Palette, Chevron, CheckCircle, Book } from '@/components/StrokeIcons'
import React, { useState } from 'react'

const modes = [
  { value: 'mono-light' as ThemeModeValue, label: '亮单色', Icon: Sun },
  { value: 'mono-dark' as ThemeModeValue, label: '暗单色', Icon: Moon },
  { value: 'light' as ThemeModeValue, label: '亮彩色', Icon: Palette },
  { value: 'e-ink' as ThemeModeValue, label: 'E-ink', Icon: Book },
]
export default function ThemeMode() {
  const dispatch = useThemeState()
  const [open, setOpen] = useState(false)
  const mode = useCurrentThemeMode()
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  const reduced = mode === 'e-ink' || reducedMotion
  const choose = (themeMode: ThemeModeValue) => {
    if (themeMode !== mode) dispatch({ type: 'CHANGE', payload: { paletteType: themeMode } })
  }
  return <Box component="section">
    <ButtonBase onClick={() => setOpen(value => !value)} aria-expanded={open} aria-controls="settings-appearance"
      sx={{ width: '100%', display: 'flex', justifyContent: 'space-between', textAlign: 'left', px: 2, py: 2, minHeight: 90, color: 'text.primary' }}>
      <Box>
        <Typography sx={{ fontSize: 17, fontWeight: 500, lineHeight: 1.5 }}>主题</Typography>
        <Typography sx={{ fontSize: 15, color: 'text.disabled', mt: .5, lineHeight: 1.5 }}>{modes.find(item => item.value === mode)?.label}</Typography>
      </Box>
      <Chevron sx={{ fontSize: 22, color: 'text.disabled', transform: open ? 'rotate(180deg)' : 'none', transition: reduced ? 'none' : 'transform 200ms ease-out' }} />
    </ButtonBase>
    <Collapse in={open} timeout={reduced ? 0 : 200} easing="ease-out">
      <Box id="settings-appearance" sx={{ mx: 2, borderTop: '1px solid', borderColor: 'divider', pt: 2, pb: 2.5 }}>
        <Typography sx={{ fontSize: 13, color: 'text.disabled', mb: 1.5 }}>外观模式</Typography>
        <Box role="group" aria-label="外观模式" sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 1 }}>
          {modes.map(({ value, label, Icon }) => <ButtonBase key={value} aria-pressed={mode === value} onClick={() => void choose(value)}
            sx={theme => {
              const dark = theme.palette.mode === 'dark'
              const ink = theme.eInk
              return {
                height: 94, minWidth: 0, borderRadius: '18px', display: 'flex', flexDirection: 'column', justifyContent: 'flex-start', gap: '7px', pt: '12px', pb: '10px', boxSizing: 'border-box',
                '&&[aria-pressed]': { border: `1px solid ${ink ? '#B0B0B0' : dark ? '#444444' : '#D4D4D4'}`, color: theme.palette.text.primary, background: (ink ? '#F0F0F0' : dark ? '#252525' : '#E5E5E5') + ' !important', outline: 'none' },
                '&&[aria-pressed="true"]': { borderColor: ink ? '#B0B0B0' : dark ? '#888888' : '#939393', background: (ink ? '#D0D0D0' : dark ? '#3B3B3B' : '#D5D5D5') + ' !important', outline: 'none' },
                '&.Mui-focusVisible': { outline: '2px solid currentColor !important', outlineOffset: -3 },
                '&.Mui-disabled': { opacity: .65 },
              }
            }}>
            <Icon sx={{ fontSize: 22 }} />
            <Typography sx={{ fontSize: 12, lineHeight: '16px', fontWeight: 400, whiteSpace: 'nowrap' }}>{label}</Typography>
            <CheckCircle sx={{ fontSize: 15, visibility: mode === value ? 'visible' : 'hidden' }} />
          </ButtonBase>)}
        </Box>
      </Box>
    </Collapse>
  </Box>
}

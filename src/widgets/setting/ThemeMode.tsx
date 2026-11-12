import { ThemeMode as ThemeModeValue, useThemeState, normalizeThemeMode } from '@/theme'
import { useViewerProfiles } from '@/context/ViewerProfiles'
import { axios } from '@/apis'
import { Alert, Box, ButtonBase, Collapse, Typography, useMediaQuery } from '@mui/material'
import { Sun, Moon, Palette, Chevron, CheckCircle } from '@/components/StrokeIcons'
import React, { useState } from 'react'

const modes = [
  { value: 'mono-light' as ThemeModeValue, label: '亮单色', Icon: Sun },
  { value: 'mono-dark' as ThemeModeValue, label: '暗单色', Icon: Moon },
  { value: 'light' as ThemeModeValue, label: '亮彩色', Icon: Palette },
]
export default function ThemeMode() {
  const { current, refresh } = useViewerProfiles()
  const dispatch = useThemeState()
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)')
  const mode = normalizeThemeMode(current?.themeMode)
  const choose = async (themeMode: ThemeModeValue) => {
    if (saving || !current || themeMode === mode) return
    setSaving(true)
    setError('')
    try {
      const { data } = await axios.put('/ehentaiview/api/profiles/theme', { themeMode }, { timeout: 10000 })
      if (data.error) throw new Error()
      dispatch({ type: 'CHANGE', payload: { paletteType: data.profile.themeMode } })
      await refresh()
    } catch (_) {
      setError('主题保存失败，请重试')
    } finally {
      setSaving(false)
    }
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
        <Box role="group" aria-label="外观模式" aria-busy={saving} sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 1 }}>
          {modes.map(({ value, label, Icon }) => <ButtonBase key={value} disabled={saving} aria-pressed={mode === value} onClick={() => void choose(value)}
            sx={theme => {
              const dark = theme.palette.mode === 'dark'
              return {
                height: 94, minWidth: 0, borderRadius: '18px', display: 'flex', flexDirection: 'column', justifyContent: 'flex-start', gap: '7px', pt: '12px', pb: '10px', boxSizing: 'border-box',
                '&&[aria-pressed]': { border: `1px solid ${dark ? '#444444' : '#D4D4D4'}`, color: theme.palette.text.primary, background: (dark ? '#252525' : '#E5E5E5') + ' !important', outline: 'none' },
                '&&[aria-pressed="true"]': { borderColor: dark ? '#888888' : '#939393', background: (dark ? '#3B3B3B' : '#D5D5D5') + ' !important', outline: 'none' },
                '&.Mui-focusVisible': { outline: '2px solid currentColor !important', outlineOffset: -3 },
                '&.Mui-disabled': { opacity: .65 },
              }
            }}>
            <Icon sx={{ fontSize: 22 }} />
            <Typography sx={{ fontSize: 12, lineHeight: '16px', fontWeight: 400, whiteSpace: 'nowrap' }}>{label}</Typography>
            <CheckCircle sx={{ fontSize: 15, visibility: mode === value ? 'visible' : 'hidden' }} />
          </ButtonBase>)}
        </Box>
        {error && <Alert severity="error" sx={{ mt: 1.5 }}>{error}</Alert>}
      </Box>
    </Collapse>
  </Box>
}

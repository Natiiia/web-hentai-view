import ThemeMode from '@/widgets/setting/ThemeMode'
import { useViewerProfiles } from '@/context/ViewerProfiles'
import { detailSurface } from '@/components/mobileGlass'
import { Box, ButtonBase, Typography } from '@mui/material'
import { AccountCircle, KeyRound, Globe, Tune, Info, ChevronRightRounded } from '@/components/StrokeIcons'
import { useRouter } from 'next/router'
import React from 'react'

const menu = [
  { Icon: AccountCircle, name: '使用者', path: '/settings/profiles' },
  { Icon: KeyRound, name: '登录凭据 (Cookies)', path: '/settings/cookies' },
  { Icon: Globe, name: 'E-Hentai 设置', path: '/settings/eh' },
  { Icon: Tune, name: '高级设置', path: '/settings/advanced' },
  { Icon: Globe, name: '代理', path: '/settings/proxies' },
  { Icon: Info, name: '关于', path: '/about' },
]
export default function SettingsMenu() {
  const { current } = useViewerProfiles()
  const router = useRouter()
  return (
      <Box sx={theme => ({ ...detailSurface(theme), overflow: 'hidden', mt: 1, '& > * + *': { borderTop: '1px solid', borderColor: 'divider' } })}>
        <ThemeMode />
        {menu.map(({ Icon, name, path }) => (
          <ButtonBase key={path} onClick={() => void router.push(path)}
            sx={{ display: 'flex', width: '100%', minHeight: path === '/settings/profiles' ? 96 : 74, textAlign: 'left', px: 2, py: 2, gap: 2, color: 'text.primary', justifyContent: 'flex-start', bgcolor: router.pathname === path ? 'action.selected' : undefined, '&:active': { backgroundColor: 'action.hover' } }}>
            <Icon sx={{ fontSize: 23, color: 'text.disabled', flexShrink: 0 }} />
            <Box sx={{ minWidth: 0, flex: 1 }}>
              <Typography sx={{ fontSize: 17, fontWeight: 400, lineHeight: 1.5 }}>{name}</Typography>
              {path === '/settings/profiles' && <Typography sx={{ fontSize: 15, color: 'text.disabled', mt: .5, overflowWrap: 'anywhere' }}>{current?.name}</Typography>}
            </Box>
            <ChevronRightRounded sx={{ fontSize: 21, color: 'text.disabled', flexShrink: 0 }} />
          </ButtonBase>
        ))}
      </Box>
  )
}

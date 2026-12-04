import { useSplitBrowse } from '@/context/SplitBrowse'
import { usePaneViewport } from '@/context/PaneViewport'
import useEInk from '@/hooks/useEInk'
import React, { useEffect, useState } from 'react'
import {
  IconButton,
  ListItemIcon,
  ListItemText,
  MenuItem,
  useMediaQuery,
} from '@mui/material'
import { alpha } from '@mui/material/styles'
import { BUBBLE_SIZE, bubbleEase, bubbleMotion } from './mobileGlass'
import GlassMenu from './GlassMenu'
import { SubscriptionsOutlined as SubscriptionsOutlined } from '@/components/StrokeIcons'
import { SubscriptionsRounded as SubscriptionsRounded } from '@/components/StrokeIcons'
import { WhatshotOutlined as WhatshotOutlined } from '@/components/StrokeIcons'
import { WhatshotRounded as WhatshotRounded } from '@/components/StrokeIcons'
import { FavoriteBorderRounded as FavoriteBorderRounded } from '@/components/StrokeIcons'
import { FavoriteRounded as FavoriteRounded } from '@/components/StrokeIcons'
import { HistoryRounded as HistoryRounded } from '@/components/StrokeIcons'
import { LocalOfferOutlined as LocalOfferOutlined } from '@/components/StrokeIcons'
import { Download as DownloadRounded } from '@/components/StrokeIcons'
import { Search as SearchRounded } from '@/components/StrokeIcons'
import { SettingsOutlined as SettingsOutlined } from '@/components/StrokeIcons'
import { MenuRounded as MenuRounded } from '@/components/StrokeIcons'
import { useTranslation } from 'next-i18next'
import { useRouter } from 'next/router'

const items = [
  {
    title: 'Watched',
    link: '/watched',
    icon: SubscriptionsOutlined,
    activeIcon: SubscriptionsRounded,
  },
  {
    title: 'Popular',
    link: '/popular',
    icon: WhatshotOutlined,
    activeIcon: WhatshotRounded,
  },
  {
    title: 'Favorites',
    link: '/favorites',
    icon: FavoriteBorderRounded,
    activeIcon: FavoriteRounded,
  },
  {
    title: 'Histories',
    link: '/histories',
    icon: HistoryRounded,
    activeIcon: HistoryRounded,
  },
  {
    title: 'TagMenu',
    link: '/tags',
    icon: LocalOfferOutlined,
    activeIcon: LocalOfferOutlined,
  },
  {
    title: 'Download',
    link: '/downloads',
    icon: DownloadRounded,
    activeIcon: DownloadRounded,
  },
  {
    title: 'Search',
    link: '/search',
    icon: SearchRounded,
    activeIcon: SearchRounded,
  },
  {
    title: 'Settings',
    link: '/settings',
    icon: SettingsOutlined,
    activeIcon: SettingsOutlined,
  },
]

export default function MobileNavigation({
  onOpenChange,
}: {
  onOpenChange?: (open: boolean) => void
}) {
  const pane = usePaneViewport()
  const split = useSplitBrowse()
  const router = useRouter()
  const [t] = useTranslation()
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const [keyboard, setKeyboard] = useState(false)
  const ink = useEInk()
  const prefersReducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  const reducedMotion = ink || prefersReducedMotion
  const wide = useMediaQuery('(min-width:768px)')
  const selected = items.find(
    (item) =>
      router.pathname.startsWith(item.link) ||
      (item.link === '/search' && router.pathname === '/result') ||
      (item.link === '/tags' && router.pathname === '/tagresult') ||
      (item.link === '/settings' && router.pathname === '/about')
  )
  const Icon =
    selected?.activeIcon ||
    (['/search', '/result'].includes(router.pathname)
      ? SearchRounded
      : router.pathname.startsWith('/settings')
      ? SettingsOutlined
      : MenuRounded)
  const label = selected ? t(selected.title) : t('Menu')
  const open = !!anchor && (!wide || !!pane)
  useEffect(() => {
    onOpenChange?.(open)
  }, [open, onOpenChange])
  useEffect(() => {
    setAnchor(null)
  }, [router.asPath, wide])

  return (
    <>
      <IconButton
        id="mobile-navigation-trigger"
        aria-label={`${label}，切换菜单`}
        aria-haspopup="menu"
        aria-controls={open ? 'mobile-navigation-menu' : undefined}
        aria-expanded={open}
        size="medium"
        onClick={(event) => {
          setKeyboard(event.detail === 0)
          setAnchor(anchor ? null : event.currentTarget)
        }}
        sx={(theme) => ({
          width: BUBBLE_SIZE,
          height: BUBBLE_SIZE,
          flexShrink: 0,
          borderRadius: '50%',
          color: theme.palette.primary.main,
          backgroundColor: alpha(theme.palette.primary.main, open ? 0.16 : 0.1),
          touchAction: 'manipulation',
          WebkitTapHighlightColor: 'transparent',
          transition: `transform ${bubbleMotion.press}ms ${bubbleEase}, background-color ${bubbleMotion.press}ms ease`,
          '& .MuiSvgIcon-root': { fontSize: 21 },
          '&:active': {

            backgroundColor: alpha(theme.palette.primary.main, 0.18),
          },
          '&.Mui-focusVisible': {
            outline: `2px solid ${theme.palette.primary.main}`,
            outlineOffset: 2,
          },
          '@media (hover: hover) and (pointer: fine)': {
            '&:hover': {
              backgroundColor: alpha(theme.palette.primary.main, 0.16),
            },
          },
          '@media (prefers-reduced-motion: reduce)': {
            transition: 'background-color 100ms ease',
            '&:active': { transform: 'none' },
          },
        })}
      >
        <Icon />
      </IconButton>
      <GlassMenu
        id="mobile-navigation-menu"
        labelledBy="mobile-navigation-trigger"
        anchorEl={open ? anchor : null}
        keyboard={keyboard}
        onClose={() => setAnchor(null)}
      >
        {items.map((item) => {
          const active = selected?.link === item.link
          const ItemIcon = active ? item.activeIcon : item.icon
          return (
            <MenuItem
              key={item.link}
              selected={active}
              aria-current={active ? 'page' : undefined}
              onClick={(event) => {
                setKeyboard(event.detail === 0)
                setAnchor(null)
                split?.close()
                if (!active || router.pathname !== item.link)
                  void router.replace(item.link)
                else
                  (pane?.current || window).scrollTo({
                    top: 0,
                    behavior:
                      reducedMotion || event.detail === 0 ? 'auto' : 'smooth',
                  })
              }}
            >
              <ListItemIcon>
                <ItemIcon />
              </ListItemIcon>
              <ListItemText>{t(item.title)}</ListItemText>
            </MenuItem>
          )
        })}
      </GlassMenu>
    </>
  )
}

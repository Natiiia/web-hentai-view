import SettingsMenu from '@/widgets/setting/SettingsMenu'
import { listSurface } from './mobileGlass'
import { BubbleChromeProvider } from '@/context/BubbleChrome'
import Link from '@/components/Link'
import {
  AppBar,
  Box,
  Avatar,
  Container,
  Hidden,
  IconButton,
  List,
  ListItem,
  ListItemText,
  Toolbar,
  Tooltip,
  Typography,
  useMediaQuery,
} from '@mui/material'
import { alpha, Theme } from '@mui/material/styles'
import createStyles from '@mui/styles/createStyles'
import makeStyles from '@mui/styles/makeStyles'
import { ArrowBack as ArrowBackIcon } from '@/components/StrokeIcons'
import { Favorite as FavoriteIcon } from '@/components/StrokeIcons'
import { History as HistoryIcon } from '@/components/StrokeIcons'
import { Search as SearchIcon } from '@/components/StrokeIcons'
import { Download as DownloadRounded } from '@/components/StrokeIcons'
import { LocalOfferOutlined as LocalOfferOutlined } from '@/components/StrokeIcons'
import { Settings as SettingsIcon } from '@/components/StrokeIcons'
import { Subscriptions as SubscriptionsIcon } from '@/components/StrokeIcons'
import { Whatshot as WhatshotIcon } from '@/components/StrokeIcons'
import clsx from 'clsx'
import { useTranslation } from 'next-i18next'
import Head from 'next/head'
import { useRouter } from 'next/router'
import React from 'react'
import { UrlObject } from 'url'
import BubbleReveal from './BubbleReveal'
import MobileChrome from './MobileChrome'
import { bubbleButton } from './mobileGlass'
import dynamic from 'next/dynamic'
import GalleryFilterButton from './GalleryFilterButton'
const DesktopBrowseLayout = dynamic(() => import('./DesktopBrowseLayout'), {
  ssr: false,
})

const useStyles = makeStyles((theme: Theme) =>
  createStyles({
    speedDial: {
      position: 'fixed',
      bottom: theme.spacing(2),
      right: theme.spacing(2),
    },
    link: {
      '&:hover': {
        textDecoration: 'underline',
      },
    },
    header: {
      height: 40,
    },
    bakcdrop: {
      zIndex: theme.zIndex.speedDial - 1,
    },
    title: { flexGrow: 1, minWidth: 0, letterSpacing: '-0.02em' },
    toolbar: {
      width: '100%',
      maxWidth: 1440,
      margin: '0 auto',
      gap: 4,
      minHeight: '64px !important',
      paddingTop: 'env(safe-area-inset-top, 0px)',
      [theme.breakpoints.down('sm')]: {
        paddingLeft: 12,
        paddingRight: 12,
        gap: 0,
        minHeight: '52px !important',
        '& .MuiTypography-h6': { fontSize: 16 },
        '& .MuiIconButton-root': { padding: 8, minWidth: 40, minHeight: 40 },
        '& .MuiSvgIcon-root': { fontSize: 21 },
      },
    },
    navButton: { color: theme.palette.text.secondary },
    navActive: {
      color: theme.palette.primary.main,
      backgroundColor: alpha(theme.palette.primary.main, 0.1),
    },
    content: {
      minWidth: 0,
      paddingTop: 24,
      paddingBottom: 24,
      [theme.breakpoints.down('lg')]: { paddingTop: 20 },
      [theme.breakpoints.down('sm')]: {
        paddingTop: 0,
        paddingLeft: 0,
        paddingRight: 0,
        paddingBottom: 12,
      },
    },

    list: { minWidth: 250, flexGrow: 1 },
    fullScreen: {
      position: 'fixed',
      top: 'calc(64px + env(safe-area-inset-top, 0px))',
      [theme.breakpoints.down('sm')]: {
        top: 'calc(52px + env(safe-area-inset-top, 0px))',
      },
      right: 0,
      bottom: 0,
      left: 0,
    },
    avatarSize: {
      width: 30,
      height: 30,
    },
  })
)

const MENU = [
  { title: 'Watched', icon: <SubscriptionsIcon />, link: '/watched' },
  { title: 'Popular', icon: <WhatshotIcon />, link: '/popular' },
  { title: 'Favorites', icon: <FavoriteIcon />, link: '/favorites' },
  { title: 'Histories', icon: <HistoryIcon />, link: '/histories' },
  { title: 'TagMenu', icon: <LocalOfferOutlined />, link: '/tags' },
  { title: 'Download', icon: <DownloadRounded />, link: '/downloads' },
]

const SettingsMenuInfo = {
  title: 'Settings',
  icon: <SettingsIcon />,
  link: '/settings',
}
type Props = {
  title?: string
  noContainer?: boolean | null
  fullScreen?: boolean
  tool?: React.ReactNode
  headerActions?: React.ReactNode
  headerNotification?: React.ReactNode
  mobileActions?: React.ReactNode
  mobileLeading?: React.ReactNode
  searchChinese?: boolean
  showBack?: boolean | UrlObject | string
  showSearch?: boolean
  showAvatar?: boolean
  style?: React.CSSProperties
}

const Layout: React.FunctionComponent<Props> = ({
  children,
  title,
  noContainer,
  fullScreen,
  showBack,
  tool,
  headerActions,
  headerNotification,
  mobileActions,
  mobileLeading,
  searchChinese,
  showAvatar,
  showSearch,
  style,
}) => {
  const classes = useStyles()
  const [t] = useTranslation()
  const router = useRouter()
  const wide = useMediaQuery('(min-width:768px)')
  const isSettings = router.pathname.startsWith('/settings') || router.pathname === '/about'
  const isBrowse = [
    '/',
    '/index',
    '/result',
    '/search',
    '/tags',
    '/tagresult',
    '/downloads',
    '/watched',
    '/popular',
    '/favorites',
    '/histories',
  ].includes(router.pathname)
  const chrome = (
    <MobileChrome
              searchChinese={searchChinese}
              leading={mobileLeading}
              notification={headerNotification}
              back={
                showBack ? (
                  <BubbleReveal>
                    <IconButton
                      data-bubble-secondary
                      aria-label={t('Back')}
                      onClick={() =>
                        typeof showBack === 'boolean'
                          ? router.back()
                          : router.replace(showBack, undefined, {
                              locale: router.locale,
                            })
                      }
                      sx={(theme) => ({
                        ...bubbleButton(theme),
                        marginRight: 'auto',
                      })}
                    >
                      <ArrowBackIcon />
                    </IconButton>
                  </BubbleReveal>
                ) : undefined
              }
              actions={
                <>
                  {[
                    '/',
                    '/index',
                    '/result',
                    '/search',
                    '/watched',
                    '/popular',
                    '/favorites',
                    '/histories',
                  ].includes(router.pathname) && <GalleryFilterButton />}
                  {mobileActions}
                  {headerActions}
                  {tool}
                </>
              }
            />
  )
  if (wide && (isBrowse || isSettings) && (!fullScreen || isSettings))
    return (
      <>
        <Head>
          <title>{title ? title + ' - EhentaiView' : 'EhentaiView'}</title>
        </Head>
        <DesktopBrowseLayout chrome={chrome} settings={isSettings} settingsTitle={title} settingsContent={isSettings && router.pathname !== "/settings" ? children : undefined}>
          <Box sx={isSettings ? (theme) => ({
            '& .MuiList-root': { ...listSurface(theme), overflow: 'hidden', marginBottom: 2 },
            '& .MuiListItem-root': { minHeight: 52 },
            '& .MuiListItemText-primary': { fontWeight: 400 },
            '& .MuiListItemIcon-root': { color: theme.palette.text.secondary },
          }) : undefined} style={style}>{isSettings && router.pathname !== "/settings" ? <SettingsMenu /> : children}</Box>
        </DesktopBrowseLayout>
      </>
    )
  return (
    <>
      <Head>
        <title>{title ? title + ' - EhentaiView' : 'EhentaiView'}</title>
      </Head>
      {!wide ? (
        <>
          {router.pathname !== '/[gid]/[token]' && chrome}
          {router.pathname === '/[gid]/[token]' && fullScreen && showBack && (
            <BubbleReveal>
              <IconButton
                aria-label={t('Back')}
                onClick={() =>
                  typeof showBack === 'boolean'
                    ? router.back()
                    : router.replace(showBack, undefined, {
                        locale: router.locale,
                      })
                }
                sx={(theme) => ({
                  ...bubbleButton(theme),
                  position: 'fixed',
                  top: 'calc(env(safe-area-inset-top, 0px) + 10px)',
                  left: 12,
                  zIndex: theme.zIndex.appBar,
                })}
              >
                <ArrowBackIcon />
              </IconButton>
            </BubbleReveal>
          )}
        </>
      ) : (
        <AppBar position="sticky" elevation={1}>
          <Toolbar className={classes.toolbar}>
            {showBack && (
              <IconButton
                color="inherit"
                aria-label={t('Back')}
                edge="start"
                onClick={() =>
                  typeof showBack === 'boolean'
                    ? router.back()
                    : router.replace(showBack, undefined, {
                        locale: router.locale,
                      })
                }
                size="large"
              >
                <ArrowBackIcon />
              </IconButton>
            )}
            <Typography
              variant="h6"
              className={classes.title}
              noWrap
              aria-hidden={!wide && (isBrowse || isSettings) ? true : undefined}
            >
              {!wide && (isBrowse || isSettings) ? null : title || 'EhentaiView'}
            </Typography>
            <Hidden lgDown>
              {MENU.map((o) => (
                <Tooltip key={o.title} title={t(o.title) as string}>
                  <Link href={o.link} naked>
                    <IconButton
                      color="inherit"
                      size="large"
                      aria-label={t(o.title)}
                      aria-current={
                        router.pathname === o.link ? 'page' : undefined
                      }
                      className={clsx(classes.navButton, {
                        [classes.navActive]: router.pathname === o.link,
                      })}
                    >
                      {o.icon}
                    </IconButton>
                  </Link>
                </Tooltip>
              ))}
            </Hidden>

            {[
              '/',
              '/index',
              '/result',
              '/watched',
              '/popular',
              '/favorites',
              '/histories',
            ].includes(router.pathname) && <GalleryFilterButton />}
            {showSearch && wide && (
              <Tooltip title={t('Search') as string}>
                <Link href={'/search'} naked>
                  <IconButton
                    size="large"
                    aria-label={t('Search')}
                    color="inherit"
                  >
                    <SearchIcon />
                  </IconButton>
                </Link>
              </Tooltip>
            )}
            {headerActions}
            {showAvatar && wide && (
              <Tooltip title={t(SettingsMenuInfo.title) as string}>
                <Link href={SettingsMenuInfo.link} naked>
                  <IconButton
                    edge={tool ? undefined : 'end'}
                    size="large"
                    aria-label={t('Settings')}
                  >
                    <Avatar
                      src="/ehentaiview/static/panda.png"
                      classes={{ root: classes.avatarSize }}
                    />
                  </IconButton>
                </Link>
              </Tooltip>
            )}
            {tool}
          </Toolbar>
        </AppBar>
      )}

      <Box
        sx={isSettings ? (theme) => ({
          paddingInline: { xs: '12px', md: '24px' },
          paddingBottom: 'max(16px, env(safe-area-inset-bottom, 0px))',
          '& .MuiList-root': { ...listSurface(theme), overflow: 'hidden', marginBottom: 2 },
          '& .MuiListItem-root': { minHeight: 52 },
          '& .MuiListItemText-primary': { fontWeight: 400 },
          '& .MuiListItemIcon-root': { color: theme.palette.text.secondary },
        }) : undefined}
        className={clsx({
          [classes.fullScreen]: fullScreen,
        })}
        style={
          !wide && (isBrowse || isSettings)
            ? { paddingTop: 'calc(env(safe-area-inset-top, 0px) + 72px)' }
            : undefined
        }
      >
        {noContainer ? (
          children
        ) : (
          <Container
            maxWidth="lg"
            className={classes.content}
            style={{ minHeight: '100%', ...style }}
          >
            <>{children}</>
          </Container>
        )}
      </Box>
    </>
  )
}
// @ts-ignore
// eslint-disable-next-line
function Copyright() {
  return (
    <List dense>
      <a href={process.env.AUTHOR_URL} target="_blank" rel="noreferrer">
        <ListItem button>
          <ListItemText
            primaryTypographyProps={{
              variant: 'subtitle2',
              color: 'textSecondary',
            }}
            primary={`Copyright @${new Date().getFullYear()} ${
              process.env.AUTHOR_NAME
            }`}
            secondary={'Ver.' + process.env.VERSION}
          />
        </ListItem>
      </a>
    </List>
  )
}
const LayoutWithChrome: React.FC<Props> = (props) => <BubbleChromeProvider><Layout {...props} /></BubbleChromeProvider>
export default LayoutWithChrome

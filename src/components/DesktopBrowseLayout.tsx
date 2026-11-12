import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Avatar,
  Alert,
  Box,
  Button,
  Divider,
  IconButton,
  InputBase,
  Tooltip,
  Typography,
} from '@mui/material'
import { alpha, Theme } from '@mui/material/styles'
import createStyles from '@mui/styles/createStyles'
import makeStyles from '@mui/styles/makeStyles'
import { Search as SearchIcon } from '@/components/StrokeIcons'
import { Close as CloseRounded } from '@/components/StrokeIcons'
import { Top as VerticalAlignTopRounded } from '@/components/StrokeIcons'
import { useRouter } from 'next/router'
import { useTranslation } from 'next-i18next'
import { profileId } from '@/utils/viewerProfile'
import { SplitBrowseContext, SelectedGallery } from '@/context/SplitBrowse'
import useSearchHistory from '@/hooks/useSearchHistory'
import SearchHistoryList from './SearchHistoryList'
import GalleryList from './GalleryList'
import GalleryDetailContent from './GalleryDetailContent'
import GalleryFilterButton from './GalleryFilterButton'
import Link from './Link'
import ChineseFilterButton from './ChineseFilterButton'
import { bubbleButton } from './mobileGlass'
import { withChinese } from '@/utils/searchQuery'
const useStyles = makeStyles((theme: Theme) =>
  createStyles({
    shell: {
      position: 'fixed',
      inset: 0,
      display: 'grid',
      gridTemplateColumns: '64px clamp(260px, 30vw, 400px) minmax(0, 1fr)',
      background: theme.palette.background.default,
      minHeight: 0,
    },
    rail: {
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: 6,
      padding: '12px 6px',
      overflowY: 'auto',
      background: theme.palette.background.default,
      borderRight: `1px solid ${theme.palette.divider}`,
      '& .MuiIconButton-root': {
        width: 44,
        height: 44,
        margin: 0,
        padding: 10,
        flexShrink: 0,
        alignSelf: 'center',
      },
      '& > a': {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: 44,
        flexShrink: 0,
      },
      '& .MuiAvatar-root': { width: 28, height: 28 },
    },
    active: {
      background: alpha(theme.palette.primary.main, 0.12),
      color: theme.palette.primary.main,
    },
    list: {
      display: 'flex',
      flexDirection: 'column',
      minHeight: 0,
      minWidth: 0,
      borderRight: `1px solid ${theme.palette.divider}`,
      background: theme.palette.background.default,
    },
    listHeader: {
      minHeight: 48,
      padding: '10px 14px',
      borderBottom: `1px solid ${theme.palette.divider}`,
      display: 'flex',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 6,
    },
    listContent: {
      position: 'relative',
      flex: 1,
      minHeight: 0,
      display: 'flex',
      flexDirection: 'column',
    },
    searchHistory: {
      position: 'absolute',
      inset: 0,
      zIndex: 2,
      overflowY: 'auto',
      background: theme.palette.background.default,
    },
    searchForm: {
      display: 'flex',
      alignItems: 'center',
      gap: 2,
      width: '100%',
      maxWidth: 420,
      minWidth: 0,
      '& .MuiInputBase-root': { minWidth: 0, flex: 1, fontSize: 14 },
    },
    scroll: {
      flex: 1,
      minHeight: 0,
      overflowY: 'auto',
      overflowX: 'hidden',
      overscrollBehavior: 'contain',
      scrollbarGutter: 'stable',
      overflowAnchor: 'none',
    },
    listFooter: {
      flexShrink: 0,
      padding: '6px 10px',
      display: 'flex',
      justifyContent: 'flex-end',
      borderTop: `1px solid ${theme.palette.divider}`,
    },
    detail: {
      minWidth: 0,
      minHeight: 0,
      overflowY: 'auto',
      overscrollBehavior: 'contain',
      scrollbarGutter: 'stable',
    },
    detailHeader: {
      display: 'flex',
      gap: 12,
      alignItems: 'center',
      padding: '10px 20px',
      background: theme.palette.background.default,
      borderBottom: `1px solid ${theme.palette.divider}`,
    },
    detailBody: {
      padding: '16px clamp(12px, 2vw, 32px)',
      maxWidth: 1120,
      margin: '0 auto',
    },
    empty: {
      height: '100%',
      display: 'grid',
      placeItems: 'center',
      color: theme.palette.text.secondary,
    },
  })
)
interface Props {
  title?: string
  menu: { title: string; icon: React.ReactNode; link: string }[]
  tool?: React.ReactNode
  headerActions?: React.ReactNode
}
const DesktopBrowseLayout: React.FC<Props> = ({
  children,
  title,
  menu,
  tool,
  headerActions,
}) => {
  const classes = useStyles()
  const router = useRouter()
  const [t] = useTranslation()
  const searchHistory = useSearchHistory()
  const searchOpen = router.pathname === '/search'
  const [showHistory, setShowHistory] = useState(router.pathname === '/search')
  const [query, setQuery] = useState('')
  const [chinese, setChinese] = useState(true)
  const [searchTerm, setSearchTerm] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const [searchLoaded, setSearchLoaded] = useState('')
  const searchRequest = useRef(0)
  const [selected, setSelected] = useState<SelectedGallery>()
  const listRef = useRef<HTMLDivElement>(null)
  const topCallback = useRef<(() => void) | null>(null)
  const selectionKey = `split-selection:${profileId()}:${router.asPath}`
  const transientSelection = ['/search', '/result', '/tags', '/tagresult'].includes(
    router.pathname
  )
  useEffect(() => {
    setSelected(undefined)
    if (transientSelection) {
      try {
        sessionStorage.removeItem(selectionKey)
      } catch (_) {}
      return
    }
    try {
      const saved = JSON.parse(sessionStorage.getItem(selectionKey) || 'null')
      if (saved && /^\d+$/.test(saved.gid) && /^[a-z0-9]+$/i.test(saved.token))
        setSelected(saved)
    } catch (_) {}
  }, [selectionKey, transientSelection])
  useEffect(() => {
    searchRequest.current++
    setQuery('')
    setSearchTerm(null)
    setShowHistory(searchOpen)
    if (searchOpen) {
      try {
        const saved = JSON.parse(
          sessionStorage.getItem('search:' + selectionKey) || 'null'
        )
        setChinese(saved?.chinese ?? true)
        setQuery(saved?.query || '')
        setSearchTerm(saved?.term ?? null)
        setShowHistory(!saved?.term)
      } catch (_) {}
      void searchHistory.refresh()
    }
    setSearchLoaded(selectionKey)
  }, [selectionKey, searchOpen])
  useEffect(() => {
    const cancel = () => {
      searchRequest.current++
    }
    router.events.on('routeChangeStart', cancel)
    return () => {
      router.events.off('routeChangeStart', cancel)
    }
  }, [router.events])
  useEffect(() => {
    if (searchOpen && searchLoaded === selectionKey)
      try {
        sessionStorage.setItem(
          'search:' + selectionKey,
          JSON.stringify({ query, term: searchTerm, chinese })
        )
      } catch (_) {}
  }, [searchLoaded, selectionKey, query, searchTerm, searchOpen, chinese])
  useEffect(() => {
    if (searchOpen) inputRef.current?.focus()
  }, [searchOpen])
  useEffect(() => {
    const element = listRef.current
    if (searchOpen && showHistory) element?.setAttribute('inert', '')
    else element?.removeAttribute('inert')
    return () => element?.removeAttribute('inert')
  }, [searchOpen, showHistory])
  const open = useCallback(
    (gallery: SelectedGallery) => {
      setSelected(gallery)
      if (transientSelection) return
      try {
        sessionStorage.setItem(selectionKey, JSON.stringify(gallery))
      } catch (_) {}
    },
    [selectionKey, transientSelection]
  )
  useEffect(() => {
    if (transientSelection) setSelected(undefined)
  }, [searchTerm, chinese, transientSelection, selectionKey])
  const search = async (value: string) => {
    const text = value.trim()
    if (!text) {
      searchRequest.current++
      setQuery('')
      setSearchTerm(null)
      setShowHistory(true)
      return
    }
    const request = ++searchRequest.current
    setQuery(text)
    setShowHistory(false)
    try {
      await searchHistory.add(text)
    } catch (_) {}
    if (request !== searchRequest.current) return
    const gallery = text.match(
      /^https?:\/\/(?:e-hentai|exhentai)\.org\/g\/(\d+)\/([a-z0-9]+)/i
    )
    if (gallery) {
      open({ gid: gallery[1], token: gallery[2], title: text })
      return
    }
    setSearchTerm(text)
  }
  const registerTop = useCallback((callback: () => void) => {
    topCallback.current = callback
    return () => {
      if (topCallback.current === callback) topCallback.current = null
    }
  }, [])
  const context = useMemo(
    () => ({ selected, open, registerTop }),
    [selected, open, registerTop]
  )
  return (
    <SplitBrowseContext.Provider value={context}>
      <div className={classes.shell}>
        <nav className={classes.rail} aria-label="主导航">
          <Typography variant="caption" sx={{ fontWeight: 800, py: 1 }}>
            EH
          </Typography>
          {[
            ...menu,
            { title: 'Search', icon: <SearchIcon />, link: '/search' },
          ].map((item) => (
            <Tooltip
              key={item.link}
              title={t(item.title) as string}
              placement="right"
            >
              <Link naked href={item.link}>
                <IconButton
                  aria-label={t(item.title)}
                  aria-current={
                    (router.pathname === item.link || (item.link === '/tags' && router.pathname === '/tagresult')) ? 'page' : undefined
                  }
                  className={
                    (router.pathname === item.link || (item.link === '/tags' && router.pathname === '/tagresult')) ? classes.active : undefined
                  }
                >
                  {item.icon}
                </IconButton>
              </Link>
            </Tooltip>
          ))}
          <Divider flexItem sx={{ my: 1 }} />
          {router.pathname !== '/downloads' && <GalleryFilterButton />}
          {tool}
          <Box sx={{ flex: 1 }} />
          <Tooltip title={t('Settings') as string} placement="right">
            <Link naked href="/settings">
              <IconButton aria-label={t('Settings')}>
                <Avatar src="/ehentaiview/static/panda.png" />
              </IconButton>
            </Link>
          </Tooltip>
        </nav>
        <section className={classes.list} aria-label="作品列表">
          <div className={classes.listHeader}>
            {searchOpen ? (
              <form
                className={classes.searchForm}
                onSubmit={(event) => {
                  event.preventDefault()
                  void search(query)
                }}
              >
                <InputBase
                  inputRef={inputRef}
                  value={query}
                  placeholder="检索作品…"
                  onChange={(event) => {
                    setQuery(event.target.value)
                    setShowHistory(true)
                  }}
                  onFocus={() => setShowHistory(true)}
                  inputProps={{
                    maxLength: 2000,
                    'aria-label': '检索作品',
                    autoCorrect: 'off',
                    autoCapitalize: 'off',
                    spellCheck: false,
                  }}
                />
                <IconButton type="submit" size="small" aria-label="执行检索">
                  <SearchIcon fontSize="small" />
                </IconButton>
                <IconButton
                  size="small"
                  aria-label="清空检索"
                  onClick={() => {
                    searchRequest.current++
                    setShowHistory(true)
                    setSearchTerm(null)
                    setQuery('')
                  }}
                >
                  <CloseRounded fontSize="small" />
                </IconButton>
              </form>
            ) : (
              <Typography variant="subtitle2" noWrap>
                {title || t('FrontPage')}
              </Typography>
            )}
            {searchOpen && (
              <ChineseFilterButton selected={chinese} onChange={setChinese} />
            )}
            {headerActions && (
              <Box sx={{ ml: 'auto', flexShrink: 0 }}>{headerActions}</Box>
            )}
          </div>
          <div className={classes.listContent}>
            {searchHistory.error && !(searchOpen && showHistory) && (
              <Alert severity="warning">{searchHistory.error}</Alert>
            )}
            <div ref={listRef} className={classes.scroll} data-gallery-scroll>
              {searchOpen && searchTerm !== null ? (
                <GalleryList
                  key={'search:' + withChinese(searchTerm, chinese)}
                  mode="index"
                  f_search={withChinese(searchTerm, chinese)}
                />
              ) : (
                children
              )}
            </div>
            {searchOpen && showHistory && (
              <div className={classes.searchHistory}>
                <SearchHistoryList
                  searches={searchHistory.searches}
                  ready={searchHistory.ready}
                  error={searchHistory.error}
                  onSearch={(value) => void search(value)}
                  onRemove={(value) => void searchHistory.remove(value)}
                />
                {searchTerm !== null && (
                  <Button fullWidth onClick={() => setShowHistory(false)}>
                    返回检索结果
                  </Button>
                )}
              </div>
            )}
          </div>
          <div className={classes.listFooter}>
            <IconButton
              aria-label="返回顶部"
              sx={bubbleButton}
              onClick={() =>
                topCallback.current
                  ? topCallback.current()
                  : listRef.current?.scrollTo({ top: 0 })
              }
            >
              <VerticalAlignTopRounded />
            </IconButton>
          </div>
        </section>
        <main
          className={classes.detail}
          key={selected ? `${selected.gid}/${selected.token}` : 'empty'}
          aria-label="作品详情"
          data-detail-scroll
        >
          {selected ? (
            <>
              <div className={classes.detailHeader}>
                <Typography
                  variant="subtitle2"
                  sx={{ flex: 1, minWidth: 0 }}
                  noWrap
                >
                  {selected.title}
                </Typography>
                <IconButton
                  aria-label="关闭详情"
                  size="small"
                  onClick={() => {
                    setSelected(undefined)
                    try {
                      sessionStorage.removeItem(selectionKey)
                    } catch (_) {}
                  }}
                >
                  <CloseRounded />
                </IconButton>
              </div>
              <div className={classes.detailBody}>
                <GalleryDetailContent
                  url={`/${selected.gid}/${selected.token}`}
                />
              </div>
            </>
          ) : (
            <div className={classes.empty}>
              <Typography variant="body2">选择左侧作品查看详情</Typography>
            </div>
          )}
        </main>
      </div>
    </SplitBrowseContext.Provider>
  )
}
export default DesktopBrowseLayout

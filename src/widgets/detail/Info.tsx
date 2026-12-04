import { useSplitBrowse } from '@/context/SplitBrowse'
import { ehentaiGalleryUrl } from '../../../shared/ehentaiLinks'
import BubbleReveal from '@/components/BubbleReveal'
import FloatingBubbleBar from '@/components/FloatingBubbleBar'
import { Back as ArrowBackIcon, Book, Star, Heart, Calendar, Chevron, Close } from '@/components/StrokeIcons'
import GlassMenu from '@/components/GlassMenu'
import { bubbleToolbar, bubbleButton, detailSurface, bubbleEase } from '@/components/mobileGlass'
import { useDetailPane } from '@/context/DetailPane'
import ColorChip from '@/components/ColorChip'
import Link from '@/components/Link'
import LoadMedia from '@/components/LoadMedia'
import SelectTypography from '@/components/SelectTypography'
import useComicReadPageHistory from '@/hooks/useComicReadPageHistory'
import { IndexListItemPorps, tagListItemProps } from '@/interface/gallery'
import { Button, ButtonBase, Box, useMediaQuery, Card, Divider, IconButton, ListItemIcon, ListItemText, MenuItem, Typography } from '@mui/material'
import { InfoOutlined as InfoOutlinedIcon } from '@/components/StrokeIcons'
import { MoreVert as MoreVertIcon } from '@/components/StrokeIcons'
import { OpenInNew as OpenInNewIcon } from '@/components/StrokeIcons'
import { PageviewOutlined as PageviewIcon } from '@/components/StrokeIcons'
import dayjs from 'dayjs'
import { isNil } from 'lodash-es'
import { useTranslation } from 'next-i18next'
import { useRouter } from 'next/router'
import React, { useEffect, useState } from 'react'
import FavIconButton from './FavIconButton'
import { MoreInfo } from './InfoCard'
import TagList from './TagList'
import DownloadButton from './DownloadButton'
import TorrentIconButton from './TorrentIconButton'
interface InfoProps { info: IndexListItemPorps; tagList: tagListItemProps[] }
const MobileInfo: React.FC<InfoProps> = ({ info, tagList }) => {
  const pane = useDetailPane()
  const smallScreen = useMediaQuery('(max-width:767px)')
  const split = useSplitBrowse()
  const floating = (smallScreen && !pane) || Boolean(pane && split)
  const [keyboardMenu, setKeyboardMenu] = useState(false)
  const [tagsOpen, setTagsOpen] = useState(false)
  const router = useRouter()
  const [departing, setDeparting] = useState(false)
  useEffect(() => {
    const leave = () => { setDeparting(true); setAnchorEl(null) }
    const complete = () => setDeparting(false)
    router.events.on('routeChangeStart', leave)
    router.events.on('routeChangeComplete', complete)
    router.events.on('routeChangeError', complete)
    return () => {
      router.events.off('routeChangeStart', leave)
      router.events.off('routeChangeComplete', complete)
      router.events.off('routeChangeError', complete)
    }
  }, [router.events])
  const [t] = useTranslation()
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null)
  const [latestReadPage] = useComicReadPageHistory(
    `/${info.gid}/${info.token}/read`
  )

  const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    setKeyboardMenu(event.detail === 0)
    setAnchorEl(event.currentTarget)
  }

  const handleClose = () => {
    setAnchorEl(null)
  }

  const handleSimilar = () => {
    // Remove bracketed title metadata before searching for related galleries.
    const re = /(\([^()]*\))|(\[[^\[\]]*\])|(【[^【】]*】)/g
    const f_search = info.title.replace(re, '').trim()
    router.push('/result?f_search=' + encodeURIComponent(f_search))
  }

  const actions = (
    <>
      {!floating && <TorrentIconButton info={info} />}
      <DownloadButton info={info} />
      <FavIconButton info={info} />
      {floating ? (
        <IconButton
          aria-label={`${t('Read')}${
            isNil(latestReadPage) ? '' : ` ${latestReadPage + 1}p`
          }`}
          color="primary"
          onClick={() => {
            router.push(
              latestReadPage
                ? `/[gid]/[token]/read?current=${latestReadPage}`
                : '/[gid]/[token]/read',
              latestReadPage
                ? `/${info.gid}/${info.token}/read?current=${latestReadPage}`
                : `/${info.gid}/${info.token}/read`,
              { scroll: false }
            )
          }}
        >
          <Book />
        </IconButton>
      ) : (
        <Button
          disableElevation
          color="primary"
          variant="contained"

          onClick={() => {
            router.push(
              latestReadPage
                ? `/[gid]/[token]/read?current=${latestReadPage}`
                : '/[gid]/[token]/read',
              latestReadPage
                ? `/${info.gid}/${info.token}/read?current=${latestReadPage}`
                : `/${info.gid}/${info.token}/read`,
              { scroll: false }
            )
          }}
        >
          {`${t('Read')}${
            isNil(latestReadPage) ? '' : ` ${latestReadPage + 1}p`
          }`}
        </Button>
      )}
      <IconButton
        onClick={handleClick}
        aria-label={t('More')}
        id="detail-more-trigger"
        aria-controls={anchorEl ? 'action-menu' : undefined}
        aria-expanded={Boolean(anchorEl)}
        aria-haspopup="true"
        size="large"
      >
        <MoreVertIcon />
      </IconButton>
      <GlassMenu
        anchorEl={anchorEl}
        id="action-menu"
        labelledBy="detail-more-trigger"
        keyboard={keyboardMenu}
        onClose={handleClose}
      >
        <MenuItem
          onClick={() => {
            handleClose()
            if (pane) {
              pane.setPanel('info')
              return
            }
            void router.push(
              '/[gid]/[token]?showPage=info',
              `/${info.gid}/${info.token}?showPage=info`
            )
          }}
        >
          <ListItemIcon>
            <InfoOutlinedIcon />
          </ListItemIcon>
          <ListItemText primary={t('G.GalleryInfo') as string} />
        </MenuItem>
        <MenuItem
          onClick={() => {
            handleClose()
            handleSimilar()
          }}
        >
          <ListItemIcon color="primary">
            <PageviewIcon />
          </ListItemIcon>
          <ListItemText primary={t('Similar') as string} />
        </MenuItem>
        <MenuItem
          component="a"
          href={ehentaiGalleryUrl(info.gid, info.token)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={handleClose}
        >
          <ListItemIcon color="primary">
            <OpenInNewIcon />
          </ListItemIcon>
          <ListItemText primary={t('OpenEH') as string} />
        </MenuItem>
      </GlassMenu>
    </>
  )
  return (
    <>
      {floating && !departing && (Boolean(pane && split) || (router.pathname === '/[gid]/[token]' && String(router.query.gid) === String(info.gid) && String(router.query.token) === String(info.token))) && (
        <>
          <FloatingBubbleBar locked={Boolean(anchorEl)}>
            <BubbleReveal>
              <IconButton
                data-bubble-secondary
                aria-label={pane && split ? '关闭详情' : t('Back')}
                onClick={() => pane && split ? split.close() : router.back()}
                sx={(theme) => ({
                  ...bubbleButton(theme),
                  marginRight: 'auto',
                })}
              >
                {pane && split ? <Close /> : <ArrowBackIcon />}
              </IconButton>
            </BubbleReveal>
            <Box
              data-bubble-primary
              role="toolbar"
              aria-label="作品操作"
              sx={(theme) => ({
                ...bubbleToolbar(theme),
                opacity: anchorEl ? 0 : 1,
                pointerEvents: anchorEl ? 'none' : 'auto',
                '& > span': { display: 'inline-flex' },
              })}
            >
              {actions}
            </Box>
          </FloatingBubbleBar>
        </>
      )}
      <Card sx={theme => ({ ...detailSurface(theme), p: { xs: '12px', sm: '20px' }, mb: 2 })}>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(96px, 30%) minmax(0, 1fr)', gap: '14px' }}>
          <LoadMedia objectFit="contain" src={info.thumb} sx={{ width: '100%', aspectRatio: '0.72', borderRadius: '18px', overflow: 'hidden', bgcolor: 'var(--ui-cover-surface)', border: '1px solid', borderColor: 'divider', '& img': { height: '100%', objectFit: 'contain', objectPosition: 'center' } }} />
          <Box sx={{ minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '8px' }}>
            <Typography sx={{ fontSize: 11, lineHeight: 1.2, color: 'text.disabled', fontVariantNumeric: 'tabular-nums', m: 0 }}>#{info.gid}</Typography>
            <SelectTypography sx={{ fontSize: { xs: 15, sm: 18 }, fontWeight: 500, lineHeight: 1.5, overflowWrap: 'anywhere', m: 0 }}>
              {info.title_jpn || info.title}
            </SelectTypography>
            <Link color="inherit" href={{ pathname: '/tagresult', query: { tag: `uploader:${info.uploader}` } }}>
              <Typography sx={{ color: 'text.secondary', fontSize: 13, lineHeight: 1.5, overflowWrap: 'anywhere', m: 0 }}>{info.uploader}</Typography>
            </Link>
            <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap', color: 'text.disabled', fontSize: 13 }}>
              <ColorChip label={info.category} size="small" />
            </Box>
          </Box>
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', columnGap: '8px', mt: 2, mb: 2, color: 'text.secondary', fontSize: 12, lineHeight: '18px', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', '& > span': { display: 'inline-flex', alignItems: 'center', gap: '4px', minWidth: 0 }, '& svg': { width: 14, height: 14, fontSize: 14, flexShrink: 0 }, '@media(max-width:359px)': { fontSize: 11, columnGap: '6px', '& .detail-date-icon': { display: 'none' } } }}>
          <Box component="span" sx={{ fontWeight: 500, color: 'text.primary' }} aria-label={`评分 ${info.rating}`}><Star />{info.rating}</Box>
          <span aria-label={`收藏 ${info.favcount}`}><Heart />{info.favcount}</span>
          <span><Book />{info.filecount}P</span>
          <Box component="span" sx={{ marginLeft: 'auto', color: 'text.disabled' }}>
            <Calendar className="detail-date-icon" /><time dateTime={dayjs(info.posted).toISOString()}>{dayjs(info.posted).format('YYYY-MM-DD HH:mm')}</time>
          </Box>
        </Box>
        {!floating && <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 1, mb: 2 }}>{actions}</Box>}
        <MoreInfo record={info} hideTrigger />
        <Divider />
        <ButtonBase onClick={() => setTagsOpen(value => !value)} aria-expanded={tagsOpen} aria-controls="detail-tags"
          sx={{ width: '100%', minHeight: 48, display: 'flex', justifyContent: 'space-between', textAlign: 'left', mt: 1, mb: '12px', py: 0 }}>
          <Typography sx={{ fontSize: 18, fontWeight: 500 }}>标签</Typography>
          <Chevron sx={{ color: 'text.disabled', transform: tagsOpen ? 'rotate(180deg)' : 'none', transition: `transform 180ms ${bubbleEase}` }} />
        </ButtonBase>
        <Box id="detail-tags"><TagList tagList={tagsOpen ? tagList : tagList.slice(0, 3)} /></Box>
      </Card>
    </>
  )
}
export default MobileInfo

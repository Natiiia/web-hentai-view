import { Star } from './StrokeIcons'
import RatingScore from './RatingScore'
import { useSplitBrowse } from '@/context/SplitBrowse'
import { useRememberGallery } from '@/context/ReadingHistory'
import Link from '@/components/Link'
import ProxyImg from '@/components/ProxyImg'
import GalleryCategoryBadge from './GalleryCategoryBadge'
import { IndexListItemPorps } from '@/interface/gallery'
import { GALLERY_ROW_HEIGHT } from '@/utils/galleryListCache'
import { Theme } from '@mui/material/styles'
import createStyles from '@mui/styles/createStyles'
import makeStyles from '@mui/styles/makeStyles'
import { ChevronRightRounded as ChevronRightRounded } from '@/components/StrokeIcons'
import dayjs from 'dayjs'
import React, { memo } from 'react'

export const useGalleryRowStyles = makeStyles((theme: Theme) =>
  createStyles({
    item: { height: GALLERY_ROW_HEIGHT, margin: 0, minWidth: 0 },
    row: {
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      width: '100%',
      height: GALLERY_ROW_HEIGHT,
      boxSizing: 'border-box',
      padding: '12px 14px',
      color: theme.palette.text.primary,
      borderBottom: `1px solid ${theme.palette.divider}`,
      background: 'transparent',
      textDecoration: 'none',
      touchAction: 'manipulation',
      '&:active': { background: theme.palette.action.selected },
      '&:focus-visible': {
        outline: `2px solid ${theme.palette.primary.main}`,
        outlineOffset: -2,
      },
      '@media (hover: hover)': {
        '&:hover': { background: theme.palette.action.hover },
      },
    },
    image: {
      display: 'block',
      flex: '0 0 62px',
      width: 62,
      height: 86,
      objectFit: 'contain',
      objectPosition: 'center',
      borderRadius: 14,
      background: 'var(--ui-cover-surface)',
    },
    body: {
      flex: 1,
      minWidth: 0,
      height: 86,
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'center',
      gap: 6,
    },
    title: {
      fontSize: 13,
      fontWeight: 500,
      lineHeight: '17px',
      margin: 0,
      display: '-webkit-box',
      WebkitLineClamp: 2,
      WebkitBoxOrient: 'vertical',
      overflow: 'hidden',
      overflowWrap: 'anywhere',
    },
    meta: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      minHeight: 16,
      fontSize: 11,
      lineHeight: '16px',
      color: theme.palette.text.secondary,
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      '& > span': {
        display: 'inline-flex',
        alignItems: 'center',
        height: 16,
        lineHeight: '16px',
        gap: '3px !important',
        flexShrink: 0,
      },
      '& [data-ui-tone="rating"]': { display: 'block', lineHeight: '16px' },
      '& svg': { display: 'block', width: 11, height: 11, fontSize: 11, flexShrink: 0, alignSelf: 'center' },
    },
    secondary: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      fontSize: 10,
      lineHeight: '13px',
      color: theme.palette.text.secondary,
    },
    subtitle: {
      flex: 1,
      minWidth: 0,
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
    },
    date: { flexShrink: 0 },
    arrow: {
      flex: '0 0 16px',
      width: 16,
      height: 16,
      color: theme.palette.text.disabled,
      alignSelf: 'flex-start',
      marginTop: 2,
    },
    placeholder: {
      height: GALLERY_ROW_HEIGHT,
      boxSizing: 'border-box',
      padding: '12px 14px',
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      borderBottom: `1px solid ${theme.palette.divider}`,
      '& > span': {
        width: 62,
        height: 86,
        borderRadius: 14,
        background: theme.palette.action.hover,
      },
      '& > div': { flex: 1 },
      '& i': {
        display: 'block',
        width: '78%',
        height: 10,
        margin: '8px 0',
        borderRadius: 4,
        background: theme.palette.action.hover,
      },
      '& i:last-child': { width: '45%' },
    },
  })
)

export const LoadingCard = () => {
  const classes = useGalleryRowStyles()
  return (
    <div className={classes.placeholder} aria-hidden="true">
      <span />
      <div>
        <i />
        <i />
        <i />
      </div>
    </div>
  )
}

interface GalleryCardProps {
  record: IndexListItemPorps
  showTags?: boolean
  onOpen?: (gid: string) => void
  position?: number
}

const GalleryCard = memo(
  ({ record, showTags = false, onOpen, position }: GalleryCardProps) => {
    const split = useSplitBrowse()
    const remember = useRememberGallery()
    const classes = useGalleryRowStyles()
    const tags = showTags
      ? record.tags
          ?.filter(tag => !/^(?:language:)?translated$/i.test(tag.tagName.trim()))
          .slice(0, 3)
          .map((tag) => tag.tagName)
          .join(' · ')
      : ''
    return (
      <article
        className={classes.item}
        role="listitem"
        aria-posinset={position}
        aria-setsize={-1}
      >
        <Link
          naked
          prefetch={false}
          href="/[gid]/[token]"
          as={`/${record.gid}/${record.token}`}
          className={classes.row}
          aria-current={
            split?.selected?.gid === String(record.gid) ? 'true' : undefined
          }
          style={
            split?.selected?.gid === String(record.gid)
              ? {
                  background: 'var(--ui-selected-surface, rgba(119, 99, 211, 0.10))',
                  boxShadow: 'inset 3px 0 #7964cf',
                }
              : undefined
          }
          onClick={(event) => {
            onOpen?.(String(record.gid))
            remember(record)
            if (
              split &&
              !event.ctrlKey &&
              !event.metaKey &&
              !event.shiftKey &&
              !event.altKey &&
              event.button === 0
            ) {
              event.preventDefault()
              split.open({
                gid: String(record.gid),
                token: record.token,
                title: record.title,
              })
            }
          }}
        >
          <ProxyImg
            className={classes.image}
            src={record.thumb || '/ehentaiview/static/transparent.png'}
            alt=""
            width={62}
            height={86}
            loading="lazy"
            decoding="async"
            onError={(event) => {
              const image = event.currentTarget
              image.onerror = null
              if (!image.src.endsWith('/ehentaiview/static/transparent.png'))
                image.src = '/ehentaiview/static/transparent.png'
            }}
          />
          <div className={classes.body}>
            <h2 className={classes.title} title={record.title}>
              {record.title}
            </h2>
            <div className={classes.meta}>
              <GalleryCategoryBadge category={record.category} />
              <span>
                {record.filecount}P
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                <Star sx={{ fontSize: 11, width: 11, height: 11 }} /><RatingScore value={record.rating} />
              </span>
            </div>
            <div className={classes.secondary}>
              <span className={classes.subtitle}>
                {tags || record.uploader || ''}
              </span>
              <time
                className={classes.date}
                title={dayjs(record.posted).format('YYYY-MM-DD HH:mm')}
              >
                {dayjs(record.posted).format('MM-DD HH:mm')}
              </time>
            </div>
          </div>
          <ChevronRightRounded className={classes.arrow} />
        </Link>
      </article>
    )
  }
)
GalleryCard.displayName = 'GalleryCard'
export default GalleryCard

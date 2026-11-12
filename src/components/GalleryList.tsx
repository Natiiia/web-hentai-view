import { usePageActive } from '@/context/PageActivity'
import { listSurface } from './mobileGlass'
import { useSplitBrowse } from '@/context/SplitBrowse'
import useGalleryList, { UseGalleryListOptions } from '@/hooks/useGalleryList'
import useGalleryViewport from '@/hooks/useGalleryViewport'
import useGalleryConfig from '@/hooks/useGalleryConfig'
import GalleryCard, { LoadingCard } from '@/components/GalleryCard'
import { GALLERY_ROW_HEIGHT } from '@/utils/galleryListCache'
import ReturnTopBubble from './ReturnTopBubble'
import { Button, Typography } from '@mui/material'
import { Theme } from '@mui/material/styles'
import createStyles from '@mui/styles/createStyles'
import makeStyles from '@mui/styles/makeStyles'
import { useTranslation } from 'next-i18next'
import React, { useEffect } from 'react'

export const useStyles = makeStyles((theme: Theme) =>
  createStyles({
    container: {
      position: 'relative',
      width: '100%',
      maxWidth: 960,
      margin: '0 auto',
      ...listSurface(theme),
      overflowAnchor: 'none',
      overflow: 'hidden',
    },
    window: { position: 'absolute', left: 0, right: 0, top: 0 },
    btn: {
      display: 'flex',
      width: '100%',
      maxWidth: 960,
      margin: '12px auto',
      minHeight: 44,
      fontSize: 12,
    },
    status: {
      padding: '32px 16px',
      textAlign: 'center',
      color: theme.palette.text.secondary,
    },
  })
)

export interface GalleryListProps extends UseGalleryListOptions {}
const GalleryList: React.FC<GalleryListProps> = (props) => {
  const active = usePageActive()
  const split = useSplitBrowse()
  const classes = useStyles()
  const [t] = useTranslation()
  const [config] = useGalleryConfig()
  const {
    listKey,
    cursorFor,
    restartFromTop,
    resumed,
    restoreAllowed,
    positionMessage,
    dataSource,
    ensureWindow,
    ready,
    isEmpty,
    isLoadingMore,
    isReachingEnd,
    needsContinue,
    error,
    retry,
    loadMore,
  } = useGalleryList(props)
  const {
    rootRef,
    start,
    end,
    restored,
    returnToTop,
    syncMessage,
    saveBeforeOpen,
  } = useGalleryViewport(
    listKey,
    dataSource,
    ready && restoreAllowed && (!error || dataSource.length > 0),
    cursorFor,
    restartFromTop
  )
  useEffect(
    () => split?.registerTop(returnToTop),
    [split?.registerTop, returnToTop]
  )
  useEffect(() => {
    if (active && restored) void ensureWindow(start, end)
  }, [active, restored, start, end, ensureWindow, dataSource.length])
  const showTags =
    config.showTag === 'watched' ? props.mode === 'watched' : config.showTag

  useEffect(() => {
    if (
      active &&
      restored &&
      end >= dataSource.length - 12 &&
      !error &&
      !needsContinue &&
      !isLoadingMore &&
      !isReachingEnd
    )
      void loadMore()
  }, [
    active,
    restored,
    end,
    error,
    isLoadingMore,
    isReachingEnd,
    needsContinue,
    loadMore,
    dataSource.length,
  ])

  return (
    <>
      {(syncMessage || positionMessage) && (
        <Typography className={classes.status} role="status">
          {syncMessage || positionMessage}
        </Typography>
      )}
      <ReturnTopBubble
        visible={
          !split &&
          ((props.mode === 'favorites' && ready) ||
            (restored && (start > 0 || resumed)) ||
            (ready && !restoreAllowed) ||
            !!syncMessage)
        }
        onClick={returnToTop}
      />
      {!ready && (
        <div
          className={classes.container}
          aria-label={t('Loading')}
          aria-busy="true"
        >
          {Array.from({ length: 8 }, (_, index) => (
            <LoadingCard key={index} />
          ))}
        </div>
      )}
      <div
        ref={rootRef}
        className={classes.container}
        role="list"
        aria-busy={isLoadingMore}
        style={{
          height: dataSource.length * GALLERY_ROW_HEIGHT,
          visibility: restored ? 'visible' : 'hidden',
        }}
      >
        <div
          className={classes.window}
          style={{ transform: `translateY(${start * GALLERY_ROW_HEIGHT}px)` }}
        >
          {Array.from({ length: Math.max(0, end - start) }, (_, offset) => {
            const record = dataSource[start + offset]
            return record ? (
              <GalleryCard
                key={record.gid}
                record={record}
                showTags={showTags}
                position={start + offset + 1}
                onOpen={saveBeforeOpen}
              />
            ) : (
              <LoadingCard key={`loading:${start + offset}`} />
            )
          })}
        </div>
      </div>
      {isEmpty && (
        <div className={classes.status}>{t('Search.NoThisFound')}</div>
      )}
      {needsContinue && (
        <div className={classes.status}>{t('Filters.NoMatchesYet')}</div>
      )}
      {error && (
        <Typography color="error" align="center" role="alert">
          {String(error)}
        </Typography>
      )}
      {ready && !isEmpty && (
        <Button
          className={classes.btn}
          disabled={isLoadingMore || (isReachingEnd && !error)}
          onClick={() => void (error ? retry() : loadMore())}
        >
          {isReachingEnd
            ? t('ReachEnd')
            : isLoadingMore
            ? t('Loading') + '...'
            : needsContinue
            ? t('Filters.Continue')
            : t('More')}
        </Button>
      )}
    </>
  )
}
export default GalleryList

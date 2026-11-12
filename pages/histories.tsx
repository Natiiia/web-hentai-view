import ReturnTopBubble from '@/components/ReturnTopBubble'
import { useSplitBrowse } from '@/context/SplitBrowse'
import Layout from '@/components/Layout'
import { useReadingHistory } from '@/context/ReadingHistory'
import GalleryCard from '@/components/GalleryCard'
import useRowViewport from '@/hooks/useRowViewport'
import { GALLERY_ROW_HEIGHT } from '@/utils/galleryListCache'
import type { IndexListItemPorps } from '@/interface/gallery'
import { useStyles } from '@/components/GalleryList'
import { Box, Typography } from '@mui/material'
import { useTranslation } from 'next-i18next'
import { serverSideTranslations } from 'next-i18next/serverSideTranslations'
import React, { useCallback, useEffect, useMemo } from 'react'
import { useGalleryFilters } from '@/context/GalleryFilters'

const HistoryRows = ({ records }: { records: IndexListItemPorps[] }) => {
  const classes = useStyles()
  const { rootRef, start, end } = useRowViewport(
    records.length,
    GALLERY_ROW_HEIGHT
  )
  const split = useSplitBrowse()
  const returnToTop = useCallback(() => {
    const scroller = rootRef.current?.closest<HTMLElement>('[data-gallery-scroll]')
    if (scroller) scroller.scrollTo({ top: 0 })
    else window.scrollTo({ top: 0 })
  }, [rootRef])
  useEffect(() => split?.registerTop(returnToTop), [split?.registerTop, returnToTop])
  return (
    <>
    <ReturnTopBubble visible={!split && records.length > 0} onClick={returnToTop} />
    <div
      ref={rootRef}
      className={classes.container}
      role="list"
      style={{ height: records.length * GALLERY_ROW_HEIGHT }}
    >
      <div
        className={classes.window}
        style={{ transform: `translateY(${start * GALLERY_ROW_HEIGHT}px)` }}
      >
        {records.slice(start, end).map((record, index) => (
          <GalleryCard
            key={record.gid}
            record={record}
            position={start + index + 1}
          />
        ))}
      </div>
    </div>
    </>
  )
}

const Histories = () => {
  const [t] = useTranslation()
  const { history: data } = useReadingHistory()
  const { settings, ready } = useGalleryFilters()
  const visible = useMemo(
    () =>
      data.filter((record) => {
        const rating = Number(record.rating)
        return (
          settings.categories.includes(
            String(record.category).replace(/_/g, ' ')
          ) &&
          Number.isFinite(rating) &&
          rating >= settings.minRating &&
          rating <= settings.maxRating
        )
      }),
    [data, settings]
  )
  return (
    <Layout title={t('Histories')} showAvatar showSearch>
      <Box mb={2}>
        {!ready && <Typography align="center">{t('Loading')}</Typography>}
        {ready && visible.length === 0 && (
          <Typography variant="subtitle2" align="center" gutterBottom>
            {t('Search.NoThisFound')}
          </Typography>
        )}
        <HistoryRows records={ready ? visible : []} />
      </Box>
    </Layout>
  )
}

export default Histories

export async function getStaticProps({ locale }: { locale: string }) {
  return {
    props: {
      ...(await serverSideTranslations(locale)),
    },
  }
}

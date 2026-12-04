import { usePageActive } from '@/context/PageActivity'
import { PageListProps, DetailPageListItemProps } from '@/interface/gallery'
import {
  Alert,
  Box,
  Button,
  Card,
  CardActionArea,
  Typography,
} from '@mui/material'
import useThumbnailViewport, {
  THUMBNAIL_ROW_HEIGHT,
} from '@/hooks/useThumbnailViewport'
import useSharedState from '@/hooks/useSharedState'
import { useBookResource, withBookResource } from '@/utils/bookResourceCache'
import { getPageWithRetry } from '@/widgets/comic/utils'
import { useTranslation } from 'next-i18next'
import { useRouter } from 'next/router'
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
interface ThumbnailPages {
  pages: DetailPageListItemProps[][]
  ended: boolean
}
const PageList: React.FC<PageListProps> = ({ url, initialData, filecount }) => {
  const active = usePageActive()
  const [t] = useTranslation()
  const router = useRouter()
  const key = `thumbnail-pages:v3:${url}`
  useBookResource(url, key)
  const { data, mutate } = useSharedState<ThumbnailPages>(key, {
    pages: [initialData],
    ended:
      initialData.length < 20 ||
      (filecount > 0 && initialData.length >= filecount),
  })
  const pages = data?.pages || [initialData]
  const flattened = useRef<{
    scope: string
    pages: DetailPageListItemProps[][]
    records: DetailPageListItemProps[]
  }>({ scope: url, pages: [], records: [] })
  const records = useMemo(() => {
    const previous = flattened.current
    const appended =
      previous.scope === url &&
      previous.pages.length <= pages.length &&
      previous.pages.every((page, index) => page === pages[index])
    const records = appended ? previous.records.slice() : []
    for (
      let index = appended ? previous.pages.length : 0;
      index < pages.length;
      index++
    )
      for (const item of pages[index]) records.push(item)
    flattened.current = { scope: url, pages, records }
    return records
  }, [pages, url])
  const pending = useRef(false)
  const scope = useRef(url)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)
  const { rootRef, columns, start, end } = useThumbnailViewport(records.length)
  useEffect(() => {
    scope.current = url
    pending.current = false
    return () => {
      scope.current = ''
    }
  }, [url])
  const loadMore = useCallback(async () => {
    if (
      pending.current ||
      data?.ended ||
      (filecount > 0 && records.length >= filecount)
    )
      return
    pending.current = true
    setLoading(true)
    setError(false)
    try {
      const next = await withBookResource(url, key, () =>
        getPageWithRetry(
          `/ehentaiview/api/gallery${url}/${pages.length}?preview=1`
        )
      )
      if (scope.current !== url) return
      const list = next.list.filter((item): item is DetailPageListItemProps =>
        Boolean(item)
      )
      await mutate(
        {
          pages: [...pages, list],
          ended: list.length < 20 || records.length + list.length >= next.total,
        },
        false
      )
    } catch (_) {
      if (scope.current === url) setError(true)
    } finally {
      if (scope.current === url) {
        pending.current = false
        setLoading(false)
      }
    }
  }, [data?.ended, url, key, pages, records.length, filecount, mutate])
  useEffect(() => {
    const nearEnd = end > 0 && end * columns >= records.length - columns * 2
    if (active && nearEnd && !loading && !error && !data?.ended) void loadMore()
  }, [active, end, columns, records.length, loading, error, data?.ended, loadMore])
  const rows = Math.ceil(records.length / columns)
  return (
    <>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', px: '4px', mt: 1, mb: 2 }}>
        <Typography sx={{ fontSize: 18, fontWeight: 500 }}>内容预览</Typography>
        <Typography sx={{ fontSize: 13, color: 'text.disabled' }}>共 {filecount} 页</Typography>
      </Box>
      <div
        ref={rootRef}
        style={{
          position: 'relative',
          height: Math.max(0, rows * THUMBNAIL_ROW_HEIGHT - 10),
          width: '100%',
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: start * THUMBNAIL_ROW_HEIGHT,
            left: 0,
            right: 0,
            display: 'grid',
            gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
            gridAutoRows: 202,
            gap: 10,
          }}
        >
          {records.slice(start * columns, end * columns).map((item, offset) => {
            const index = start * columns + offset
            return (
              <Box key={item.url + ':' + index} sx={{ minWidth: 0 }}>
                <Card sx={{ borderRadius: '16px', bgcolor: theme => theme.eInk ? '#F0F0F0' : theme.palette.mode === 'dark' ? '#242424' : '#E4E4E4', backgroundImage: 'none', backdropFilter: 'none', WebkitBackdropFilter: 'none' }}>
                  <CardActionArea
                    onClick={() =>
                      void router.push(
                        '/[gid]/[token]/read?current=' + index,
                        url + '/read?current=' + index,
                        { scroll: false }
                      )
                    }
                  >
                    <Box
                      sx={{
                        height: 180,
                        overflow: 'hidden',
                        display: 'flex',
                        justifyContent: 'center',
                        py: '4px',
                        bgcolor: 'action.hover',
                        '& > div': { zoom: 0.8, flexShrink: 0 },
                      }}
                      dangerouslySetInnerHTML={{
                        __html: `<div ${item.thumb}></div>`,
                      }}
                    />
                  </CardActionArea>
                </Card>
                <Typography
                  align="center"
                  sx={{
                    fontSize: 12,
                    color: 'text.secondary',
                    pt: '4px',
                    lineHeight: '18px',
                  }}
                >
                  {index + 1}
                </Typography>
              </Box>
            )
          })}
        </div>
      </div>
      {error && <Alert severity="warning">缩略图加载失败，请点击重试</Alert>}
      <Button
        fullWidth
        disabled={loading || data?.ended}
        onClick={() => void loadMore()}
        sx={{ my: 3, minHeight: 48, border: 1, borderColor: 'divider' }}
      >
        {error
          ? '重试'
          : data?.ended
          ? t('ReachEnd')
          : loading
          ? t('Loading') + '...'
          : t('More')}
      </Button>
    </>
  )
}
export default PageList

import { useSplitBrowse } from '@/context/SplitBrowse'
import { Close } from './StrokeIcons'
import { bubbleButton } from './mobileGlass'
import React, { useState } from 'react'
import { Alert, Box, Button, IconButton } from '@mui/material'
import CircularProgress from '@/components/GlassSpinner'
import { Detailpage } from '@/interface/gallery'
import useGallery from '@/hooks/useGallery'
import Info from '@/widgets/detail/Info'
import CommentList from '@/widgets/detail/CommentList'
import PageList from '@/widgets/detail/PageList'
import { DetailPaneContext } from '@/context/DetailPane'
export const GalleryDetailBody = ({
  data,
  url,
  embedded = false,
}: {
  data: Detailpage
  url: string
  embedded?: boolean
}) => {
  const [panel, setPanel] = useState<'info' | 'comments' | null>(null)
  const body = (
    <>
      <Info key={url} info={data.info} tagList={data.tagList} />
      <CommentList key={url} commentList={data.commentList || []} />
      <PageList
        initialData={data.list}
        url={url}
        filecount={Number(data.info.filecount)}
      />
    </>
  )
  return embedded ? (
    <DetailPaneContext.Provider value={{ panel, setPanel }}>
      {body}
    </DetailPaneContext.Provider>
  ) : (
    body
  )
}
const GalleryDetailContent = ({ url }: { url: string }) => {
  const { data, error, mutate } = useGallery({ url })
  const split = useSplitBrowse()
  const close = split ? <IconButton aria-label="关闭详情" onClick={split.close} sx={theme => ({ ...bubbleButton(theme), position: 'fixed', top: 'calc(env(safe-area-inset-top, 0px) + 10px)', left: 12, zIndex: theme.zIndex.appBar })}><Close /></IconButton> : null
  if (error || data?.error)
    return (
      <>{close}<Alert
        severity="error"
        action={<Button onClick={() => void mutate()}>重试</Button>}
      >
        详情加载失败
      </Alert></>
    )
  if (!data)
    return (
      <Box sx={{ display: 'grid', placeItems: 'center', minHeight: 240 }}>
        {close}<CircularProgress size={28} />
      </Box>
    )
  return <GalleryDetailBody data={data} url={url} embedded />
}
export default GalleryDetailContent

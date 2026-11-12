import React, { useState } from 'react'
import { Alert, Box, Button } from '@mui/material'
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
  if (error || data?.error)
    return (
      <Alert
        severity="error"
        action={<Button onClick={() => void mutate()}>重试</Button>}
      >
        详情加载失败
      </Alert>
    )
  if (!data)
    return (
      <Box sx={{ display: 'grid', placeItems: 'center', minHeight: 240 }}>
        <CircularProgress size={28} />
      </Box>
    )
  return <GalleryDetailBody data={data} url={url} embedded />
}
export default GalleryDetailContent

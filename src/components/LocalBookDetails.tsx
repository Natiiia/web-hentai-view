import React from 'react'
import { Typography } from '@mui/material'
import ProxyImg from './ProxyImg'
import { ImageDownloadJob } from '@/interface/download'
export type LocalBook = Pick<ImageDownloadJob, 'thumb' | 'title' | 'total'>
export default function LocalBookDetails({ book }: { book: LocalBook }) {
  return <>
    <ProxyImg src={book.thumb} alt="" style={{ width: 100, height: 139, objectFit: 'contain', objectPosition: 'center', background: 'var(--ui-cover-surface)', borderRadius: 14, marginBottom: 12 }} />
    <Typography>{book.title}</Typography>
    <Typography color="textSecondary" sx={{ mt: 1 }}>{book.total}P · 来自上传</Typography>
  </>
}

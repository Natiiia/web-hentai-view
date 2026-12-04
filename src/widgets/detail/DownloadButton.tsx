import useEInk from '@/hooks/useEInk'
import {
  glassDialogSurface,
  BUBBLE_RADIUS,
  bubbleMotion,
} from '@/components/mobileGlass'
import BubbleReveal from '@/components/BubbleReveal'
import RatingScore from '@/components/RatingScore'
import React, { useEffect, useRef, useState } from 'react'
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, LinearProgress, Tooltip, Typography } from '@mui/material'
import CircularProgress from '@/components/GlassSpinner'
import { Download as DownloadRounded } from '@/components/StrokeIcons'
import { CheckCircleRounded as CheckCircleRounded } from '@/components/StrokeIcons'
import { ErrorOutlineRounded as ErrorOutlineRounded } from '@/components/StrokeIcons'
import useSWR from 'swr'
import { axios } from '@/apis'
import { IndexListItemPorps } from '@/interface/gallery'
import { ImageDownloadJob } from '@/interface/download'
export default function DownloadButton({ info }: { info: IndexListItemPorps }) {
  const key = `/ehentaiview/api/downloads/${info.gid}/${info.token}`
  const ink = useEInk()
  const [open, setOpen] = useState(false)
  const [polling, setPolling] = useState(false)
  const [sending, setSending] = useState(false)
  const [message, setMessage] = useState('')
  const pending = useRef(false)
  const { data, error, mutate } = useSWR<{ job: ImageDownloadJob | null }>(
    key,
    async (url) => {
      const response = await axios.get(url, { timeout: 10000 })
      if (response.data.error) throw new Error(response.data.message)
      return response.data
    },
    {
      refreshInterval: polling || open ? 5000 : 0,
      refreshWhenHidden: false,
      revalidateOnFocus: true,
      errorRetryCount: 1,
    }
  )
  const job = data?.job
  const active = job?.state === 'queued' || job?.state === 'running'
  useEffect(() => {
    setPolling(active)
  }, [active])
  const submit = async (retry = false) => {
    if (pending.current) return
    pending.current = true
    setSending(true)
    setMessage('')
    try {
      const response = await axios.post(
        key,
        {
          title: info.title,
          category: info.category,
          rating: info.rating,
          filecount: info.filecount,
          retry,
        },
        { timeout: 10000 }
      )
      if (response.data.error) throw new Error(response.data.message)
      await mutate(response.data, false)
    } catch (failure) {
      setMessage(
        failure instanceof Error ? failure.message : '提交失败，请重试'
      )
    } finally {
      pending.current = false
      setSending(false)
    }
  }
  const title =
    job?.state === 'done'
      ? '图片已下载到 NAS'
      : job
      ? job.message
      : '逐页下载到 NAS'
  return (
    <>
      <Tooltip title={title}>
        <span>
          <IconButton
            aria-label={title}
            color="primary"
            size="large"
            disabled={sending}
            onClick={() => {
              setOpen(true)
              if (!job) void submit()
              else void mutate()
            }}
          >
            {sending || active ? (
              <CircularProgress size={22} />
            ) : job?.state === 'done' ? (
              <CheckCircleRounded color="success" />
            ) : job?.state === 'error' ? (
              <ErrorOutlineRounded />
            ) : (
              <DownloadRounded />
            )}
          </IconButton>
        </span>
      </Tooltip>
      <Dialog
        open={open}
        transitionDuration={{ enter: 0, exit: ink ? 0 : bubbleMotion.exit }}
        onClose={() => setOpen(false)}
        fullWidth
        maxWidth="xs"
        BackdropProps={{ invisible: true }}
        PaperProps={{
          sx: (theme) => ({
            ...glassDialogSurface(theme),
            borderRadius: BUBBLE_RADIUS,
          }),
        }}
      >
        <BubbleReveal vertical>
          <Box
            sx={{
              display: 'flex',
              flexDirection: 'column',
              minHeight: 0,
              overflow: 'hidden',
            }}
          >
            <DialogTitle>图片下载</DialogTitle>
            <DialogContent>
              <Typography
                variant="body2"
                sx={{ mb: 2, overflowWrap: 'anywhere' }}
              >
                {info.title}
              </Typography>
              {(message || error) && (
                <Alert severity="warning" sx={{ mb: 1 }}>
                  {message || '读取下载状态失败'}
                </Alert>
              )}
              <Typography variant="body2">
                {sending ? '正在提交任务…' : job?.message || '准备下载图片'}
              </Typography>
              <Typography variant="body2" color="textSecondary" sx={{ mt: 1 }}>
                {job?.total || info.filecount} 页 · 下载时评分{' '}
                <RatingScore value={job?.rating ?? info.rating} />
              </Typography>
              {(!job || job.state !== 'done') && (
                <Box sx={{ mt: 2 }}>
                  <LinearProgress
                    variant={job?.total ? 'determinate' : 'indeterminate'}
                    value={job?.progress || 0}
                  />
                  <Typography variant="caption">
                    {job?.completed || 0}/{job?.total || info.filecount || '—'}{' '}
                    页{job?.failed ? ` · 失败 ${job.failed} 页` : ''}
                  </Typography>
                </Box>
              )}
              <Typography
                variant="caption"
                color="textSecondary"
                sx={{
                  display: 'block',
                  mt: 2,
                  height: 80,
                  overflowY: 'auto',
                  overflowWrap: 'anywhere',
                }}
              >
                目录：{job?.folder || '准备中…'}
              </Typography>
            </DialogContent>
            <DialogActions>
              {(job?.canRetry || (!job && message)) && (
                <Button disabled={sending} onClick={() => void submit(!!job)}>
                  重试失败／未完成页
                </Button>
              )}
              <Button onClick={() => setOpen(false)}>关闭</Button>
            </DialogActions>
          </Box>
        </BubbleReveal>
      </Dialog>
    </>
  )
}

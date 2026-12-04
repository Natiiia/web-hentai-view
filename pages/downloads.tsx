import useEnhanceLocalStorageState from '@/hooks/useEnhanceLocalStorageState'
import LocalBookDetails from '@/components/LocalBookDetails'
import SwipeDownloadRow from '@/components/SwipeDownloadRow'
import { Star, LayoutGrid, List } from '@/components/StrokeIcons'
import dayjs from 'dayjs'
import Dialog from '@/components/GlassDialog'
import { listSurface, bubbleButton } from '@/components/mobileGlass'
import { AutorenewRounded as AutorenewRounded } from '@/components/StrokeIcons'
import BubbleNotice from '@/components/BubbleNotice'
import { useRouter } from 'next/router'
import useDownloadPosition from '@/hooks/useDownloadPosition'
import ReturnTopBubble from '@/components/ReturnTopBubble'
import RatingScore from '@/components/RatingScore'
import UploadBookButton from '@/widgets/detail/UploadBookButton'
import { Theme } from '@mui/material/styles'
import React, { useEffect, useRef, useState } from 'react'
import { serverSideTranslations } from 'next-i18next/serverSideTranslations'
import useSWR from 'swr'
import { Alert, DialogActions, DialogContent, DialogContentText, DialogTitle, Box, Button, IconButton, LinearProgress, Typography } from '@mui/material'
import CircularProgress from '@/components/GlassSpinner'
import { useGalleryRowStyles } from '@/components/GalleryCard'
import GalleryCategoryBadge, {
  GalleryBadge,
} from '@/components/GalleryCategoryBadge'
import { Category } from '@/interface/gallery'
import Layout from '@/components/Layout'
import ProxyImg from '@/components/ProxyImg'
import { useSplitBrowse } from '@/context/SplitBrowse'
import { ImageDownloadJob } from '@/interface/download'
import { axios } from '@/apis'
const compactButton = (theme: Theme) => ({
  minHeight: 22,
  height: 22,
  minWidth: 44,
  padding: '0 8px',
  borderRadius: '16px',
  fontSize: 11,
  lineHeight: '22px',
  color: theme.palette.primary.contrastText,
  backgroundColor: theme.palette.primary.main,
  '&:hover': { backgroundColor: theme.palette.primary.dark },
})
interface Page {
  jobs: ImageDownloadJob[]
  total: number
  limit: number
}
const DownloadTopRegistration = ({ onTop }: { onTop: () => Promise<void> }) => {
  const split = useSplitBrowse()
  useEffect(
    () => split?.registerTop(() => void onTop()),
    [split?.registerTop, onTop]
  )
  return null
}
const DownloadCover: React.FC<{ job: ImageDownloadJob; remember: (job: ImageDownloadJob) => void; onLocal: (job: ImageDownloadJob) => void }> = ({ job, remember, onLocal, children }) => {
  const split = useSplitBrowse()
  const router = useRouter()
  return <button className="download-cover" aria-label={`查看详情：${job.title}`} onClick={() => {
    remember(job)
    if (split) {
      split.open({ gid: job.gid, token: job.token, title: job.title, ...(job.source === 'upload' ? { local: { thumb: job.thumb, title: job.title, total: job.total } } : {}) })
    } else if (job.source === 'upload') onLocal(job)
    else void router.push(`/${job.gid}/${job.token}`)
  }}>{children}</button>
}
const DownloadList = () => {
  const classes = useGalleryRowStyles()
  const [downloadView, setDownloadView] = useEnhanceLocalStorageState<'list' | 'grid'>('download-view', 'list')
  const coverWall = downloadView === 'grid'
  const [swipedId, setSwipedId] = useState<string | null>(null)
  const [localDetails, setLocalDetails] = useState<ImageDownloadJob | null>(null)
  const router = useRouter()
  const [syncNotice, setSyncNotice] = useState<{ success: boolean } | null>(null)
  const noticeGeneration = useRef(0)
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    const discard = () => {
      noticeGeneration.current++
      setSyncNotice(null)
    }
    router.events.on('routeChangeStart', discard)
    return () => {
      alive.current = false
      noticeGeneration.current++
      router.events.off('routeChangeStart', discard)
    }
  }, [router.events])
  useEffect(() => {
    if (!syncNotice) return
    const timer = setTimeout(() => setSyncNotice(null), 1000)
    return () => clearTimeout(timer)
  }, [syncNotice])
  const [visibleJobs, setVisibleJobs] = useState<ImageDownloadJob[]>()
  const {
    root,
    offset,
    setOffset,
    remember,
    goTop,
    positionReady,
    positionError,
    retryPosition,
  } = useDownloadPosition(visibleJobs)
  const [refresh, setRefresh] = useState(5000)
  const [pending, setPending] = useState('')
  const [syncing, setSyncing] = useState(false)
  const [message, setMessage] = useState('')
  const [deleting, setDeleting] = useState<ImageDownloadJob | null>(null)
  const remove = async () => {
    if (!deleting || pending) return
    setPending(deleting.id)
    setMessage('')
    try {
      const response = await axios.delete(
        `/ehentaiview/api/downloads/${deleting.gid}/${deleting.token}`,
        { timeout: 180000 }
      )
      if (response.data.error) throw new Error(response.data.message)
      setDeleting(null)
      if (offset) setOffset(0)
      await mutate()
    } catch (failure) {
      setMessage(failure instanceof Error ? failure.message : '删除失败')
    } finally {
      setPending('')
    }
  }
  const { data, error, mutate } = useSWR<Page>(
    positionReady ? `/ehentaiview/api/downloads?offset=${offset}` : null,
    async (url) => {
      const response = await axios.get(url, { timeout: 10000 })
      if (response.data.error) throw new Error(response.data.message)
      return response.data
    },
    {
      refreshInterval: refresh,
      refreshWhenHidden: false,
      revalidateOnFocus: true,
      errorRetryCount: 1,
    }
  )
  useEffect(() => {
    setVisibleJobs(data?.jobs)
  }, [data])
  useEffect(() => {
    setRefresh(
      data?.jobs.some(
        (job) =>
          job.state === 'queued' ||
          job.state === 'running' ||
          (job.state === 'paused' && job.canStart === false)
      )
        ? 5000
        : 30000
    )
  }, [data])
  const control = async (job: ImageDownloadJob) => {
    if (pending) return
    setPending(job.id)
    setMessage('')
    try {
      const response = await axios.post(
        `/ehentaiview/api/downloads/${job.gid}/${job.token}/control`,
        {
          action:
            job.state === 'queued' || job.state === 'running'
              ? 'pause'
              : 'start',
        },
        { timeout: 180000 }
      )
      if (response.data.error) throw new Error(response.data.message)
      await mutate()
    } catch (failure) {
      setMessage(
        (failure as { response?: { data?: { message?: string } } }).response
          ?.data?.message ||
          (failure instanceof Error ? failure.message : '下载操作失败')
      )
    } finally {
      setPending('')
    }
  }
  return (
    <Layout
      title="下载"
      mobileLeading={
        <IconButton
          data-download-view-toggle
          aria-label={coverWall ? '当前封面墙，切换为列表' : '当前列表，切换为封面墙'}
          onClick={() => { setSwipedId(null); setDownloadView(value => value === 'grid' ? 'list' : 'grid') }}
          sx={theme => ({ ...bubbleButton(theme), color: 'text.primary' })}
        >
          {coverWall ? <LayoutGrid /> : <List />}
        </IconButton>
      }
      headerNotification={
        syncNotice ? <BubbleNotice success={syncNotice.success} /> : null
      }
      showAvatar
      headerActions={
        <Box data-bubble-actions sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Button
            variant="contained"
            color="info"
            disableElevation
            size="small"
            disabled={syncing}
            aria-label="同步书库"
            data-bubble-action="sync"
            sx={{
              minHeight: 22,
              height: 22,
              minWidth: 44,
              px: 1,
              borderRadius: '16px',
              fontSize: 11,
              lineHeight: '22px',
              '& .MuiButton-startIcon': {
                ml: 0,
                mr: 0.5,
                '& svg': { fontSize: 14 },
              },
            }}
            startIcon={<AutorenewRounded />}
            onClick={async () => {
              if (syncing) return
              const generation = noticeGeneration.current
              setSyncing(true)
              setSyncNotice(null)
              setMessage('')
              try {
                const { data } = await axios.post(
                  '/ehentaiview/api/downloads/sync',
                  {},
                  { timeout: 0 }
                )
                if (data.error) throw new Error(data.message)
                if (!alive.current) return
                if (generation === noticeGeneration.current)
                  setSyncNotice({ success: !data.errors?.length })
                setOffset(0)
                await mutate()
              } catch (failure) {
                if (alive.current && generation === noticeGeneration.current)
                  setSyncNotice({ success: false })
              } finally {
                if (alive.current) setSyncing(false)
              }
            }}
          >
            <span className="mobile-control-label">
              {syncing ? '同步中' : '同步'}
            </span>
          </Button>
          <UploadBookButton
            onUploaded={async () => {
              setOffset(0)
              await mutate()
            }}
          />
        </Box>
      }
    >
      <Box ref={root} sx={listSurface}>
        <DownloadTopRegistration onTop={goTop} />
        {positionError && (
          <Alert
            severity="warning"
            action={<Button onClick={retryPosition}>重试</Button>}
          >
            {positionError}
          </Alert>
        )}
        <Dialog
          open={!!deleting}
          onClose={() => {
            if (!pending) setDeleting(null)
          }}
        >
          <DialogTitle>删除下载</DialogTitle>
          <DialogContent>
            <DialogContentText>
              将停止下载并永久删除「{deleting?.title}
              」的任务记录、图片和封面。本地文件删除后无法恢复。
            </DialogContentText>
          </DialogContent>
          <DialogActions>
            <Button disabled={!!pending} onClick={() => setDeleting(null)}>
              取消
            </Button>
            <Button
              variant="contained"
              color="error"
              disabled={!!pending}
              onClick={() => void remove()}
            >
              {pending ? '删除中…' : '删除'}
            </Button>
          </DialogActions>
        </Dialog>
        {(error || message) && (
          <Alert severity="warning">{message || '读取下载列表失败'}</Alert>
        )}
        {!data && !error && !positionError && (
          <Box sx={{ p: 3, textAlign: 'center' }}>
            <CircularProgress size={24} />
          </Box>
        )}
        {data && !data.total && (
          <Typography color="textSecondary" sx={{ p: 2 }}>
            暂无下载任务，可从作品详情页开始下载。
          </Typography>
        )}
        <Dialog open={Boolean(localDetails)} onClose={() => setLocalDetails(null)} maxWidth={false}
          PaperProps={{ sx: { width: '400px', maxWidth: 'calc(100vw - 48px)', m: '24px', height: 'auto', maxHeight: 'calc(100dvh - 48px)', boxSizing: 'border-box', '& > .MuiBox-root': { minHeight: 0, maxHeight: 'calc(100dvh - 48px)' }, '& .MuiDialogTitle-root, & .MuiDialogActions-root': { flexShrink: 0 }, '& .MuiDialogContent-root': { minHeight: 0, overflowY: 'auto', overflowWrap: 'anywhere' } } }}>
          <DialogTitle>作品详情</DialogTitle>
          <DialogContent>
            {localDetails && <LocalBookDetails book={localDetails} />}
          </DialogContent>
          <DialogActions><Button onClick={() => setLocalDetails(null)}>关闭</Button></DialogActions>
        </Dialog>
        {coverWall ? (
          <Box className="download-cover-grid" sx={{
            display: 'grid', gridTemplateColumns: 'repeat(auto-fill, 72px)',
            gap: '8px', justifyContent: 'space-between', p: '12px',
          }}>
            {data?.jobs.map(job => (
              <Box component="button" key={job.id} data-download-id={job.id}
                aria-label={`阅读：${job.title}`} title={job.title}
                disabled={!job.canRead}
                onClick={() => {
                  remember(job)
                  void router.push(`/${job.gid}/${job.token}/read?local=1`, undefined, { scroll: false })
                }}
                sx={{ display: 'block', width: 72, height: 100, p: 0, m: 0,
                  border: 0, borderRadius: '12px', overflow: 'hidden',
                  background: 'var(--ui-cover-surface)', cursor: 'pointer',
                  '&:disabled': { cursor: 'default' },
                  '&:focus-visible': { outline: '2px solid currentColor', outlineOffset: '2px' },
                  '&:active:not(:disabled)': { opacity: .75 },
                }}>
                <ProxyImg src={job.thumb} alt="" width={72} height={100}
                  loading="lazy" decoding="async"
                  style={{ display: 'block', width: 72, height: 100, objectFit: 'cover', borderRadius: 12, filter: ['queued', 'running'].includes(job.state) ? 'grayscale(1)' : undefined }}
                  onError={event => { event.currentTarget.onerror = null; event.currentTarget.src = '/ehentaiview/static/transparent.png' }} />
              </Box>
            ))}
          </Box>
        ) : data?.jobs.map((job) => (
          <SwipeDownloadRow key={job.id} id={job.id} open={swipedId === job.id} onOpen={setSwipedId} disabled={!!pending} onDelete={() => setDeleting(job)}>
            <div className={classes.row} style={{ height: 'auto', minHeight: 112, borderBottom: 0, touchAction: 'pan-y' }}>
              <DownloadCover job={job} remember={remember} onLocal={setLocalDetails}>
                <ProxyImg className={classes.image} style={{ filter: ['queued', 'running'].includes(job.state) ? 'grayscale(1)' : undefined }} src={job.thumb} alt="" width={62} height={86} loading="lazy" decoding="async"
                  onError={event => { event.currentTarget.onerror = null; event.currentTarget.src = '/ehentaiview/static/transparent.png' }} />
              </DownloadCover>
              <div className={classes.body} style={{ height: 'auto', minHeight: 86 }}>
                <Box component="button" className="download-content" disabled={!job.canRead} onClick={() => {
                  remember(job); void router.push(`/${job.gid}/${job.token}/read?local=1`, undefined, { scroll: false })
                }} aria-label={`阅读：${job.title}`} sx={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '6px', border: 0, p: 0, m: 0, minHeight: 86, width: '100%', flex: 1, background: 'transparent', color: 'inherit', textAlign: 'left', fontFamily: 'inherit', cursor: job.canRead ? 'pointer' : 'default' }}>
                  <h2 className={classes.title} title={job.title}>{job.title}</h2>
                  <div className={classes.meta}>
                    {job.source === 'upload' ? <GalleryBadge label="Local" background="#718A9E" color="#fff" /> : job.category ? <GalleryCategoryBadge category={job.category as Category} /> : null}
                    <span>{job.total || '—'}P</span>
                    {job.source !== 'upload' && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}><Star sx={{ fontSize: 11, width: 11, height: 11 }} /><RatingScore value={job.rating} /></span>}
                  </div>
                  <div className={classes.secondary} style={{ width: '100%' }}>
                    <span className={classes.subtitle}>{job.source === 'upload' ? '本地书库' : '已下载'}</span>
                    <time className={classes.date}>{dayjs(job.createdAt).format('MM-DD HH:mm')}</time>
                  </div>
                </Box>
                {job.source !== 'upload' && job.state !== 'done' && <Box sx={{ mt: .5 }}>
                  <Button disabled={!!pending || (job.state === 'paused' && job.canStart === false)} onClick={() => void control(job)} sx={compactButton}>
                    {pending === job.id ? '处理中' : job.state === 'queued' || job.state === 'running' ? '暂停下载' : '开始下载'}
                  </Button>
                  <Typography color={job.state === 'error' ? 'error' : 'textSecondary'} sx={{ fontSize: 10, mt: .5, overflowWrap: 'anywhere' }}>
                    {job.state === 'queued' ? '排队中' : job.state === 'paused' ? '已暂停' : job.state === 'error' ? job.message : '下载中'} · {job.completed}/{job.total || '—'} 页{job.failed ? ` · 失败 ${job.failed}` : ''}
                  </Typography>
                  <LinearProgress variant={job.total ? 'determinate' : 'indeterminate'} value={job.progress || 0} sx={{ mt: .5, height: 3, borderRadius: 2 }} />
                </Box>}
              </div>
            </div>
          </SwipeDownloadRow>
        ))}
        {data && data.total > data.limit && (
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              p: 1,
            }}
          >
            <Button
              size="small"
              disabled={!offset}
              onClick={() => setOffset(Math.max(0, offset - data.limit))}
            >
              上一页
            </Button>
            <Typography variant="caption">
              {Math.floor(offset / data.limit) + 1}/
              {Math.ceil(data.total / data.limit)}
            </Typography>
            <Button
              size="small"
              disabled={offset + data.limit >= data.total}
              onClick={() => setOffset(offset + data.limit)}
            >
              下一页
            </Button>
          </Box>
        )}
        <Box>
          <ReturnTopBubble onClick={() => void goTop()} />
        </Box>
      </Box>
    </Layout>
  )
}
export default function Downloads() {
  return <DownloadList />
}
export async function getStaticProps({ locale }: { locale: string }) {
  return { props: { ...(await serverSideTranslations(locale)) } }
}

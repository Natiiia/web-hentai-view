import { axios } from '@/apis'
import { EVENT_LOAD_MORE_PAGE } from '@/constant'
import useComicItemImage from '@/hooks/useComicItem'
import useEventManager from '@/hooks/useEventListenerEnhance'
import { DetailPageListItemProps } from '@/interface/gallery'
import CircularProgress from '@/components/GlassSpinner'
import { Theme } from '@mui/material/styles'
import createStyles from '@mui/styles/createStyles'
import makeStyles from '@mui/styles/makeStyles'
import 'intersection-observer'
import React, { useEffect, useRef, useState } from 'react'
import {
  scheduleAspectRatio,
  computedAspectratioHeight,
  pageSize,
} from './utils'
import ProxyImg from '@/components/ProxyImg'

const useStyles = makeStyles((theme: Theme) =>
  createStyles({
    root: {
      position: 'relative',
      transition: theme.transitions.create('height'),
      maxWidth: 1280,
      margin: theme.spacing(0, 'auto'),
      width: '100%',
      userSelect: 'none',
      display: 'flex',
      alignItems: 'center',
    },
    img: { width: '100%' },
    placeholder: {
      width: '100%',
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      position: 'absolute',
      inset: 0,
      minHeight: 80,
      color: theme.palette.text.secondary,
      '& button': {
        color: 'inherit',
        background: 'none',
        border: 0,
        padding: 16,
        fontSize: 13,
        cursor: 'pointer',
        fontFamily: 'inherit',
      },
    },
  })
)

const ComicItem: React.FC<
  Partial<DetailPageListItemProps> & {
    index: number
    comicPagesKey: string
    noMinHeight?: boolean
  }
> = ({ index, url, aspectratio = 210 / 297, comicPagesKey, noMinHeight }) => {
  const classes = useStyles()
  const ref = useRef<HTMLDivElement>(null)
  const [pageUrl, setPageUrl] = useState(url)
  const {
    data,
    error,
    isValidating,
    mutate: refreshImage,
  } = useComicItemImage(pageUrl || null, comicPagesKey.replace(/\/read$/, ''))
  const [loadedSource, setLoadedSource] = useState('')
  const [failedSource, setFailedSource] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [repairing, setRepairing] = useState(false)
  const repairingRef = useRef(false)
  const [repairError, setRepairError] = useState('')
  const localPage = url?.match(/^\/ehentaiview\/api\/downloads\/(\d+)\/([a-z0-9]+)\/image\/(\d+)/i)

  const source = data?.url || ''
  const imageKey = `${pageUrl}:${source}:${attempt}`
  const failed =
    (Boolean(error) && !isValidating) ||
    (Boolean(source) && failedSource === imageKey)
  const loaded = Boolean(source) && loadedSource === imageKey
  useEffect(() => {
    setPageUrl(url)
  }, [url])
  const retry = async (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation()
    if (localPage) {
      if (repairingRef.current) return
      repairingRef.current = true
      setRepairing(true)
      setRepairError('')
      try {
        const response = await axios.post(`/ehentaiview/api/downloads/${localPage[1]}/${localPage[2]}/pages/${localPage[3]}/retry`, {}, { timeout: 0 })
        if (response.data.error) throw new Error(response.data.message)
        setFailedSource('')
        setLoadedSource('')
        setAttempt(value => value + 1)
        setPageUrl(`${url}?v=${Date.now()}`)
      } catch (error) {
        setRepairError((error as { response?: { data?: { message?: string } } }).response?.data?.message || '重试失败，请稍后再试')
      } finally {
        repairingRef.current = false
        setRepairing(false)
      }
      return
    }
    setFailedSource('')
    setLoadedSource('')
    setAttempt((value) => value + 1)
    if (data?.retryURL && url) {
      const retryUrl = `${url}${
        url.includes('?') ? '&' : '?'
      }nl=${encodeURIComponent(data.retryURL)}`
      if (retryUrl !== pageUrl) {
        setPageUrl(retryUrl)
        return
      }
    }
    void refreshImage()
  }
  const loadMorePage$ = useEventManager(EVENT_LOAD_MORE_PAGE)
  useEffect(() => {
    const currentBatch = Math.floor(index / pageSize)
    loadMorePage$.emit(currentBatch)
    const nextBatch = Math.floor((index + 7) / pageSize)
    if (nextBatch !== currentBatch) loadMorePage$.emit(nextBatch)
  }, [index, loadMorePage$])

  const minHeight = computedAspectratioHeight(aspectratio)

  return (
    <div
      ref={ref}
      style={{ minHeight: noMinHeight ? '' : minHeight }}
      className={classes.root}
      data-index={index}
      // eslint-disable-next-line jsx-a11y/aria-role
      role="comic-item"
    >
      {source && !failed && (
        <ProxyImg
          key={imageKey}
          src={source}
          alt=""
          className={classes.img}
          style={{ visibility: loaded ? 'visible' : 'hidden' }}
          onError={() => setFailedSource(imageKey)}
          onLoad={(event) => {
            setLoadedSource(imageKey)
            const { naturalWidth, naturalHeight } = event.currentTarget
            if (!naturalHeight || naturalWidth / naturalHeight === aspectratio)
              return
            scheduleAspectRatio(
              comicPagesKey,
              index,
              naturalWidth / naturalHeight
            )
          }}
        />
      )}
      {(!loaded || failed) && (
        <div
          className={classes.placeholder}
          role={failed ? undefined : 'status'}
          aria-label={failed ? undefined : '图像加载中'}
        >
          {failed ? (
            <div style={{ textAlign: 'center' }}>
              <button type="button" onClick={retry} disabled={repairing}>
                {repairing ? '正在重试…' : localPage ? '当前页下载失败' : '图像加载失败，点击重试'}
              </button>
              {repairError && <div role="status" style={{ fontSize: 12 }}>{repairError}</div>}
            </div>
          ) : (
            <CircularProgress size={28} thickness={3} color="inherit" />
          )}
        </div>
      )}
    </div>
  )
}

export default React.memo(ComicItem)

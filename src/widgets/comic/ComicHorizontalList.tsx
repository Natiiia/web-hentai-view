import useEInk from '@/hooks/useEInk'
import { useRouter } from 'next/router'
import Loading from '@/components/Loading'
import { EVENT_JUMP_PAGE, EVENT_TOGGLE_CONTROLS } from '@/constant'
import useComicReadPageHistory from '@/hooks/useComicReadPageHistory'
import useComicData from '@/hooks/useComicData'
import useEventManager from '@/hooks/useEventListenerEnhance'
import { Alert, Button } from '@mui/material'
import { Theme } from '@mui/material/styles'
import createStyles from '@mui/styles/createStyles'
import makeStyles from '@mui/styles/makeStyles'
import React, { useEffect, useRef, useState, useMemo, useCallback } from 'react'
import { mutate } from 'swr'
import { useComicConfigState } from './ComicConfig'
import ComicControls from './ComicControls'
import ComicItem from './ComicItem'
import ComicStatus from './ComicStatus'
import { ComicListDataSourceProps, getComicPage } from './utils'
import useSharedState from '@/hooks/useSharedState'

interface ReaderController {
  activeIndex: number
  slideTo: (index: number, duration?: number) => void
}

const useStyles = makeStyles((theme: Theme) =>
  createStyles({
    root: {
      width: '100%',
      backgroundColor: theme.palette.background.default,
      margin: theme.spacing(0, 'auto'),
      position: 'relative',
      height: '100%',
      overflowX: 'hidden',
      overscrollBehavior: 'none',
      userSelect: 'none',
    },
    imgContainer: {
      display: 'flex',
      alignItems: 'center',
      minHeight: '100vh',
      '@supports (height: 100dvh)': { minHeight: '100dvh' },
    },
    imgFitContainer: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      boxSizing: 'border-box',
      '& [role="comic-item"]': { height: '100%', minHeight: 0, justifyContent: 'center' },
      height: '100vh',
      '@supports (height: 100dvh)': { height: '100dvh' },
      paddingTop: 'calc(env(safe-area-inset-top, 0px) + 66px)',
      paddingBottom: 'env(safe-area-inset-bottom, 0px)',
      '& img': {
        width: '100%',
        height: '100%',
        objectFit: 'contain',
        objectPosition: 'center top',
        maxWidth: '100%',
        minHeight: 'unset !important',
        maxHeight: '100%',
        display: 'block',
        margin: '0 auto',
      },
    },
  })
)

// Only the current page and bounded neighbours subscribe to page data.
const ReaderPage = React.memo(
  ({ index, comicPagesKey }: { index: number; comicPagesKey: string }) => {
    const { data } = useSharedState<ComicListDataSourceProps>(comicPagesKey, {
      current: 0,
      total: 0,
      pages: {},
    })
    const page = getComicPage(data, index)
    return (
      <ComicItem
        index={index}
        thumb={page?.thumb}
        url={page?.url}
        aspectratio={page?.aspectratio}
        comicPagesKey={comicPagesKey}
        noMinHeight
      />
    )
  }
)
ReaderPage.displayName = 'ReaderPage'

const ReaderViewport = React.memo(
  ({
    total,
    comicPagesKey,
    imgFit,
    fitTop,
    onController,
    onPageChange,
  }: {
    total: number
    comicPagesKey: string
    imgFit: boolean
    fitTop: boolean
    onController: (controller: ReaderController) => void
    onPageChange: (controller: ReaderController) => void
  }) => {
    const ink = useEInk()
    const classes = useStyles()
    const [current, setCurrent] = useState(0)
    const [duration, setDuration] = useState(0)
    const config = useRef({ total, onPageChange })
    config.current = { total, onPageChange }
    const controller = useMemo<ReaderController>(
      () => ({
        activeIndex: 0,
        slideTo(index, speed = 0) {
          const next = Math.max(
            0,
            Math.min(config.current.total - 1, Math.floor(index))
          )
          if (!Number.isFinite(next) || next === this.activeIndex) return
          this.activeIndex = next
          setDuration(speed)
          setCurrent(next)
          config.current.onPageChange(this)
        },
      }),
      []
    )
    useEffect(() => {
      onController(controller)
    }, [controller, onController])
    useEffect(() => {
      if (controller.activeIndex >= total) controller.slideTo(total - 1, 0)
    }, [total, controller])
    const start = Math.max(0, current - 1)
    const end = Math.min(total, current + 4)
    return (
      <div style={{ position: 'relative', overflow: 'hidden', width: '100%' }}>
        {Array.from({ length: Math.max(0, end - start) }, (_, offset) => {
          const index = start + offset
          return (
            <div
              key={index}
              data-hovindex={index}
              aria-hidden={index !== current}
              style={{
                position: index === current ? 'relative' : 'absolute',
                top: 0,
                left: 0,
                width: '100%',
                transform: `translateX(${(index - current) * 100}%)`,
                transition: !ink && duration ? `transform ${duration}ms ease` : 'none',
                pointerEvents: index === current ? 'auto' : 'none',
              }}
            >
              <div
                style={imgFit && fitTop ? { paddingTop: 0 } : undefined}
                className={
                  imgFit ? classes.imgFitContainer : classes.imgContainer
                }
              >
                <ReaderPage index={index} comicPagesKey={comicPagesKey} />
              </div>
            </div>
          )
        })}
      </div>
    )
  }
)
ReaderViewport.displayName = 'ReaderViewport'

const ComicHorizontalList: React.FC<{
  comicUrl: string
  defaultCurrent: number
}> = ({ comicUrl, defaultCurrent }) => {
  const local = useRouter().query.local === '1'
  const comicPagesKey = `${comicUrl}${local ? '/local' : ''}/read`
  const classes = useStyles()
  const { data, loadError, retry } = useComicData(comicUrl)
  const [, setReadingPages] = useComicReadPageHistory(`${comicUrl}/read`)
  const readingInitialized = useRef(false)
  useEffect(() => {
    // Skip the initial render before this reader restores its selected page.
    if (!readingInitialized.current) {
      readingInitialized.current = true
      return
    }
    if (data && data.total > 0) setReadingPages(data.current)
  }, [data?.current, data?.total, comicPagesKey, setReadingPages])

  const toggleContorls$ = useEventManager(EVENT_TOGGLE_CONTROLS)
  const jumpPage$ = useEventManager(EVENT_JUMP_PAGE)

  const [readerController, setReaderController] =
    useState<ReaderController | null>(null)

  const [config] = useComicConfigState()
  const scrollRoot = useRef<HTMLDivElement>(null)
  useEffect(() => {
    scrollRoot.current?.scrollTo(0, 0)
  }, [config.mode, data?.current])
  const pointer = useRef({ x: 0, y: 0, moved: false })
  const dataRef = useRef(data)
  dataRef.current = data
  const defaultCurrentRef = useRef(defaultCurrent)
  defaultCurrentRef.current = defaultCurrent
  useEffect(() => {
    if (readerController) {
      if (defaultCurrentRef.current === -1) {
        readerController.slideTo(dataRef.current?.current || 0, 0)
      } else {
        readerController.slideTo(defaultCurrentRef.current, 0)
        mutate(
          comicPagesKey,
          (data: ComicListDataSourceProps) => ({
            ...(data ? data : { current: 0, pages: {}, total: 0 }),
            current: defaultCurrentRef.current,
          }),
          false
        )
      }

      return jumpPage$.subscribe((pageIndex: number) => {
        readerController.slideTo(
          Math.max(0, Math.min((dataRef.current?.total || 1) - 1, pageIndex)),
          0
        )
      })
    }
  }, [comicPagesKey, jumpPage$, readerController])

  const handlePageChange = useCallback(
    (controller: ReaderController) => {
      const index = controller.activeIndex
      mutate(
        comicPagesKey,
        (data: ComicListDataSourceProps) => {
          if (!data?.total) return data
          const current = Math.max(0, Math.min(data.total - 1, index))
          return data.current === current ? data : { ...data, current }
        },
        false
      )
    },
    [comicPagesKey]
  )

  if (!data || data.total === 0)
    return (
      <div
        className={classes.root}
        style={{
          height: '100vh',
        }}
      >
        <Loading />
      </div>
    )
  return (
    <div ref={scrollRoot} className={classes.root} style={{ overflowY: config.imgFit ? "hidden" : "auto" }}>
      <div
        onDragStart={(event) => event.preventDefault()}
        onPointerDown={(event) => {
          pointer.current = { x: event.clientX, y: event.clientY, moved: false }
        }}
        onPointerMove={(event) => {
          if (
            Math.hypot(
              event.clientX - pointer.current.x,
              event.clientY - pointer.current.y
            ) > 8
          )
            pointer.current.moved = true
        }}
        onPointerCancel={() => {
          pointer.current.moved = true
        }}
        onClick={(event) => {
          if (event.button !== 0 || pointer.current.moved || !readerController)
            return
          const target = event.target as HTMLElement
          if (
            target.closest(
              'button, a, input, select, textarea, [role="button"]'
            )
          )
            return
          const bounds = event.currentTarget.getBoundingClientRect()
          const position = (event.clientX - bounds.left) / bounds.width
          if (position < 1 / 3)
            readerController.slideTo(
              Math.max(0, readerController.activeIndex - 1),
              150
            )
          else if (position > 2 / 3)
            readerController.slideTo(
              Math.min(data.total - 1, readerController.activeIndex + 1),
              150
            )
          else toggleContorls$.emit()
        }}
      >
        <ReaderViewport
          total={data.total}
          comicPagesKey={comicPagesKey}
          imgFit={config.imgFit}
          fitTop={config.mode === 'top'}
          onPageChange={handlePageChange}
          onController={setReaderController}
        />
      </div>

      {loadError && (
        <Alert
          severity="warning"
          sx={{ position: 'fixed', top: 16, left: 16, right: 16, zIndex: 1400 }}
          action={<Button onClick={retry}>重试</Button>}
        >
          {loadError}
        </Alert>
      )}
      <ComicStatus total={data.total} current={data.current} />
      <ComicControls total={data.total} current={data.current} />
    </div>
  )
}

export default ComicHorizontalList

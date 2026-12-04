import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Box, IconButton, Typography } from '@mui/material'
import { useRouter } from 'next/router'
import { Close as CloseRounded } from './StrokeIcons'
import { BubbleChromeProvider } from '@/context/BubbleChrome'
import { bubbleButton } from './mobileGlass'
import { SplitBrowseContext, SelectedGallery } from '@/context/SplitBrowse'
import { PaneViewportContext } from '@/context/PaneViewport'
import GalleryDetailContent from './GalleryDetailContent'
import LocalBookDetails from './LocalBookDetails'
import { detailSurface } from './mobileGlass'

const DesktopBrowseLayout: React.FC<{ chrome: React.ReactNode; settings?: boolean; settingsContent?: React.ReactNode; settingsTitle?: string }> = ({ children, chrome, settings, settingsContent, settingsTitle }) => {
  const router = useRouter()
  const [selected, setSelected] = useState<SelectedGallery>()
  const listRef = useRef<HTMLDivElement>(null)
  const topCallback = useRef<(() => void) | null>(null)
  const detailRef = useRef<HTMLDivElement>(null)
  useEffect(() => { setSelected(undefined) }, [router.pathname])
  const open = useCallback((gallery: SelectedGallery) => setSelected(gallery), [])
  const close = useCallback(() => setSelected(undefined), [])
  const registerTop = useCallback((callback: () => void) => {
    topCallback.current = callback
    return () => { if (topCallback.current === callback) topCallback.current = null }
  }, [])
  const context = useMemo(() => ({ selected, open, close, registerTop }), [selected, open, close, registerTop])
  return <SplitBrowseContext.Provider value={context}>
    <Box sx={{ position: 'fixed', inset: 0, display: 'grid', gridTemplateColumns: 'clamp(340px, 40vw, 480px) minmax(0, 1fr)', bgcolor: 'background.default', minHeight: 0 }}>
      <PaneViewportContext.Provider value={listRef}>
        <Box component="section" aria-label={settings ? '设置' : '作品列表'} sx={{ position: 'relative', minWidth: 0, minHeight: 0, overflow: 'hidden', borderRight: '1px solid', borderColor: 'divider', transform: 'translateZ(0)' }}>
          {chrome}
          <Box ref={listRef} data-gallery-scroll sx={{ height: '100%', overflowY: 'auto', overflowX: 'hidden', overscrollBehavior: 'contain', overflowAnchor: 'none', boxSizing: 'border-box', pt: 'calc(env(safe-area-inset-top, 0px) + 72px)', pb: 'max(16px, env(safe-area-inset-bottom, 0px))', px: settings ? '12px' : 0 }}>
            {children}
          </Box>
        </Box>
      </PaneViewportContext.Provider>
      <Box component="section" sx={{ position: 'relative', minWidth: 0, minHeight: 0, overflow: 'hidden', transform: 'translateZ(0)' }}>
        <BubbleChromeProvider>
          <PaneViewportContext.Provider value={detailRef}>
            <Box ref={detailRef} component="main" key={selected ? `${selected.gid}/${selected.token}` : router.pathname} aria-label={settings ? '设置内容' : '作品详情'} data-detail-scroll sx={{ height: '100%', overflowY: 'auto', overscrollBehavior: 'contain' }}>
              {settingsContent || selected ? <>
                {(settingsContent || selected?.local) && <IconButton aria-label="关闭" onClick={() => settingsContent ? void router.push('/settings') : close()} sx={theme => ({ ...bubbleButton(theme), position: 'fixed', top: 'calc(env(safe-area-inset-top, 0px) + 10px)', left: 12, zIndex: theme.zIndex.appBar })}><CloseRounded /></IconButton>}
                <Box sx={{ pt: 'calc(env(safe-area-inset-top, 0px) + 72px)', px: 'clamp(12px, 2vw, 32px)', pb: 2, maxWidth: 1120, mx: 'auto' }}>
                  {settingsContent ? <><Typography variant="h6" sx={{ mb: 2 }}>{settingsTitle}</Typography>{settingsContent}</> : selected?.local ? <Box sx={theme => ({ ...detailSurface(theme), p: 3 })}><LocalBookDetails book={selected.local} /></Box> : selected ? <GalleryDetailContent url={`/${selected.gid}/${selected.token}`} /> : null}
                </Box>
              </> : <Box sx={{ height: '100%', display: 'grid', placeItems: 'center', color: 'text.secondary' }}><Typography variant="body2">{settings ? '选择左侧设置项' : '选择左侧作品查看详情'}</Typography></Box>}
            </Box>
          </PaneViewportContext.Provider>
        </BubbleChromeProvider>
      </Box>
    </Box>
  </SplitBrowseContext.Provider>
}
export default DesktopBrowseLayout

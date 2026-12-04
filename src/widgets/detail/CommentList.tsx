import useEInk from '@/hooks/useEInk'
import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Box, Button, ButtonBase, Collapse, IconButton, MenuItem, Typography, useMediaQuery } from '@mui/material'
import Dialog from '@/components/GlassDialog'
import GlassMenu from '@/components/GlassMenu'
import { Back, Chevron, ChevronRightRounded, KeyboardArrowLeft, MoreHorizRounded, Copy, LinkIcon, OpenInNew } from '@/components/StrokeIcons'
import { detailSurface, bubbleButton } from '@/components/mobileGlass'
import { useDetailPane } from '@/context/DetailPane'
import { commentListItemProps } from '@/interface/gallery'
import { useRouter } from 'next/router'
import dayjs from 'dayjs'

export interface CommentListProps { commentList: commentListItemProps[]; hidden?: boolean }
const PAGE_SIZE = 7
async function copyText(value: string) {
  if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(value); return }
  const input = document.createElement('textarea')
  const focused = document.activeElement as HTMLElement | null
  input.value = value; input.style.position = 'fixed'; input.style.opacity = '0'
  document.body.appendChild(input); input.select()
  try { if (!document.execCommand('copy')) throw new Error('copy failed') }
  finally { input.remove(); focused?.focus({ preventScroll: true }) }
}
// Extract only a real HTTP(S) resource URL. No synthetic fields or reordered comments.
function commentParts(html: string) {
  const anchor = html.match(/<a\b[^>]*href=["'](https?:\/\/[^"']+)["'][^>]*>[\s\S]*?<\/a>/i)
  const plain = html.match(/https?:\/\/[^\s<>"']+/i)
  const raw = anchor?.[1] || plain?.[0]
  const url = raw?.replace(/&amp;/g, '&')
  let body = html
  if (anchor) body = body.replace(anchor[0], '')
  else if (plain) body = body.replace(plain[0], '')
  if (url) body = body.replace(/^\s*(?:RAW|原始资源链接|原始链接)\s*[:：]?\s*/i, '').replace(/^(?:\s|<br\s*\/?\s*>)+/i, '')
  return { url, body }
}
function CommentRow({ item, compact = false, index }: { item: commentListItemProps; compact?: boolean; index: number }) {
  const router = useRouter()
  const [expanded, setExpanded] = useState(false)
  const [long, setLong] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const text = useRef<HTMLDivElement>(null)
  const parts = useMemo(() => commentParts(item.comment), [item.comment])
  useEffect(() => {
    const node = text.current
    if (!node || expanded) return
    const measure = () => setLong(node.scrollHeight > node.clientHeight + 1)
    const observer = new ResizeObserver(measure); observer.observe(node); measure()
    return () => observer.disconnect()
  }, [expanded, compact, item.comment])
  useEffect(() => {
    if (!feedback) return
    const timer = setTimeout(() => setFeedback(''), 1600)
    return () => clearTimeout(timer)
  }, [feedback])
  const copy = async (value: string) => {
    try { await copyText(value); setFeedback('已复制') }
    catch (_) { setFeedback('复制失败，请长按文字复制') }
  }
  const copyComment = () => {
    const element = document.createElement('div'); element.innerHTML = item.comment
    void copy(element.textContent || '')
    setAnchor(null)
  }
  const openLink = (event: React.MouseEvent<HTMLAnchorElement>, url: string) => {
    const match = url.match(/^https?:\/\/(?:e-hentai|exhentai)\.org\/g\/(\d+)\/([a-z0-9]+)/i)
    if (match && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey && event.button === 0) {
      event.preventDefault(); void router.push(`/${match[1]}/${match[2]}`)
    }
  }
  return <Box component="article" sx={{ px: compact ? 0 : 2, py: compact ? 1.5 : 2.5, '& + article': { borderTop: '1px solid', borderColor: 'divider' } }}>
    <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 1, mb: 1.5 }}>
      <Box sx={{ minWidth: 0 }}>
        <Typography sx={{ fontSize: compact ? 13 : 15, fontWeight: 500, lineHeight: 1.5, overflowWrap: 'anywhere' }}>{item.userName}</Typography>
        <Typography component="time" dateTime={dayjs(item.time).toISOString()} sx={{ display: 'block', fontSize: 12, lineHeight: 1.5, color: 'text.disabled', mt: .25 }}>{dayjs(item.time).format('YYYY-MM-DD HH:mm')}</Typography>
      </Box>
      {!compact && <IconButton id={`comment-more-${index}`} aria-label="评论操作" onClick={event => setAnchor(event.currentTarget)} aria-haspopup="menu" aria-expanded={Boolean(anchor)} sx={{ color: 'text.disabled', mt: -.5 }}><MoreHorizRounded sx={{ fontSize: 20 }} /></IconButton>}
    </Box>
    {!compact && parts.url && <Box sx={theme => ({ backgroundColor: theme.eInk ? '#F0F0F0' : theme.palette.mode === 'dark' ? '#242424' : '#E5E5E5', border: '1px solid', borderColor: 'divider', borderRadius: '16px', p: 1.5, mb: 1.5 })}>
      <Typography sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: 13, fontWeight: 500, mb: 1 }}><LinkIcon sx={{ fontSize: 17 }} />原始资源链接</Typography>
      <Box component="a" href={parts.url} target="_blank" rel="noopener noreferrer" onClick={(event: React.MouseEvent<HTMLAnchorElement>) => openLink(event, parts.url!)} sx={{ display: 'block', color: 'text.secondary', fontSize: 13, overflowWrap: 'anywhere', textDecoration: 'underline dotted', textUnderlineOffset: '4px', mb: 1.5 }}>{parts.url} ↗</Box>
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
        <Button onClick={() => void copy(parts.url!)} startIcon={<Copy />} variant="outlined" sx={{ borderRadius: '24px', minHeight: 36, px: 1.5, py: .5, fontSize: 12, color: 'text.primary', borderColor: 'divider' }}>复制链接</Button>
        <Button component="a" href={parts.url} target="_blank" rel="noopener noreferrer" onClick={(event: React.MouseEvent<HTMLAnchorElement>) => openLink(event, parts.url!)} startIcon={<OpenInNew />} variant="outlined" sx={{ borderRadius: '24px', minHeight: 36, px: 1.5, py: .5, fontSize: 12, color: 'text.primary', borderColor: 'divider' }}>打开</Button>
      </Box>
    </Box>}
    <Box ref={text} sx={{ fontSize: 13, lineHeight: 1.85, color: 'text.secondary', overflowWrap: 'anywhere', ...(!expanded ? { display: '-webkit-box', WebkitLineClamp: compact ? 2 : 4, WebkitBoxOrient: 'vertical', overflow: 'hidden' } : {}), '& img': { maxWidth: '100%', height: 'auto' }, '& a': { color: 'inherit', overflowWrap: 'anywhere' }, '& p': { my: 1 }, '& p:first-of-type': { mt: 0 } }}>
      <Box component="span" dangerouslySetInnerHTML={{ __html: compact ? item.comment : parts.body }} />
      {item.score && <Box component="span" sx={{ ml: .5, whiteSpace: 'nowrap' }}>{item.score}</Box>}
    </Box>
    {!compact && (long || expanded) && <Button onClick={() => setExpanded(value => !value)} endIcon={<Chevron sx={{ transform: expanded ? 'rotate(180deg)' : 'none' }} />} sx={{ display: 'flex', ml: 'auto', mt: .5, fontSize: 12, color: 'text.secondary' }}>{expanded ? '收起全文' : '展开全文'}</Button>}
    {feedback && <Typography role="status" sx={{ fontSize: 12, color: 'text.secondary', mt: 1 }}>{feedback}</Typography>}
    {!compact && <GlassMenu id={`comment-menu-${index}`} labelledBy={`comment-more-${index}`} anchorEl={anchor} onClose={() => setAnchor(null)}><MenuItem onClick={copyComment}><Copy sx={{ fontSize: 18, mr: 1 }} />复制评论</MenuItem></GlassMenu>}
  </Box>
}
export default function CommentList({ commentList }: CommentListProps) {
  const [expanded, setExpanded] = useState(false)
  const [page, setPage] = useState(0)
  const scroll = useRef<HTMLDivElement>(null)
  const mobile = useMediaQuery('(max-width:767px)')
  const ink = useEInk()
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  const reduced = ink || reducedMotion
  const router = useRouter()
  const pane = useDetailPane()
  const open = (pane ? pane.panel : router.query.showPage) === 'comments'
  const close = () => pane ? pane.setPanel(null) : router.back()
  const pages = Math.max(1, Math.ceil(commentList.length / PAGE_SIZE))
  const currentPage = Math.min(page, pages - 1)
  useEffect(() => { if (open) setPage(0) }, [open])
  const changePage = (next: number) => { setPage(next); scroll.current?.scrollTo({ top: 0 }) }
  return <>
    <Box sx={theme => ({ ...detailSurface(theme), px: { xs: '12px', sm: '20px' }, mb: 2 })}>
      <ButtonBase aria-expanded={expanded} aria-controls="detail-comments" onClick={() => setExpanded(value => !value)} sx={{ width: '100%', minHeight: 64, display: 'flex', justifyContent: 'space-between', textAlign: 'left' }}>
        <Typography sx={{ fontSize: 18, fontWeight: 500 }}>评论</Typography>
        <Chevron sx={{ color: 'text.disabled', transform: expanded ? 'rotate(180deg)' : 'none', transition: reduced ? 'none' : 'transform 200ms ease-out' }} />
      </ButtonBase>
      <Collapse in={expanded} timeout={reduced ? 0 : 200} easing="ease-out">
        <Box id="detail-comments">
          {commentList.slice(0, 2).map((item, index) => <CommentRow key={index} item={item} index={index} compact />)}
          {!commentList.length && <Typography sx={{ py: 2, fontSize: 13, color: 'text.secondary' }}>暂无评论</Typography>}
          {commentList.length > 0 && <Button fullWidth onClick={() => pane ? pane.setPanel('comments') : router.push({ pathname: router.pathname, query: { ...router.query, showPage: 'comments' } }, undefined, { shallow: true, scroll: false })} sx={{ minHeight: 48, borderTop: '1px solid', borderColor: 'divider', borderRadius: 0, color: 'text.secondary' }}>更多评论</Button>}
        </Box>
      </Collapse>
    </Box>
    <Dialog fullScreen={mobile} fullWidth maxWidth="sm" open={open} onClose={close} aria-labelledby="comments-title" PaperProps={{ sx: { height: mobile ? '100dvh' : 'min(860px, calc(100dvh - 48px))', maxHeight: '100dvh', overflow: 'hidden', backgroundColor: 'background.default', '& > .MuiBox-root': { flex: 1, minHeight: 0 } } }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 1.5, pt: 'calc(env(safe-area-inset-top, 0px) + 12px)', pb: 2, flexShrink: 0 }}>
        <IconButton aria-label="返回详情" onClick={close} sx={bubbleButton}><Back /></IconButton>
        <Box><Typography id="comments-title" sx={{ fontSize: 20, fontWeight: 500 }}>评论</Typography><Typography sx={{ fontSize: 12, color: 'text.disabled', mt: .25 }}>共 {commentList.length} 条</Typography></Box>
      </Box>
      <Box ref={scroll} sx={{ flex: 1, minHeight: 0, overflowY: 'auto', overscrollBehaviorY: 'contain', WebkitOverflowScrolling: 'touch', px: 1.5, pb: 'max(20px, env(safe-area-inset-bottom, 0px))' }}>
        <Box sx={theme => ({ ...detailSurface(theme), overflow: 'hidden' })}>
          {commentList.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE).map((item, index) => <CommentRow key={`${currentPage}-${index}`} item={item} index={currentPage * PAGE_SIZE + index} />)}
          {!commentList.length && <Typography sx={{ p: 3, color: 'text.secondary' }}>暂无评论</Typography>}
        </Box>
        {pages > 1 && <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 1.5, mt: 2 }}>
          <IconButton aria-label="上一页评论" disabled={!currentPage} onClick={() => changePage(currentPage - 1)} sx={bubbleButton}><KeyboardArrowLeft /></IconButton>
          <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>{currentPage + 1} / {pages}</Typography>
          <IconButton aria-label="下一页评论" disabled={currentPage + 1 >= pages} onClick={() => changePage(currentPage + 1)} sx={bubbleButton}><ChevronRightRounded /></IconButton>
        </Box>}
      </Box>
    </Dialog>
  </>
}

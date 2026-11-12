import FavoriteCategoryDrawer from '@/components/FavoriteCategoryDrawer'
import { axios } from '@/apis'
import LoadingIconButton from '@/components/LoadingButton'
import useFavoritesInfo from '@/hooks/useFavoritesInfo'
import { usePageActive } from '@/context/PageActivity'
import { Detailpage, IndexListItemPorps } from '@/interface/gallery'
import { Alert, Button, ListItemIcon, ListItemText, MenuItem, Snackbar, Tooltip } from '@mui/material'
import { Heart } from '@/components/StrokeIcons'
import { useTranslation } from 'next-i18next'
import { useRouter } from 'next/router'
import React, { forwardRef, useEffect, useRef, useState } from 'react'
import { mutate } from 'swr'

interface FavIconButtonProps {
  info: IndexListItemPorps
  inMenu?: boolean
  onClick?: () => void
}
const FavIconButton = (
  { info, inMenu = false, onClick }: FavIconButtonProps,
  ref: React.ForwardedRef<HTMLLIElement>
) => {
  const { data, mutate: refreshCategories } = useFavoritesInfo()
  const active = usePageActive()
  const router = useRouter()
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null)
  const [keyboard, setKeyboard] = useState(false)
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const busy = useRef(false)
  const mounted = useRef(true)
  const [t] = useTranslation()
  const favorite = typeof info.favoritelink === 'string' ? info.favoritelink.trim() : ''
  const selected = Boolean(favorite)
  const title = selected ? `取消收藏 · ${favorite}` : (t('G.Favorite.Add') as string)
  useEffect(() => {
    mounted.current = true
    const close = () => { setAnchorEl(null); setMessage('') }
    router.events.on('routeChangeStart', close)
    return () => { mounted.current = false; router.events.off('routeChangeStart', close) }
  }, [router.events])
  useEffect(() => { if (!active) { setAnchorEl(null); setMessage('') } }, [active])

  const update = async (favcat: string | number, favoritelink: string) => {
    if (busy.current) return
    busy.current = true
    setLoading(true)
    setMessage('')
    setAnchorEl(null)
    try {
      const response = await axios.put<{ error?: boolean }>(
        `/ehentaiview/api/favorites/add/${info.gid}/${info.token}`,
        undefined,
        { params: { favcat }, timeout: 20000 }
      )
      if (response.data?.error) throw new Error('Favorite update rejected')
      // The server caches detail for 60 seconds. Do not revalidate immediately:
      // a stale response would overwrite the confirmed change.
      await mutate(
        `/ehentaiview/api/gallery/${info.gid}/${info.token}`,
        (value: Detailpage | undefined) => value ? {
          ...value, info: { ...value.info, favoritelink },
        } : value,
        false
      )
      // Count refresh failure must not turn a successful write into a failed one.
      void refreshCategories().catch(() => {})
      onClick?.()
    } catch (_) {
      if (mounted.current) setMessage('收藏更新失败，请重试；若请求超时，请稍后确认收藏状态。')
    } finally {
      busy.current = false
      if (mounted.current) setLoading(false)
    }
  }
  const handleFavorite = async (event: React.MouseEvent<HTMLElement>) => {
    if (busy.current) return
    if (selected) { void update('favdel', ''); return }
    const anchor = event.currentTarget
    setKeyboard(event.detail === 0)
    setMessage('')
    if (data?.length) { setAnchorEl(anchor); return }
    busy.current = true
    setLoading(true)
    try {
      const categories = await refreshCategories()
      if (!categories?.length) throw new Error('No categories')
      if (mounted.current && anchor.isConnected) setAnchorEl(anchor)
    } catch (_) {
      if (mounted.current) setMessage('收藏夹加载失败，请检查登录凭据后重试。')
    } finally {
      busy.current = false
      if (mounted.current) setLoading(false)
    }
  }
  const icon = <Heart color="error" sx={{ '& path': { fill: selected ? 'currentColor' : 'none' } }} />
  return <>
    {inMenu ? <MenuItem ref={ref} disabled={loading} onClick={handleFavorite}>
      <ListItemIcon>{icon}</ListItemIcon><ListItemText primary={title} />
    </MenuItem> : <Tooltip title={title}>
        <LoadingIconButton id="detail-favorite-category-trigger" aria-label={title}
          aria-pressed={selected} aria-haspopup={!selected ? 'menu' : undefined}
          aria-expanded={!selected ? Boolean(anchorEl) : undefined}
          loading={loading} disabled={loading} color="error" onClick={handleFavorite}>
          {icon}
        </LoadingIconButton>
    </Tooltip>}
    {data && <FavoriteCategoryDrawer triggerId="detail-favorite-category-trigger"
      anchorEl={active ? anchorEl : null} keyboard={keyboard}
      onClose={() => setAnchorEl(null)}
      items={data.filter(item => Number.isInteger(Number(item.index)) && Number(item.index) >= 0 && Number(item.index) <= 9)}
      onSelect={item => void update(item.index, item.favName)} />}
    <Snackbar open={active && Boolean(message)} autoHideDuration={6000} onClose={() => setMessage('')}>
      <Alert severity="error" onClose={() => setMessage('')} action={<Button color="inherit" onClick={() => setMessage('')}>知道了</Button>}>{message}</Alert>
    </Snackbar>
  </>
}
export default forwardRef(FavIconButton)

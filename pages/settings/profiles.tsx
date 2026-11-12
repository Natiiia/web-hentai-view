import Dialog from '@/components/GlassDialog'
import Layout from '@/components/Layout'
import { axios } from '@/apis'
import { useViewerProfiles } from '@/context/ViewerProfiles'
import {
  ViewerProfile,
  PROFILE_SELECTION,
  selectProfile,
  removeProfileLocalData,
} from '@/utils/viewerProfile'
import { Alert, Box, Button, DialogActions, DialogContent, DialogContentText, DialogTitle, Divider, TextField, Typography } from '@mui/material'
import { serverSideTranslations } from 'next-i18next/serverSideTranslations'
import React, { useState } from 'react'
const Profiles = () => {
  const { profiles, current, refresh } = useViewerProfiles()
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [removing, setRemoving] = useState<ViewerProfile>()
  const add = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await axios.post('/ehentaiview/api/profiles', { name })
      setName('')
      await refresh()
    } catch (failure) {
      setError(
        (failure as { response?: { data?: { message?: string } } }).response
          ?.data?.message || '添加失败，请重试'
      )
    } finally {
      setBusy(false)
    }
  }
  const remove = async () => {
    if (!removing) return
    setBusy(true)
    setError('')
    try {
      await axios.delete(`/ehentaiview/api/profiles/${removing.id}`)
      removeProfileLocalData(removing.id)
      if (removing.id === current?.id) {
        try {
          localStorage.removeItem(PROFILE_SELECTION)
        } catch (_) {}
        window.location.reload()
        return
      }
      setRemoving(undefined)
      await refresh()
    } catch (_) {
      setError('删除失败，请重试')
    } finally {
      setBusy(false)
    }
  }
  return (
    <Layout title="使用者">
      <Box sx={{ maxWidth: 560, mx: 'auto', p: 2 }}>
        <Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>
          每个人拥有独立的筛选和浏览记录，共用同一组 E-Hentai Cookies。
        </Typography>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}
        {profiles.map((profile) => (
          <Box
            key={profile.id}
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              py: 1,
              borderBottom: 1,
              borderColor: 'divider',
            }}
          >
            <Typography sx={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
              {profile.name}
              {profile.id === current?.id ? '（当前）' : ''}
            </Typography>
            {profile.id !== current?.id && (
              <Button
                disabled={busy}
                onClick={() => {
                  selectProfile(profile)
                  window.location.reload()
                }}
              >
                切换
              </Button>
            )}
            <Button
              disabled={busy}
              color="error"
              onClick={() => setRemoving(profile)}
            >
              删除
            </Button>
          </Box>
        ))}
        <Divider sx={{ my: 3 }} />
        <Box component="form" onSubmit={add}>
          <TextField
            label="名字"
            value={name}
            onChange={(event) => setName(event.target.value)}
            inputProps={{ maxLength: 40 }}
            required
            fullWidth
            disabled={busy}
          />
          <Button
            type="submit"
            fullWidth
            variant="contained"
            disabled={busy || !name.trim()}
            sx={{ mt: 2, minHeight: 44 }}
          >
            添加使用者
          </Button>
        </Box>
        <Dialog
          open={!!removing}
          onClose={() => !busy && setRemoving(undefined)}
        >
          <DialogTitle>删除 {removing?.name}？</DialogTitle>
          <DialogContent>
            <DialogContentText>
              将删除此人的服务器筛选设置、列表定位、浏览历史和阅读进度。共用的
              Cookies、E-Hentai 收藏和其他使用者不受影响。
            </DialogContentText>
          </DialogContent>
          <DialogActions>
            <Button disabled={busy} onClick={() => setRemoving(undefined)}>
              取消
            </Button>
            <Button disabled={busy} color="error" onClick={() => void remove()}>
              删除
            </Button>
          </DialogActions>
        </Dialog>
      </Box>
    </Layout>
  )
}
export default Profiles
export async function getStaticProps({ locale }: { locale: string }) {
  return { props: { ...(await serverSideTranslations(locale)) } }
}
